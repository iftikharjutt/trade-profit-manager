import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Alert, Modal, FlatList } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import db from './db';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  accent: '#6366f1',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function Reports() {
  const router = useRouter();
  const [tab, setTab] = useState<'stats' | 'bills' | 'recoveries'>('stats');
  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areas, setAreas] = useState<string[]>([]);
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalSales: 0,
    totalRecoveries: 0,
    totalCustomers: 0,
    topCustomers: [] as any[],
    stockValue: 0,
    estimatedProfit: 0,
  });
  const [bills, setBills] = useState<any[]>([]);
  const [recoveries, setRecoveries] = useState<any[]>([]);
  const [shopName, setShopName] = useState('Trade & Profit Manager');

  /**
   * REFACTOR: Optimized Fetching (Performance)
   * We only refetch what is necessary based on tab changes.
   */
  useEffect(() => {
    if (tab === 'stats') fetchStats();
    if (tab === 'bills') fetchBills();
    if (tab === 'recoveries') fetchRecoveries();
    fetchAreas();
    
    // Fetch shop name dynamically for reports
    try {
      const nameSet = db.getAllSync("SELECT value FROM settings WHERE key = 'shop_name'")[0] as any;
      if (nameSet?.value) setShopName(nameSet.value);
    } catch (e) {}
  }, [tab, selectedAreaFilter]);

  // REFACTOR: Parameterized Query for Security
  const fetchAreas = React.useCallback(() => {
    try {
      const data = db.getAllSync(`
        SELECT DISTINCT COALESCE(area, ?) as area_name 
        FROM customers 
        WHERE area IS NOT NULL AND area != ?
      `, ['General', '']) as any[];
      setAreas(data.map(i => i.area_name));
    } catch (e) {
      console.error("REPORT_FETCH_AREAS_ERROR", e);
    }
  }, []);

  // REFACTOR: Optimized calculations
  const totalPending = React.useMemo(() => {
    return stats.totalSales - stats.totalRecoveries;
  }, [stats]);

  const fetchStats = React.useCallback(() => {
    try {
      const sales = db.getAllSync('SELECT SUM(total_amount) as total FROM orders') as any[];
      const recs = db.getAllSync('SELECT SUM(amount) as total FROM recoveries') as any[];
      const customers = db.getAllSync('SELECT COUNT(*) as count FROM customers') as any[];
      
      const stock = db.getAllSync('SELECT SUM(current_stock * unit_cost) as valuation FROM products') as any[];
      
      // Profit estimation: (Sale Price - Unit Cost) * Quantity for all order items
      const profit = db.getAllSync(`
        SELECT SUM((oi.rate - p.unit_cost) * oi.quantity) as total_profit
        FROM order_items oi
        JOIN products p ON oi.product_name = p.name
      `) as any[];

      const topCust = db.getAllSync(`
        SELECT c.name, SUM(o.total_amount) as total 
        FROM customers c 
        JOIN orders o ON c.id = o.customer_id 
        GROUP BY c.id 
        ORDER BY total DESC 
        LIMIT 5
      `) as any[];

      setStats({
        totalSales: Number(sales[0]?.total || 0),
        totalRecoveries: Number(recs[0]?.total || 0),
        totalCustomers: Number(customers[0]?.count || 0),
        stockValue: Number(stock[0]?.valuation || 0),
        estimatedProfit: Number(profit[0]?.total_profit || 0),
        topCustomers: topCust.map(c => ({ ...c, total: Number(c.total || 0) })),
      });
    } catch (e) { console.error("FETCH_STATS_ERROR", e); }
  }, []);

  const fetchBills = React.useCallback(() => {
    try {
      const data = db.getAllSync(`
        SELECT o.*, c.name as customer_name 
        FROM orders o 
        JOIN customers c ON o.customer_id = c.id 
        ORDER BY o.timestamp DESC 
        LIMIT 30
      `);
      setBills(data);
    } catch (e) { console.error("FETCH_BILLS_ERROR", e); }
  }, []);

  const fetchRecoveries = React.useCallback(() => {
    try {
      let query = `
        SELECT r.*, c.name as customer_name, COALESCE(c.area, 'General') as area_name 
        FROM recoveries r 
        JOIN customers c ON r.customer_id = c.id 
      `;
      let params: any[] = [];
      
      if (selectedAreaFilter) {
        query += ` WHERE COALESCE(c.area, 'General') = ? `;
        params.push(selectedAreaFilter);
        query += ` ORDER BY r.timestamp DESC LIMIT 50 `;
      } else {
        query += ` ORDER BY area_name ASC, r.timestamp DESC LIMIT 100 `;
      }
      
      const data = db.getAllSync(query, params);
      setRecoveries(data);
    } catch (e) { console.error("FETCH_RECOVERIES_ERROR", e); }
  }, [selectedAreaFilter]);

  const generatePDF = async () => {
    const html = `
      <html>
        <head>
          <style>
            body { font-family: 'Helvetica'; padding: 20px; color: #1e293b; }
            h1 { color: #0f172a; text-align: center; }
            .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 20px; }
            .stat-box { background: #f1f5f9; padding: 15px; border-radius: 10px; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
            th { background-color: #0f172a; color: white; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${shopName}</h1>
            <p style="text-align: center;">Business Summary Report - ${new Date().toLocaleDateString()}</p>
          </div>
          <div class="stat-box">
            <p><strong>Total Sales:</strong> Rs. ${(stats.totalSales || 0).toLocaleString()}</p>
            <p><strong>Total Cash Recovered:</strong> Rs. ${(stats.totalRecoveries || 0).toLocaleString()}</p>
            <p><strong>Estimated Profit:</strong> Rs. ${(stats.estimatedProfit || 0).toLocaleString()}</p>
            <p><strong>Current Stock Value:</strong> Rs. ${(stats.stockValue || 0).toLocaleString()}</p>
          </div>
          <h2>Top 5 Customers</h2>
          <table>
            <tr><th>Customer Name</th><th>Total Purchase</th></tr>
            ${stats.topCustomers.map(c => `<tr><td>${c.name}</td><td>Rs. ${(c.total || 0).toLocaleString()}</td></tr>`).join('')}
          </table>
          <p style="margin-top: 50px; text-align: center; font-size: 10px; color: #64748b;">
            Generated by Trade & Profit Manager App
          </p>
        </body>
      </html>
    `;

    try {
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (e) {
      Alert.alert("Error", "Failed to generate report");
    }
  };

  const printBill = async (bill: any) => {
    try {
      const items = db.getAllSync('SELECT * FROM order_items WHERE order_id = ?', [bill.id || 0]) as any[];
      const html = `
        <html>
          <head>
            <style>
              body { font-family: 'Helvetica'; padding: 10px; color: #000; }
              .center { text-align: center; }
              .header { border-bottom: 1px dashed #000; padding-bottom: 10px; margin-bottom: 10px; }
              table { width: 100%; border-collapse: collapse; }
              th { border-bottom: 1px solid #000; text-align: left; }
              td { padding: 5px 0; }
              .total-row { border-top: 1px solid #000; font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="header center">
              <h2 style="margin:0; text-transform: uppercase;">${shopName}</h2>
              <p style="margin:5px 0">Purani Galla Mandi</p>
              <p><strong>INVOICE #${bill.id || 'N/A'}</strong></p>
            </div>
            <p><strong>Customer:</strong> ${bill.customer_name || 'Walk-in'}</p>
            <p><strong>Date:</strong> ${bill.timestamp ? new Date(bill.timestamp).toLocaleString() : 'N/A'}</p>
            <table>
              <thead>
                <tr><th>Item</th><th>Qty</th><th>Rate</th><th>Total</th></tr>
              </thead>
              <tbody>
                ${items.map(i => `
                  <tr>
                    <td>${i.product_name}</td>
                    <td>${i.quantity} ${i.unit}</td>
                    <td>${i.rate}</td>
                    <td>${i.subtotal}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            <div style="margin-top:10px; border-top:1px dashed #000; padding-top:10px">
              <div style="display:flex; justify-content:space-between">
                <span>Grand Total:</span> <span>Rs. ${(bill.total_amount || 0).toLocaleString()}</span>
              </div>
              <div style="display:flex; justify-content:space-between">
                <span>Cash Paid:</span> <span>Rs. ${(bill.cash_paid || 0).toLocaleString()}</span>
              </div>
              <div style="display:flex; justify-content:space-between; font-weight:bold">
                <span>Balance:</span> <span>Rs. ${((bill.total_amount || 0) - (bill.cash_paid || 0)).toLocaleString()}</span>
              </div>
            </div>
            <p class="center" style="margin-top:30px">--- Thank You ---</p>
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (e) { Alert.alert("Error", "Print Failed"); }
  };

  const printRecovery = async (rec: any) => {
    const html = `
      <html>
        <body style="font-family: 'Helvetica'; padding: 40px; text-align: center;">
          <h1 style="margin:0; text-transform: uppercase;">${shopName}</h1>
          <p>Purani Galla Mandi</p>
          <div style="border: 2px solid #000; padding: 20px; margin-top: 30px; border-radius: 10px;">
            <h2 style="text-decoration: underline;">RECOVERY RECEIPT</h2>
            <p style="text-align: left; font-size: 1.2em;">
              <strong>Receipt No:</strong> REC-${rec.id || 'N/A'}<br>
              <strong>Date:</strong> ${rec.timestamp ? new Date(rec.timestamp).toLocaleString() : 'N/A'}<br>
              <strong>Customer:</strong> ${rec.customer_name || 'N/A'}<br>
              <strong>Amount Received:</strong> <span style="font-size: 1.5em; font-weight: bold;">Rs. ${(rec.amount || 0).toLocaleString()}</span>
            </p>
            <p style="margin-top: 50px;">_________________________<br>Authorized Signature</p>
          </div>
        </body>
      </html>
    `;
    try {
      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
    } catch (e) { Alert.alert("Error", "Print Failed"); }
  };

  const generateAreaReport = async (selectedArea: string | null) => {
    try {
      // 1. Fetch Area Summary
      const summaryQuery = selectedArea 
        ? `SELECT COALESCE(area, 'General') as area_name, SUM(balance) as area_pending FROM customers WHERE COALESCE(area, 'General') = ?`
        : `SELECT COALESCE(area, 'General') as area_name, SUM(balance) as area_pending FROM customers GROUP BY area_name`;
      
      const summaryData = db.getAllSync(summaryQuery, selectedArea ? [selectedArea] : []) as any[];

      // 2. Fetch Detailed Customer List (Those who owe money)
      const detailQuery = selectedArea
        ? `SELECT name, contact, balance, (SELECT SUM(amount) FROM recoveries WHERE customer_id = c.id) as recovered FROM customers c WHERE COALESCE(area, 'General') = ? AND balance > 0 ORDER BY name ASC`
        : `SELECT name, contact, balance, (SELECT SUM(amount) FROM recoveries WHERE customer_id = c.id) as recovered, COALESCE(area, 'General') as area_name FROM customers c WHERE balance > 0 ORDER BY area_name ASC, name ASC`;
      
      const customerDetails = db.getAllSync(detailQuery, selectedArea ? [selectedArea] : []) as any[];

      const html = `
        <html>
          <head>
            <style>
              body { font-family: 'Helvetica'; padding: 15px; color: #1e293b; }
              h1 { color: #0f172a; text-align: center; margin-bottom: 5px; }
              .shop-name { text-align: center; font-weight: bold; font-size: 1.2em; margin-bottom: 20px; color: #64748b; }
              .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 20px; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 0.9em; }
              th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
              th { background-color: #0f172a; color: white; }
              .area-title { background-color: #f1f5f9; font-weight: bold; padding: 10px; margin-top: 20px; border-left: 4px solid #0f172a; }
              .summary-line { font-size: 0.95em; margin: 10px 0; font-weight: 500; }
              .pending { color: #ef4444; font-weight: bold; }
              .footer { margin-top: 30px; text-align: center; font-size: 10px; color: #94a3b8; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>Recoverable Customers Report</h1>
              <div class="shop-name">${shopName} - Area: ${selectedArea || 'All Areas'}</div>
            </div>

            ${summaryData.map(area => {
              const areaCustomers = customerDetails.filter(c => (selectedArea ? true : c.area_name === area.area_name));
              if (areaCustomers.length === 0) return '';
              
              const areaRecovered = areaCustomers.reduce((sum: number, c: any) => sum + (c.recovered || 0), 0);

              return `
                <div class="area-title">AREA: ${area.area_name}</div>
                <p class="summary-line">Recovered: Rs. ${areaRecovered.toLocaleString()} | Total Pending: Rs. ${(area.area_pending || 0).toLocaleString()}</p>
                <table>
                  <thead>
                    <tr>
                      <th>Customer Name</th>
                      <th>Contact</th>
                      <th>Recovered</th>
                      <th>Pending Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${areaCustomers.map(c => `
                      <tr>
                        <td>${c.name}</td>
                        <td>${c.contact || '-'}</td>
                        <td>Rs. ${(c.recovered || 0).toLocaleString()}</td>
                        <td class="pending">Rs. ${(c.balance || 0).toLocaleString()}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              `;
            }).join('')}

            <div class="footer">
              Generated by Trade & Profit Manager App • ${new Date().toLocaleString()}
            </div>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
      setAreaModalVisible(false);
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to generate area report");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Business Reports</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity style={[styles.tab, tab === 'stats' && styles.activeTab]} onPress={() => setTab('stats')}>
          <Text style={[styles.tabText, tab === 'stats' && styles.activeTabText]}>Stats</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === 'bills' && styles.activeTab]} onPress={() => setTab('bills')}>
          <Text style={[styles.tabText, tab === 'bills' && styles.activeTabText]}>Bills</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === 'recoveries' && styles.activeTab]} onPress={() => setTab('recoveries')}>
          <Text style={[styles.tabText, tab === 'recoveries' && styles.activeTabText]}>Recoveries</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === 'stats' && (
          <>
            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>Total Revenue</Text>
              <Text style={styles.heroValue}>Rs. {(stats.totalSales || 0).toLocaleString()}</Text>
              <View style={styles.progressRow}>
                <View style={styles.statMini}>
                  <Text style={styles.miniLabel}>Recovered</Text>
                  <Text style={styles.miniValue}>Rs. {(stats.totalRecoveries || 0).toLocaleString()}</Text>
                </View>
                <View style={styles.statMini}>
                  <Text style={styles.miniLabel}>Pending</Text>
                  <Text style={[styles.miniValue, { color: '#ef4444' }]}>
                    Rs. {(totalPending || 0).toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.row}>
              <View style={[styles.miniCard, {marginRight: 10}]}>
                <Text style={styles.miniCardLabel}>Est. Profit</Text>
                <Text style={[styles.miniCardValue, {color: Theme.secondary}]}>Rs. {stats.estimatedProfit.toLocaleString()}</Text>
              </View>
              <View style={styles.miniCard}>
                <Text style={styles.miniCardLabel}>Stock Value</Text>
                <Text style={[styles.miniCardValue, {color: '#f59e0b'}]}>Rs. {stats.stockValue.toLocaleString()}</Text>
              </View>
            </View>

            <TouchableOpacity style={[styles.pdfBtn, { backgroundColor: Theme.secondary, marginTop: 20 }]} onPress={() => setAreaModalVisible(true)}>
              <MaterialCommunityIcons name="map-marker-radius" size={24} color="#fff" />
              <Text style={styles.pdfBtnText}>Download Area Report</Text>
            </TouchableOpacity>

            <Text style={styles.sectionTitle}>Top 5 Customers</Text>
            {stats.topCustomers.map((c, i) => (
              <View key={i} style={styles.custRow}>
                <Text style={styles.custName}>{c.name || 'Unknown'}</Text>
                <Text style={styles.custTotal}>Rs. {(c.total || 0).toLocaleString()}</Text>
              </View>
            ))}

            <TouchableOpacity style={styles.pdfBtn} onPress={generatePDF}>
              <MaterialCommunityIcons name="file-pdf-box" size={24} color="#fff" />
              <Text style={styles.pdfBtnText}>Download Full Report</Text>
            </TouchableOpacity>
          </>
        )}

        {tab === 'bills' && bills.map((b, i) => (
          <TouchableOpacity key={i} style={styles.custRow} onPress={() => printBill(b)}>
            <View>
              <Text style={styles.custName}>{b.customer_name || 'Walk-in'}</Text>
              <Text style={styles.miniLabel}>{b.timestamp ? new Date(b.timestamp).toLocaleDateString() : 'N/A'}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.custTotal}>Rs. {(b.total_amount || 0).toLocaleString()}</Text>
              <MaterialCommunityIcons name="printer" size={16} color={Theme.accent} />
            </View>
          </TouchableOpacity>
        ))}

        {tab === 'recoveries' && (
          <View>
            <View style={styles.filterBar}>
               <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                 <TouchableOpacity 
                   style={[styles.filterChip, !selectedAreaFilter && styles.filterChipActive]}
                   onPress={() => setSelectedAreaFilter(null)}
                 >
                   <Text style={[styles.filterChipText, !selectedAreaFilter && styles.filterChipActiveText]}>All Areas</Text>
                 </TouchableOpacity>
                 {areas.map(area => (
                   <TouchableOpacity 
                     key={area}
                     style={[styles.filterChip, selectedAreaFilter === area && styles.filterChipActive]}
                     onPress={() => setSelectedAreaFilter(area)}
                   >
                     <Text style={[styles.filterChipText, selectedAreaFilter === area && styles.filterChipActiveText]}>{area}</Text>
                   </TouchableOpacity>
                 ))}
               </ScrollView>
            </View>
            {recoveries.map((r, i) => {
              const showHeader = !selectedAreaFilter && (i === 0 || recoveries[i-1].area_name !== r.area_name);
              return (
                <React.Fragment key={i}>
                  {showHeader && (
                    <View style={styles.areaHeader}>
                      <MaterialCommunityIcons name="map-marker" size={18} color={Theme.primary} />
                      <Text style={styles.areaHeaderText}>{r.area_name}</Text>
                    </View>
                  )}
                  <TouchableOpacity style={styles.custRow} onPress={() => printRecovery(r)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.custName}>{r.customer_name || 'N/A'}</Text>
                      <Text style={styles.miniLabel}>{r.area_name} • {r.timestamp ? new Date(r.timestamp).toLocaleDateString() : 'N/A'}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.custTotal, { color: Theme.secondary }]}>Rs. {(r.amount || 0).toLocaleString()}</Text>
                      <MaterialCommunityIcons name="printer" size={16} color={Theme.accent} />
                    </View>
                  </TouchableOpacity>
                </React.Fragment>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal visible={areaModalVisible} transparent animationType="slide" onRequestClose={() => setAreaModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Area for Report</Text>
            <FlatList
              data={['Full (All Areas)', ...areas]}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.areaItem} 
                  onPress={() => generateAreaReport(item === 'Full (All Areas)' ? null : item)}
                >
                  <MaterialCommunityIcons name={item === 'Full (All Areas)' ? "earth" : "map-marker"} size={20} color={Theme.primary} />
                  <Text style={styles.areaItemText}>{item}</Text>
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity onPress={() => setAreaModalVisible(false)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { backgroundColor: Theme.primary, height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', padding: 5, margin: 15, borderRadius: 15, elevation: 2 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12 },
  activeTab: { backgroundColor: Theme.primary },
  tabText: { fontWeight: '600', color: Theme.textLight },
  activeTabText: { color: '#fff' },
  scroll: { padding: 15 },
  heroCard: { backgroundColor: Theme.primary, padding: 25, borderRadius: 25, elevation: 5 },
  heroLabel: { color: '#94a3b8', fontSize: 14 },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: 'bold', marginVertical: 10 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 15 },
  statMini: { flex: 1 },
  miniLabel: { color: '#94a3b8', fontSize: 11 },
  miniValue: { color: Theme.secondary, fontSize: 15, fontWeight: 'bold' },
  row: { flexDirection: 'row', marginTop: 15 },
  miniCard: { flex: 1, backgroundColor: '#fff', padding: 15, borderRadius: 18, elevation: 2 },
  miniCardLabel: { fontSize: 11, color: Theme.textLight, fontWeight: '600' },
  miniCardValue: { fontSize: 16, fontWeight: 'bold', marginTop: 5 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: Theme.text, marginVertical: 20 },
  custRow: { backgroundColor: '#fff', padding: 15, borderRadius: 15, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, elevation: 1 },
  custName: { fontWeight: '600', color: Theme.text },
  custTotal: { fontWeight: 'bold', color: Theme.primary },
  pdfBtn: { backgroundColor: Theme.accent, padding: 20, borderRadius: 20, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 30 },
  pdfBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16, marginLeft: 10 },
  filterBar: { marginBottom: 15, paddingHorizontal: 5 },
  filterChip: { backgroundColor: '#fff', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, marginRight: 10, borderWidth: 1, borderColor: '#e2e8f0', elevation: 1 },
  filterChipActive: { backgroundColor: Theme.primary, borderColor: Theme.primary },
  filterChipText: { color: Theme.textLight, fontSize: 13, fontWeight: '600' },
  filterChipActiveText: { color: '#fff' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', padding: 25, borderTopLeftRadius: 30, borderTopRightRadius: 30, maxHeight: '80%' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  areaItem: { flexDirection: 'row', alignItems: 'center', padding: 18, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  areaItemText: { fontSize: 16, color: Theme.text, marginLeft: 15 },
  closeBtn: { marginTop: 10, padding: 15, alignItems: 'center' },
  closeBtnText: { color: '#ef4444', fontWeight: 'bold', fontSize: 16 },
  areaHeader: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 5, marginTop: 10, marginBottom: 5 },
  areaHeaderText: { fontSize: 14, fontWeight: 'bold', color: '#0f172a', marginLeft: 5, textTransform: 'uppercase', letterSpacing: 1 }
});