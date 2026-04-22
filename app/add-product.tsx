import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Keyboard, TouchableWithoutFeedback, SafeAreaView, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import db from './db';
import { logError } from './error-logger';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function AddProduct() {
  const router = useRouter();
  const [form, setForm] = useState({ 
    name: '', 
    category: '', 
    price: '', 
    stock: '0', 
    cost: '0', 
    reorder: '5' 
  });

  const saveProduct = () => {
    Keyboard.dismiss(); 
    if (!form.name || !form.price) return Alert.alert("Error", "Name and Price are required");
    
    try {
      db.withTransactionSync(() => {
        const res = db.runSync(
          'INSERT INTO products (name, category, base_price, current_stock, unit_cost, reorder_level) VALUES (?, ?, ?, ?, ?, ?)',
          [
            form.name, 
            form.category || 'General', 
            parseFloat(form.price), 
            parseFloat(form.stock) || 0, 
            parseFloat(form.cost) || 0, 
            parseFloat(form.reorder) || 5
          ]
        );

        const productId = (res as any).lastInsertRowId;
        const initialStock = parseFloat(form.stock) || 0;
        
        if (initialStock > 0) {
          db.runSync(
            'INSERT INTO stock_transactions (product_id, type, quantity, notes) VALUES (?, ?, ?, ?)',
            [productId, 'IN', initialStock, 'Initial opening stock']
          );
        }
      });

      Alert.alert("Success", "New Product Added with Stock Tracking");
      router.back();
    } catch (e) {
      logError(e as Error, "AddProduct:saveProduct");
      Alert.alert("Error", "Failed to add product. Check logs for details.");
    }
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <View style={styles.card}>
            <Text style={styles.label}>Product Name</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. Red Chilli Powder" 
              value={form.name} 
              onChangeText={t => setForm({...form, name: t})} 
            />

            <View style={styles.row}>
              <View style={{flex: 1, marginRight: 10}}>
                <Text style={styles.label}>Category</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="e.g. Spices" 
                  value={form.category} 
                  onChangeText={t => setForm({...form, category: t})} 
                />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.label}>Sale Rate (PKR)</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="0.00" 
                  keyboardType="numeric" 
                  value={form.price} 
                  onChangeText={t => setForm({...form, price: t})} 
                />
              </View>
            </View>

            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>Inventory Settings</Text>

            <View style={styles.row}>
              <View style={{flex: 1, marginRight: 10}}>
                <Text style={styles.label}>Unit Purchase Cost</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="0.00" 
                  keyboardType="numeric" 
                  value={form.cost} 
                  onChangeText={t => setForm({...form, cost: t})} 
                />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.label}>Initial Stock</Text>
                <TextInput 
                  style={styles.input} 
                  placeholder="0" 
                  keyboardType="numeric" 
                  value={form.stock} 
                  onChangeText={t => setForm({...form, stock: t})} 
                />
              </View>
            </View>

            <Text style={styles.label}>Reorder Level (Low Stock Alert)</Text>
            <TextInput 
              style={styles.input} 
              placeholder="5" 
              keyboardType="numeric" 
              value={form.reorder} 
              onChangeText={t => setForm({...form, reorder: t})} 
            />

            <TouchableOpacity style={styles.btn} onPress={saveProduct}>
              <Text style={styles.btnText}>📦 Save Product & Inventory</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  card: { backgroundColor: '#fff', padding: 25, borderRadius: 25, elevation: 4 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: Theme.primary, marginBottom: 10 },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 20 },
  label: { fontSize: 13, fontWeight: '700', color: Theme.text, marginBottom: 8, marginTop: 15 },
  input: { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 15, fontSize: 16 },
  row: { flexDirection: 'row' },
  btn: { backgroundColor: Theme.primary, padding: 18, borderRadius: 15, alignItems: 'center', marginTop: 30 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});
