import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, RefreshControl, FlatList } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import db from '../db';
import { getPortfolioSummary } from '../../logic/trading';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  accent: '#6366f1',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#1e293b',
  textLight: '#64748b',
  danger: '#ef4444',
};

export default function Dashboard() {
  const router = useRouter();
  const [summary, setSummary] = useState({ totalInvestment: 0, currentValue: 0, totalProfit: 0 });
  const [recentTrades, setRecentTrades] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [shopName, setShopName] = useState('Trade & Profit Manager');

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchData();
    setRefreshing(false);
  }, []);

  const fetchData = () => {
    try {
      const portfolio = getPortfolioSummary();
      setSummary(portfolio);

      const trades = db.getAllSync(`
        SELECT t.*, p.name as product_name 
        FROM trades t 
        JOIN products p ON t.product_id = p.id 
        ORDER BY t.date DESC LIMIT 5
      `);
      setRecentTrades(trades);

      const settings = db.getAllSync(`SELECT value FROM settings WHERE key = 'shop_name'`) as any;
      if (settings.length > 0) setShopName(settings[0].value);
    } catch (e) {
      console.error("Dashboard DB fetch error:", e);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView 
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.welcome}>Trading Dashboard,</Text>
            <Text style={styles.shopName}>{shopName}</Text>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/settings')}>
            <MaterialCommunityIcons name="cog-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>Total Investment</Text>
              <Text style={styles.summaryValue}>Rs. {summary.totalInvestment.toLocaleString()}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.summaryLabel}>Current Value</Text>
              <Text style={[styles.summaryValue, { color: Theme.accent }]}>Rs. {summary.currentValue.toLocaleString()}</Text>
            </View>
          </View>
          
          <View style={[styles.profitBadge, { backgroundColor: summary.totalProfit >= 0 ? Theme.secondary + '20' : Theme.danger + '20' }]}>
            <MaterialCommunityIcons 
              name={summary.totalProfit >= 0 ? "trending-up" : "trending-down"} 
              size={20} 
              color={summary.totalProfit >= 0 ? Theme.secondary : Theme.danger} 
            />
            <Text style={[styles.profitText, { color: summary.totalProfit >= 0 ? Theme.secondary : Theme.danger }]}>
              {summary.totalProfit >= 0 ? '+' : ''}{summary.totalProfit.toLocaleString()} ({((summary.totalProfit / (summary.totalInvestment || 1)) * 100).toFixed(2)}%)
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.mainAction} onPress={() => router.push('/trade-entry')}>
            <MaterialCommunityIcons name="plus-circle" size={24} color="#fff" />
            <Text style={styles.mainActionText}>New Trade</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.mainAction, { backgroundColor: Theme.accent }]} onPress={() => router.push('/inventory')}>
            <MaterialCommunityIcons name="chart-line" size={24} color="#fff" />
            <Text style={styles.mainActionText}>Portfolio</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Trades</Text>
          <TouchableOpacity onPress={() => router.push('/trade-history')}>
            <Text style={styles.viewAll}>View All</Text>
          </TouchableOpacity>
        </View>

        {recentTrades.map((trade, idx) => (
          <View key={idx} style={styles.tradeRow}>
            <View style={[styles.typeIndicator, { backgroundColor: trade.type === 'BUY' ? Theme.secondary : Theme.danger }]} />
            <View style={{ flex: 1, marginLeft: 15 }}>
              <Text style={styles.tradeName}>{trade.product_name}</Text>
              <Text style={styles.tradeDate}>{new Date(trade.date).toLocaleDateString()}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.tradePrice}>Rs. {trade.price.toLocaleString()}</Text>
              <Text style={styles.tradeQty}>{trade.quantity} units</Text>
            </View>
          </View>
        ))}

        <View style={styles.grid}>
          <TouchableOpacity style={styles.gridItem} onPress={() => router.push('/reports')}>
            <MaterialCommunityIcons name="file-chart" size={28} color={Theme.accent} />
            <Text style={styles.gridText}>Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridItem} onPress={() => router.push('/profit-sharing')}>
            <MaterialCommunityIcons name="account-group" size={28} color={Theme.secondary} />
            <Text style={styles.gridText}>Partners</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridItem} onPress={() => router.push('/add-product')}>
            <MaterialCommunityIcons name="plus-box-outline" size={28} color="#f59e0b" />
            <Text style={styles.gridText}>Add Asset</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.gridItem} onPress={() => router.push('/settings')}>
            <MaterialCommunityIcons name="cog-outline" size={28} color="#64748b" />
            <Text style={styles.gridText}>Settings</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { padding: 25, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Theme.primary, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, paddingBottom: 50 },
  welcome: { color: '#94a3b8', fontSize: 14 },
  shopName: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  profileBtn: { width: 45, height: 45, borderRadius: 22.5, backgroundColor: 'rgba(255,255,255,0.1)', justifyContent: 'center', alignItems: 'center' },
  summaryCard: { margin: 20, marginTop: -30, backgroundColor: '#fff', padding: 25, borderRadius: 25, elevation: 8, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  summaryLabel: { color: '#64748b', fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  summaryValue: { fontSize: 20, fontWeight: 'bold', color: Theme.text, marginTop: 5 },
  profitBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 15 },
  profitText: { fontSize: 16, fontWeight: 'bold', marginLeft: 8 },
  actionRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 15 },
  mainAction: { flex: 1, backgroundColor: Theme.secondary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 18, borderRadius: 20, elevation: 4 },
  mainActionText: { color: '#fff', fontWeight: 'bold', marginLeft: 10, fontSize: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25, marginTop: 30, marginBottom: 15 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: Theme.text },
  viewAll: { color: Theme.accent, fontWeight: 'bold' },
  tradeRow: { backgroundColor: '#fff', marginHorizontal: 20, marginBottom: 10, padding: 15, borderRadius: 18, flexDirection: 'row', alignItems: 'center', elevation: 2 },
  typeIndicator: { width: 4, height: 30, borderRadius: 2 },
  tradeName: { fontSize: 15, fontWeight: 'bold', color: Theme.text },
  tradeDate: { fontSize: 12, color: Theme.textLight, marginTop: 2 },
  tradePrice: { fontSize: 15, fontWeight: 'bold', color: Theme.text },
  tradeQty: { fontSize: 12, color: Theme.textLight },
  grid: { padding: 15, flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  gridItem: { width: '22%', backgroundColor: '#fff', padding: 15, borderRadius: 18, margin: '1.5%', alignItems: 'center', elevation: 2 },
  gridText: { fontSize: 10, fontWeight: 'bold', color: Theme.text, marginTop: 8 }
});
