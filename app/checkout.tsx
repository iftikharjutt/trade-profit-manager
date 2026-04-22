import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, SafeAreaView, Keyboard } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import db from './db';
import { logError } from './error-logger';
import { sendWhatsApp, sendSMS } from './comms';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
  danger: '#ef4444',
  border: '#e2e8f0',
};

export default function Checkout() {
  const router = useRouter();
  const { customer: customerStr, cart: cartStr, total: totalStr } = useLocalSearchParams();
  
  const customer = JSON.parse(customerStr as string);
  const cart = JSON.parse(cartStr as string);
  const total = parseFloat(totalStr as string);

  const [cash, setCash] = useState('');

  const finalize = React.useCallback(async () => {
    Keyboard.dismiss();
    const paid = parseFloat(cash) || 0;
    const remaining = total - paid;
    const newBalance = customer.balance + remaining;

    try {
      db.withTransactionSync(() => {
        // 1. Record the Order
        const res = db.runSync(
          'INSERT INTO orders (customer_id, total_amount, cash_paid) VALUES (?, ?, ?)', 
          [customer.id, total, paid]
        );
        const orderId = (res as any).lastInsertRowId;

        for (const item of cart) {
          // 2. Record Order Items
          db.runSync(
            'INSERT INTO order_items (order_id, product_name, unit, quantity, rate, subtotal) VALUES (?, ?, ?, ?, ?, ?)', 
            [orderId, item.name, item.unit, item.qty, item.price, item.subtotal]
          );

          // 3. Deduct Stock & Record Stock Transaction
          db.runSync(
            'UPDATE products SET current_stock = current_stock - ? WHERE id = ?',
            [item.qty, item.id]
          );
          db.runSync(
            'INSERT INTO stock_transactions (product_id, type, quantity, notes) VALUES (?, ?, ?, ?)',
            [item.id, 'OUT', item.qty, `Order #${orderId}`]
          );
        }

        // 4. Update Customer Balance
        db.runSync('UPDATE customers SET balance = ? WHERE id = ?', [newBalance, customer.id]);
      });

      Alert.alert(
        "Transaction Complete", 
        "Customer balance and stock updated successfully.",
        [
          { text: "WhatsApp", onPress: () => handleWhatsApp(newBalance, paid) },
          { text: "SMS (Offline)", onPress: () => handleSMS(newBalance, paid) },
          { text: "Finish", onPress: () => { router.dismissAll(); router.replace('/(tabs)'); } }
        ]
      );
    } catch (e) { 
      logError(e as Error, "Checkout:finalize");
      Alert.alert("Critical Failure", "Database error occurred. Please check logs."); 
    }
  }, [cash, total, customer, cart, router]);

  const getReceiptMessage = (newBal: number, paid: number, shopName: string) => {
    return `
🌟 *${shopName.toUpperCase()}*
━━━━━━━━━━━━━━━━━━
👤 *SHOP:* ${customer.name}
📅 *DATE:* ${new Date().toLocaleDateString()}
━━━━━━━━━━━━━━━━━━
📦 *ITEMS:*
${cart.map((i: any) => `▫️ ${i.name} (${i.qty} ${i.unit}) = *Rs.${i.subtotal.toFixed(0)}*`).join('\n')}
━━━━━━━━━━━━━━━━━━
💰 *SUMMARY:*
TOTAL BILL : *Rs.${total.toFixed(0)}*
CASH PAID  : *Rs.${paid.toFixed(0)}*
KHATA BAL  : *Rs.${newBal.toFixed(0)}*
━━━━━━━━━━━━━━━━━━
_Digital Receipt Generated via LedgerFlow_`;
  };

  const handleSMS = async (newBal: number, paid: number) => {
    try {
      const shopNameSet = db.getAllSync("SELECT value FROM settings WHERE key = 'shop_name'")[0] as any;
      const shopName = shopNameSet?.value || 'IFTIKHAR BROTHERS';
      
      const msg = getReceiptMessage(newBal, paid, shopName)
        .replace(/[*_]/g, '')
        .replace(/[🌟👤📅📦💰]/gu, '')
        .replace(/━━━━━━━━━━━━━━━━━━/g, '------------------');

      await sendSMS(customer.contact, msg);
      router.dismissAll();
      router.replace('/(tabs)');
    } catch (e) {
      logError(e as Error, "Checkout:handleSMS");
    }
  };

  const handleWhatsApp = async (newBal: number, paid: number) => {
    try {
      const shopNameSet = db.getAllSync("SELECT value FROM settings WHERE key = 'shop_name'")[0] as any;
      const shopName = shopNameSet?.value || 'IFTIKHAR BROTHERS';
      const msg = getReceiptMessage(newBal, paid, shopName);

      await sendWhatsApp(customer.contact, msg);
      router.dismissAll();
      router.replace('/(tabs)');
    } catch (e) {
      logError(e as Error, "Checkout:handleWhatsApp");
    }
  };

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: Theme.background}}>
      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.billCard}>
          <Text style={styles.billTitle}>Bill Summary</Text>
          {cart.map((item: any, idx: number) => (
            <View key={idx} style={styles.billRow}>
              <Text style={styles.billItem}>{item.name} ({item.qty} {item.unit})</Text>
              <Text style={styles.billPrice}>Rs. {item.subtotal.toFixed(0)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Grand Total</Text>
            <Text style={styles.totalValue}>Rs. {total.toFixed(0)}</Text>
          </View>
        </View>

        <View style={styles.paymentCard}>
          <Text style={styles.payLabel}>Cash Received (PKR)</Text>
          <TextInput 
            style={styles.payInput} 
            keyboardType="numeric" 
            placeholder="0" 
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={cash} 
            onChangeText={setCash} 
            autoFocus 
          />
          
          <View style={styles.khataBox}>
            <Text style={styles.khataText}>Moving to Khata:</Text>
            <Text style={styles.khataValue}>Rs. {(total - (parseFloat(cash) || 0)).toFixed(0)}</Text>
          </View>

          <TouchableOpacity style={styles.finalBtn} onPress={finalize}>
            <Text style={styles.finalText}>Save & Send WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  billCard: { backgroundColor: '#fff', margin: 20, padding: 25, borderRadius: 25, elevation: 4 },
  billTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, color: Theme.primary },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  billItem: { color: Theme.textLight, fontSize: 15 },
  billPrice: { fontWeight: '600', color: Theme.text },
  divider: { height: 1, backgroundColor: Theme.border, marginVertical: 15 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLabel: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  totalValue: { fontSize: 24, fontWeight: '900', color: Theme.secondary },
  paymentCard: { backgroundColor: Theme.primary, margin: 20, marginTop: 0, padding: 25, borderRadius: 25 },
  payLabel: { color: '#94a3b8', textAlign: 'center', fontSize: 14 },
  payInput: { color: '#fff', fontSize: 40, fontWeight: 'bold', textAlign: 'center', marginVertical: 15, borderBottomWidth: 1, borderBottomColor: '#334155' },
  khataBox: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  khataText: { color: '#94a3b8' },
  khataValue: { color: Theme.danger, fontWeight: 'bold' },
  finalBtn: { backgroundColor: Theme.secondary, padding: 20, borderRadius: 15, alignItems: 'center' },
  finalText: { color: '#fff', fontSize: 18, fontWeight: 'bold' }
});