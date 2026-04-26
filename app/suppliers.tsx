import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, SafeAreaView, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import db from './db';

const Theme = {
  primary: '#0f172a',
  secondary: '#3b82f6',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function Suppliers() {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  const loadSuppliers = useCallback(() => {
    const data = db.getAllSync("SELECT * FROM suppliers ORDER BY name ASC");
    setSuppliers(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSuppliers();
    }, [loadSuppliers])
  );

  const filtered = suppliers.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    (s.contact && s.contact.includes(search))
  );

  const SupplierCard = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardMain}>
        <View style={styles.iconBox}>
          <MaterialCommunityIcons name="truck-delivery" size={24} color={Theme.secondary} />
        </View>
        <View style={{ flex: 1, marginLeft: 15 }}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.sub}>{item.contact || 'No Contact'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.balanceLabel}>Balance</Text>
          <Text style={[styles.balance, { color: item.balance > 0 ? '#ef4444' : '#10b981' }]}>
            Rs. {item.balance.toLocaleString()}
          </Text>
        </View>
      </View>
      {item.address && (
        <View style={styles.addressBox}>
          <MaterialCommunityIcons name="map-marker-outline" size={14} color={Theme.textLight} />
          <Text style={styles.addressText}>{item.address}</Text>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={20} color={Theme.textLight} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search suppliers..."
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => <SupplierCard item={item} />}
        contentContainerStyle={{ padding: 20 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="account-search-outline" size={60} color="#cbd5e1" />
            <Text style={styles.emptyText}>No suppliers found.</Text>
            <Text style={styles.emptySub}>Import them in Settings or add manually.</Text>
          </View>
        }
      />

      <TouchableOpacity 
        style={styles.fab}
        onPress={() => router.push('/add-supplier')}
      >
        <MaterialCommunityIcons name="plus" size={30} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { padding: 20, backgroundColor: Theme.primary },
  searchBar: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#1e293b', 
    padding: 10, 
    borderRadius: 12 
  },
  searchInput: { flex: 1, marginLeft: 10, color: '#fff', fontSize: 16 },
  card: { 
    backgroundColor: '#fff', 
    borderRadius: 16, 
    padding: 15, 
    marginBottom: 15, 
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2
  },
  cardMain: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 45, height: 45, borderRadius: 12, backgroundColor: '#3b82f615', justifyContent: 'center', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  sub: { fontSize: 13, color: Theme.textLight, marginTop: 2 },
  balanceLabel: { fontSize: 10, color: Theme.textLight, textTransform: 'uppercase' },
  balance: { fontSize: 15, fontWeight: '700' },
  addressBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginTop: 10, 
    paddingTop: 10, 
    borderTopWidth: 1, 
    borderTopColor: '#f1f5f9' 
  },
  addressText: { fontSize: 12, color: Theme.textLight, marginLeft: 5 },
  empty: { alignItems: 'center', marginTop: 100 },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: Theme.text, marginTop: 10 },
  emptySub: { fontSize: 14, color: Theme.textLight, marginTop: 5 },
  fab: {
    position: 'absolute',
    right: 25,
    bottom: 25,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Theme.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5
  }
});
