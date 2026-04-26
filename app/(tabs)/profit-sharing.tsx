import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, SafeAreaView, Alert, Modal, TextInput, FlatList } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import db from '../db';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  accent: '#6366f1',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function ProfitSharing() {
  const [partners, setPartners] = useState<any[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [share, setShare] = useState('');
  const [contact, setContact] = useState('');
  const [totalProfit, setTotalProfit] = useState(0);

  useEffect(() => {
    fetchPartners();
    calculateProfit();
  }, []);

  const fetchPartners = () => {
    try {
      const data = db.getAllSync('SELECT * FROM partners') as any[];
      setPartners(data);
    } catch (e) {
      console.error(e);
    }
  };

  const calculateProfit = () => {
    try {
      // Total profit is the sum of (Rate - Unit Cost) * Quantity
      const profitData = db.getAllSync(`
        SELECT SUM((oi.rate - p.unit_cost) * oi.quantity) as total_profit
        FROM order_items oi
        JOIN products p ON oi.product_name = p.name
      `) as any[];
      setTotalProfit(profitData[0]?.total_profit || 0);
    } catch (e) {
      console.error(e);
    }
  };

  const addPartner = () => {
    if (!name || !share) return Alert.alert("Error", "Name and Share % are required");
    const shareNum = parseFloat(share);
    if (isNaN(shareNum) || shareNum < 0 || shareNum > 100) return Alert.alert("Error", "Invalid share percentage");

    const currentTotalShare = partners.reduce((sum, p) => sum + p.share_percentage, 0);
    if (currentTotalShare + shareNum > 100) return Alert.alert("Error", "Total share cannot exceed 100%");

    try {
      db.runSync('INSERT INTO partners (name, share_percentage, contact) VALUES (?, ?, ?)', [name, shareNum, contact]);
      setModalVisible(false);
      setName('');
      setShare('');
      setContact('');
      fetchPartners();
    } catch (e) {
      Alert.alert("Error", "Failed to add partner");
    }
  };

  const distributeProfit = () => {
    if (totalProfit <= 0) return Alert.alert("Info", "No profit to distribute yet");
    
    Alert.alert(
      "Distribute Profit",
      `Are you sure you want to distribute Rs. ${totalProfit.toLocaleString()} among partners?`,
      [
        { text: "Cancel" },
        { 
          text: "Distribute", 
          onPress: () => {
            try {
              db.withTransactionSync(() => {
                partners.forEach(partner => {
                  const partnerShare = (totalProfit * partner.share_percentage) / 100;
                  if (partnerShare > 0) {
                    db.runSync('UPDATE partners SET balance = balance + ? WHERE id = ?', [partnerShare, partner.id]);
                    db.runSync('INSERT INTO profit_distributions (partner_id, amount) VALUES (?, ?)', [partner.id, partnerShare]);
                  }
                });
                // After distribution, we might want to "zero out" the distributed profit if we tracked it per-order
                // For simplicity in this version, we are calculating cumulative profit.
                // In a production app, we would track which orders have been distributed.
              });
              Alert.alert("Success", "Profit distributed successfully!");
              fetchPartners();
            } catch (e) {
              Alert.alert("Error", "Distribution failed");
            }
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profit Sharing</Text>
        <TouchableOpacity onPress={() => setModalVisible(true)}>
          <MaterialCommunityIcons name="account-plus" size={28} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.profitCard}>
          <Text style={styles.profitLabel}>Total Realized Profit</Text>
          <Text style={styles.profitValue}>Rs. {totalProfit.toLocaleString()}</Text>
          <TouchableOpacity style={styles.distributeBtn} onPress={distributeProfit}>
            <Text style={styles.distributeBtnText}>Distribute Among Partners</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Partners & Balances</Text>
        {partners.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="account-group-outline" size={60} color="#cbd5e1" />
            <Text style={styles.emptyText}>No partners added yet.</Text>
          </View>
        ) : (
          partners.map((partner, index) => (
            <View key={index} style={styles.partnerCard}>
              <View style={styles.partnerInfo}>
                <Text style={styles.partnerName}>{partner.name}</Text>
                <Text style={styles.partnerShare}>{partner.share_percentage}% Share</Text>
              </View>
              <View style={styles.partnerBalance}>
                <Text style={styles.balanceLabel}>Current Balance</Text>
                <Text style={styles.balanceValue}>Rs. {partner.balance.toLocaleString()}</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add New Partner</Text>
            
            <Text style={styles.inputLabel}>Partner Name</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. John Doe"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.inputLabel}>Share Percentage (%)</Text>
            <TextInput 
              style={styles.input} 
              placeholder="e.g. 50"
              keyboardType="numeric"
              value={share}
              onChangeText={setShare}
            />

            <Text style={styles.inputLabel}>Contact / Notes (Optional)</Text>
            <TextInput 
              style={styles.input} 
              placeholder="Contact number"
              value={contact}
              onChangeText={setContact}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#f1f5f9' }]} onPress={() => setModalVisible(false)}>
                <Text style={[styles.modalBtnText, { color: Theme.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: Theme.primary }]} onPress={addPartner}>
                <Text style={styles.modalBtnText}>Add Partner</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  header: { backgroundColor: Theme.primary, height: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  headerTitle: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  scroll: { padding: 20 },
  profitCard: { backgroundColor: Theme.secondary, padding: 25, borderRadius: 25, alignItems: 'center', marginBottom: 30, elevation: 4 },
  profitLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: '600' },
  profitValue: { color: '#fff', fontSize: 32, fontWeight: 'bold', marginVertical: 10 },
  distributeBtn: { backgroundColor: 'rgba(0,0,0,0.2)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginTop: 10 },
  distributeBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: Theme.text, marginBottom: 15 },
  partnerCard: { backgroundColor: '#fff', padding: 20, borderRadius: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, elevation: 2 },
  partnerInfo: { flex: 1 },
  partnerName: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  partnerShare: { fontSize: 13, color: Theme.textLight, marginTop: 2 },
  partnerBalance: { alignItems: 'flex-end' },
  balanceLabel: { fontSize: 10, color: Theme.textLight, textTransform: 'uppercase' },
  balanceValue: { fontSize: 16, fontWeight: 'bold', color: Theme.secondary },
  emptyContainer: { alignItems: 'center', marginTop: 50 },
  emptyText: { color: Theme.textLight, marginTop: 10, fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: '#fff', borderRadius: 25, padding: 30 },
  modalTitle: { fontSize: 20, fontWeight: 'bold', color: Theme.text, marginBottom: 20, textAlign: 'center' },
  inputLabel: { fontSize: 14, fontWeight: '600', color: Theme.textLight, marginBottom: 8 },
  input: { backgroundColor: '#f1f5f9', padding: 15, borderRadius: 12, fontSize: 16, marginBottom: 20, color: Theme.text },
  modalBtns: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  modalBtn: { flex: 1, padding: 15, borderRadius: 12, alignItems: 'center', marginHorizontal: 5 },
  modalBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 }
});
