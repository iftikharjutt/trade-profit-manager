import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Modal, Alert, SafeAreaView, Keyboard, KeyboardAvoidingView, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import db from './db';
import { logError } from './error-logger';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
  danger: '#ef4444',
};

export default function Inventory() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedProd, setSelectedProd] = useState<any>(null);
  const [qty, setQty] = useState('');
  const [notes, setNotes] = useState('');
  const [type, setType] = useState<'IN' | 'ADJUSTMENT'>('IN');

  const fetchProducts = React.useCallback(() => {
    try {
      const data = db.getAllSync('SELECT * FROM products ORDER BY name ASC');
      setProducts(data || []);
    } catch (e) {
      logError(e as Error, "Inventory:fetchProducts");
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const openStockModal = (p: any, t: 'IN' | 'ADJUSTMENT') => {
    setSelectedProd(p);
    setType(t);
    setQty('');
    setNotes('');
    setModalVisible(true);
  };

  const saveStockTransaction = () => {
    if (!qty || parseFloat(qty) <= 0) return Alert.alert("Error", "Enter valid quantity");
    
    try {
      const q = parseFloat(qty);
      db.withTransactionSync(() => {
        // 1. Update Product Stock
        db.runSync(
          'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
          [type === 'IN' ? q : q, selectedProd.id] // Simplified for now, ADJUSTMENT could be negative
        );

        // 2. Record Transaction
        db.runSync(
          'INSERT INTO stock_transactions (product_id, type, quantity, notes) VALUES (?, ?, ?, ?)',
          [selectedProd.id, type, q, notes || (type === 'IN' ? 'Purchased Stock' : 'Manual Adjustment')]
        );
      });

      setModalVisible(false);
      fetchProducts();
      Alert.alert("Success", "Stock updated successfully");
    } catch (e) {
      logError(e as Error, "Inventory:saveStockTransaction");
      Alert.alert("Error", "Failed to update stock");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TextInput 
          style={styles.search} 
          placeholder="Search Products..." 
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch} 
        />
      </View>

      <FlatList
        data={products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))}
        contentContainerStyle={{ padding: 15 }}
        renderItem={({ item }) => (
          <View style={styles.pCard}>
            <View style={{flex: 1}}>
              <Text style={styles.pName}>{item.name}</Text>
              <Text style={styles.pInfo}>Cost: Rs. {item.unit_cost.toFixed(0)} | Reorder: {item.reorder_level}</Text>
              <View style={[styles.stockBadge, { backgroundColor: item.current_stock <= item.reorder_level ? Theme.danger + '15' : Theme.secondary + '15' }]}>
                <Text style={[styles.stockText, { color: item.current_stock <= item.reorder_level ? Theme.danger : Theme.secondary }]}>
                  Stock: {item.current_stock}
                </Text>
              </View>
            </View>
            
            <View style={styles.actionColumn}>
              <TouchableOpacity style={[styles.actionBtn, {backgroundColor: Theme.secondary}]} onPress={() => openStockModal(item, 'IN')}>
                <MaterialCommunityIcons name="plus-box" size={20} color="#fff" />
                <Text style={styles.btnLabel}>Stock In</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, {backgroundColor: '#64748b', marginTop: 5}]} onPress={() => openStockModal(item, 'ADJUSTMENT')}>
                <MaterialCommunityIcons name="tune" size={20} color="#fff" />
                <Text style={styles.btnLabel}>Adjust</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      <Modal visible={modalVisible} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{type === 'IN' ? '📥 Add Stock' : '⚙️ Adjust Stock'}</Text>
            <Text style={styles.prodName}>{selectedProd?.name}</Text>
            
            <Text style={styles.label}>Quantity to Add</Text>
            <TextInput 
              style={styles.input} 
              keyboardType="numeric" 
              placeholder="0"
              value={qty}
              onChangeText={setQty}
              autoFocus
            />

            <Text style={styles.label}>Notes (Optional)</Text>
            <TextInput 
              style={styles.input} 
              placeholder="Supplier name or reason..."
              value={notes}
              onChangeText={setNotes}
            />

            <TouchableOpacity style={[styles.saveBtn, {backgroundColor: type === 'IN' ? Theme.secondary : Theme.primary}]} onPress={saveStockTransaction}>
              <Text style={styles.saveBtnText}>Save Transaction</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setModalVisible(false)} style={{marginTop: 15}}>
              <Text style={{color: Theme.danger, textAlign: 'center'}}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { padding: 15, backgroundColor: Theme.primary, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  search: { backgroundColor: '#fff', borderRadius: 12, padding: 12, fontSize: 16, color: Theme.text },
  pCard: { backgroundColor: '#fff', padding: 15, borderRadius: 15, marginBottom: 10, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  pName: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  pInfo: { fontSize: 12, color: Theme.textLight, marginTop: 2 },
  stockBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 8 },
  stockText: { fontSize: 13, fontWeight: 'bold' },
  actionColumn: { marginLeft: 10 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, minWidth: 100 },
  btnLabel: { color: '#fff', fontSize: 12, fontWeight: 'bold', marginLeft: 5 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 25 },
  modalContent: { backgroundColor: '#fff', borderRadius: 25, padding: 25 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  prodName: { fontSize: 16, color: Theme.textLight, textAlign: 'center', marginBottom: 20, marginTop: 5 },
  label: { fontSize: 12, fontWeight: 'bold', color: Theme.textLight, marginBottom: 8, marginTop: 15 },
  input: { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 12, fontSize: 16, color: Theme.text },
  saveBtn: { padding: 18, borderRadius: 15, alignItems: 'center', marginTop: 25 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});
