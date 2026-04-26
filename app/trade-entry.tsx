import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, TextInput, Alert, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import db from './db';
import { recordTrade } from '../logic/trading';

const Theme = {
  primary: '#0f172a',
  buy: '#10b981',
  sell: '#ef4444',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function TradeEntry() {
  const router = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [type, setType] = useState<'BUY' | 'SELL'>('BUY');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = () => {
    const data = db.getAllSync('SELECT * FROM products ORDER BY name ASC');
    setProducts(data);
  };

  const handleSave = () => {
    if (!selectedProduct) return Alert.alert("Error", "Select a product");
    const p = parseFloat(price);
    const q = parseFloat(quantity);

    if (isNaN(p) || p <= 0 || isNaN(q) || q <= 0) {
      return Alert.alert("Error", "Invalid price or quantity");
    }

    try {
      recordTrade({
        product_id: selectedProduct.id,
        type,
        price: p,
        quantity: q
      });
      Alert.alert("Success", "Trade recorded!");
      router.back();
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to save trade");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>New Trade Entry</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.label}>Select Product / Asset</Text>
        <TouchableOpacity style={styles.select} onPress={() => setModalVisible(true)}>
          <Text style={selectedProduct ? styles.selectedText : styles.placeholder}>
            {selectedProduct ? selectedProduct.name : "Select a product..."}
          </Text>
          <MaterialCommunityIcons name="chevron-down" size={20} color={Theme.textLight} />
        </TouchableOpacity>

        <View style={styles.typeRow}>
          <TouchableOpacity 
            style={[styles.typeBtn, type === 'BUY' && { backgroundColor: Theme.buy }]} 
            onPress={() => setType('BUY')}
          >
            <Text style={[styles.typeText, type === 'BUY' && { color: '#fff' }]}>BUY</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.typeBtn, type === 'SELL' && { backgroundColor: Theme.sell }]} 
            onPress={() => setType('SELL')}
          >
            <Text style={[styles.typeText, type === 'SELL' && { color: '#fff' }]}>SELL</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Price per Unit (Rs.)</Text>
        <TextInput 
          style={styles.input} 
          keyboardType="numeric" 
          placeholder="0.00"
          value={price}
          onChangeText={setPrice}
        />

        <Text style={styles.label}>Quantity</Text>
        <TextInput 
          style={styles.input} 
          keyboardType="numeric" 
          placeholder="0.00"
          value={quantity}
          onChangeText={setQuantity}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Record Trade</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={modalVisible} animationType="slide">
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Product</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={{ color: Theme.sell, fontWeight: 'bold' }}>Close</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={products}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={styles.itemRow} 
                onPress={() => { setSelectedProduct(item); setModalVisible(false); }}
              >
                <Text style={styles.itemText}>{item.name}</Text>
                <Text style={styles.itemSubText}>Current Price: Rs. {item.base_price}</Text>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { backgroundColor: Theme.primary, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  scroll: { padding: 20 },
  label: { fontSize: 14, fontWeight: 'bold', color: Theme.textLight, marginBottom: 8, marginTop: 15 },
  select: { backgroundColor: '#fff', padding: 15, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  selectedText: { color: Theme.text, fontSize: 16 },
  placeholder: { color: '#94a3b8', fontSize: 16 },
  typeRow: { flexDirection: 'row', marginTop: 20, gap: 10 },
  typeBtn: { flex: 1, padding: 15, borderRadius: 12, alignItems: 'center', backgroundColor: '#e2e8f0' },
  typeText: { fontWeight: 'bold', color: Theme.textLight },
  input: { backgroundColor: '#fff', padding: 15, borderRadius: 12, fontSize: 16, borderWidth: 1, borderColor: '#e2e8f0', color: Theme.text },
  saveBtn: { backgroundColor: Theme.primary, padding: 20, borderRadius: 15, alignItems: 'center', marginTop: 40 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  modalHeader: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#eee' },
  modalTitle: { fontSize: 18, fontWeight: 'bold' },
  itemRow: { padding: 20, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  itemText: { fontSize: 16, fontWeight: '600', color: Theme.text },
  itemSubText: { fontSize: 12, color: Theme.textLight, marginTop: 4 }
});
