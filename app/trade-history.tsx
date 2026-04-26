import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, SafeAreaView, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import db from './db';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const Theme = {
  primary: '#0f172a',
  buy: '#10b981',
  sell: '#ef4444',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function TradeHistory() {
  const router = useRouter();
  const [trades, setTrades] = useState<any[]>([]);

  useEffect(() => {
    fetchTrades();
  }, []);

  const fetchTrades = () => {
    const data = db.getAllSync(`
      SELECT t.*, p.name as product_name 
      FROM trades t 
      JOIN products p ON t.product_id = p.id 
      ORDER BY t.date DESC
    `);
    setTrades(data);
  };

  const exportCSV = async () => {
    try {
      let csv = 'ID,Date,Product,Type,Price,Quantity,Total\n';
      trades.forEach(t => {
        csv += `${t.id},${t.date},${t.product_name},${t.type},${t.price},${t.quantity},${(t.price * t.quantity).toFixed(2)}\n`;
      });

      const fileUri = FileSystem.documentDirectory + 'trade_history.csv';
      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });
      await Sharing.shareAsync(fileUri);
    } catch (e) {
      Alert.alert("Error", "Failed to export CSV");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Trade History</Text>
        <TouchableOpacity onPress={exportCSV}>
          <MaterialCommunityIcons name="export" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={trades}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ padding: 20 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={[styles.typeBadge, { backgroundColor: item.type === 'BUY' ? Theme.buy + '20' : Theme.sell + '20' }]}>
              <Text style={[styles.typeText, { color: item.type === 'BUY' ? Theme.buy : Theme.sell }]}>{item.type}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 15 }}>
              <Text style={styles.pName}>{item.product_name}</Text>
              <Text style={styles.date}>{new Date(item.date).toLocaleString()}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.price}>Rs. {item.price.toLocaleString()}</Text>
              <Text style={styles.qty}>{item.quantity} units</Text>
              <Text style={styles.total}>Total: Rs. {(item.price * item.quantity).toLocaleString()}</Text>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { backgroundColor: Theme.primary, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  card: { backgroundColor: '#fff', padding: 15, borderRadius: 15, marginBottom: 12, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  typeBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, minWidth: 60, alignItems: 'center' },
  typeText: { fontWeight: 'bold', fontSize: 12 },
  pName: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  date: { fontSize: 11, color: Theme.textLight, marginTop: 4 },
  price: { fontSize: 15, fontWeight: 'bold', color: Theme.text },
  qty: { fontSize: 12, color: Theme.textLight },
  total: { fontSize: 12, fontWeight: 'bold', color: Theme.primary, marginTop: 4 }
});
