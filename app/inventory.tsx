import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, SafeAreaView, RefreshControl } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import db from './db';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  accent: '#6366f1',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
  danger: '#ef4444',
};

export default function Inventory() {
  const router = useRouter();
  const [positions, setPositions] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchPositions = React.useCallback(() => {
    try {
      const data = db.getAllSync(`
        SELECT p.*, pos.total_quantity, pos.average_price 
        FROM products p 
        LEFT JOIN positions pos ON p.id = pos.product_id 
        ORDER BY p.name ASC
      `);
      setPositions(data || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    fetchPositions();
  }, [fetchPositions]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPositions();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <TextInput 
          style={styles.search} 
          placeholder="Search Assets..." 
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch} 
        />
      </View>

      <FlatList
        data={positions.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))}
        contentContainerStyle={{ padding: 15 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        renderItem={({ item }) => {
          const unrealizedProfit = (item.total_quantity || 0) * (item.base_price - (item.average_price || 0));
          
          return (
            <View style={styles.pCard}>
              <View style={{flex: 1}}>
                <Text style={styles.pName}>{item.name}</Text>
                <Text style={styles.pInfo}>Avg Cost: Rs. {(item.average_price || 0).toLocaleString()}</Text>
                <Text style={styles.pInfo}>Market Price: Rs. {item.base_price.toLocaleString()}</Text>
                
                <View style={[styles.stockBadge, { backgroundColor: (item.total_quantity || 0) > 0 ? Theme.secondary + '15' : '#f1f5f9' }]}>
                  <Text style={[styles.stockText, { color: (item.total_quantity || 0) > 0 ? Theme.secondary : Theme.textLight }]}>
                    Holding: {item.total_quantity || 0} units
                  </Text>
                </View>
              </View>
              
              <View style={styles.profitColumn}>
                <Text style={styles.profitLabel}>Unrealized P/L</Text>
                <Text style={[styles.profitValue, { color: unrealizedProfit >= 0 ? Theme.secondary : Theme.danger }]}>
                  {unrealizedProfit >= 0 ? '+' : ''}{unrealizedProfit.toLocaleString()}
                </Text>
                <TouchableOpacity 
                  style={styles.tradeBtn} 
                  onPress={() => router.push('/trade-entry')}
                >
                  <Text style={styles.tradeBtnText}>Trade</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { padding: 15, backgroundColor: Theme.primary, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, flexDirection: 'row', alignItems: 'center' },
  backBtn: { marginRight: 15 },
  search: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 10, fontSize: 16, color: Theme.text },
  pCard: { backgroundColor: '#fff', padding: 18, borderRadius: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  pName: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  pInfo: { fontSize: 12, color: Theme.textLight, marginTop: 2 },
  stockBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, marginTop: 10 },
  stockText: { fontSize: 12, fontWeight: 'bold' },
  profitColumn: { alignItems: 'flex-end', marginLeft: 10 },
  profitLabel: { fontSize: 10, color: Theme.textLight, textTransform: 'uppercase' },
  profitValue: { fontSize: 16, fontWeight: 'bold', marginTop: 2 },
  tradeBtn: { backgroundColor: Theme.primary, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 10, marginTop: 10 },
  tradeBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' }
});
