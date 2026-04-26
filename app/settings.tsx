import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, Alert, ScrollView, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { documentDirectory, cacheDirectory, copyAsync, readAsStringAsync } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as XLSX from 'xlsx';
import { useRouter } from 'expo-router';
import db from './db';

const Theme = {
  primary: '#0f172a',
  secondary: '#10b981',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function Settings() {
  const router = useRouter();
  const [shopName, setShopName] = useState('');
  const [shopWhatsApp, setShopWhatsApp] = useState('');
  const [appPin, setAppPin] = useState('');

  useEffect(() => {
    const name = db.getAllSync("SELECT value FROM settings WHERE key = 'shop_name'")[0] as any;
    const whatsapp = db.getAllSync("SELECT value FROM settings WHERE key = 'shop_whatsapp'")[0] as any;
    const pin = db.getAllSync("SELECT value FROM settings WHERE key = 'app_pin'")[0] as any;
    setShopName(name?.value || 'Iftikhar Brothers');
    setShopWhatsApp(whatsapp?.value || '');
    setAppPin(pin?.value || '1234');
  }, []);

  const updateSetting = (key: string, value: string) => {
    db.runSync("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, value]);
  };

  const importData = async (type: 'customers' | 'products' | 'suppliers') => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      const ext = file.name.toLowerCase();
      const isExcel = ext.endsWith('.xls') || ext.endsWith('.xlsx');
      const isText = ext.endsWith('.csv') || ext.endsWith('.txt');

      if (!isExcel && !isText) {
        Alert.alert("Invalid File", "Please select a valid Excel (.xls, .xlsx), CSV or Text (.txt) file.");
        return;
      }

      const base64 = await readAsStringAsync(file.uri, { encoding: 'base64' });
      // XLSX.read handles base64 automatically and detects CSV/TXT formats
      const workbook = XLSX.read(base64, { type: 'base64' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet) as any[];

      let imported = 0;
      db.withTransactionSync(() => {
        data.forEach((row: any) => {
          if (type === 'customers') {
            const company = String(row.CompanyName || row.name || row.Company || '').trim();
            const ucompany = String(row.UCompName || row.UrduName || '').trim();
            const contactPerson = String(row.ContactName || row.Person || '').trim();
            const address = String(row.Address || '').trim();
            const city = String(row.City || row.Area || '').trim();
            const phone = String(row.Phone || row.Contact || '').trim();

            const isKeryana = company.toLowerCase().includes('keryana') || company.toLowerCase().includes('k/s') || ucompany.includes('کریانہ');
            const isBakery = company.toLowerCase().includes('bakery') || company.toLowerCase().includes('b/s') || ucompany.includes('بیکری');

            if (isKeryana || isBakery || !isExcel) { // Allow all if text file or forced
                let fullName = company || row['Full Name'] || row['Name'];
                if (!fullName) return;

                if (ucompany && ucompany !== 'undefined' && ucompany !== 'None') {
                  fullName = `${fullName} (${ucompany})`;
                }

                const existing = db.getAllSync("SELECT id FROM customers WHERE name = ?", [fullName]);
                if (existing.length === 0) {
                  db.runSync(
                    "INSERT INTO customers (name, person_name, contact, address, area, balance) VALUES (?, ?, ?, ?, ?, ?)",
                    [
                      fullName, 
                      contactPerson !== 'undefined' ? contactPerson : '', 
                      phone !== 'undefined' ? phone : (row.Contact || ''), 
                      address !== 'undefined' ? address : '', 
                      city !== 'undefined' ? city : 'General',
                      0.0
                    ]
                  );
                  imported++;
                }
            }
          } else if (type === 'products') {
            const name = String(row['Item Name'] || row['Product Name (English)'] || row.ProductName || row.name || '').trim();
            const category = String(row.Category || row['Category ID'] || 'General').trim();
            const price = parseFloat(row['Unit Price'] || row['Sale Price 1'] || row.Price || row.base_price || row.rate || '0');

            if (name && name !== 'undefined') {
              const existing = db.getAllSync("SELECT id FROM products WHERE name = ?", [name]);
              if (existing.length === 0) {
                db.runSync(
                  "INSERT INTO products (name, category, base_price, current_stock) VALUES (?, ?, ?, ?)",
                  [name, category, price, 0]
                );
                imported++;
              }
            }
          } else if (type === 'suppliers') {
            const name = String(row.Supplier || row.SupplierName || row.name || row['Name of Member'] || '').trim();
            const contact = String(row.Contact || row.phone || row.Phone || '').trim();
            const address = String(row.Address || row.address || '').trim();

            if (name && name !== 'undefined' && name !== 'None') {
              const existing = db.getAllSync("SELECT id FROM suppliers WHERE name = ?", [name]);
              if (existing.length === 0) {
                db.runSync(
                  "INSERT INTO suppliers (name, contact, address, balance) VALUES (?, ?, ?, ?)",
                  [name, contact !== 'undefined' ? contact : '', address !== 'undefined' ? address : '', 0.0]
                );
                imported++;
              }
            }
          }
        });
      });

      Alert.alert("Import Successful", `Found ${data.length} records. Imported ${imported} new items.`);
    } catch (error) {
      console.error(error);
      Alert.alert("Import Failed", "Could not read the file. Ensure it is a valid Excel, CSV or Tab-Delimited TXT file.");
    }
  };

  const exportDB = async () => {
    Alert.alert(
      "Cloud Sync",
      "Google Drive integration requires OAuth Client ID. Would you like to save a local copy of the database to your documents folder instead?",
      [
        { text: "Later", style: "cancel" },
        { text: "Backup Locally", onPress: async () => {
          try {
            const dbUri = `${documentDirectory}SQLite/iftikhar_brothers.db`;
            const backupUri = `${cacheDirectory}iftikhar_brothers_backup.db`;
            await copyAsync({ from: dbUri, to: backupUri });
            Alert.alert("Success", "Local backup created in cache.");
          } catch (_e) {
            Alert.alert("Error", "Local backup failed");
          }
        }}
      ]
    );
  };

  const resetDB = () => {
    Alert.alert(
      "Warning",
      "This will delete ALL customers, orders, and products. This cannot be undone!",
      [
        { text: "Cancel", style: "cancel" },
        { text: "RESET ALL", style: "destructive", onPress: () => {
          db.runSync('DELETE FROM customers');
          db.runSync('DELETE FROM orders');
          db.runSync('DELETE FROM recoveries');
          db.runSync('DELETE FROM order_items');
          Alert.alert("Reset", "All data has been cleared.");
        }}
      ]
    );
  };

  const SettingRow = ({ title, sub, icon, color, onPress }: any) => (
    <TouchableOpacity style={styles.row} onPress={onPress}>
      <View style={[styles.iconBox, { backgroundColor: color + '15' }]}>
        <MaterialCommunityIcons name={icon} size={24} color={color} />
      </View>
      <View style={{ flex: 1, marginLeft: 15 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSub}>{sub}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color="#cbd5e1" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Shop Details</Text>
          <View style={styles.inputCard}>
            <Text style={styles.label}>Shop Name</Text>
            <TextInput 
              style={styles.input} 
              value={shopName} 
              onChangeText={(t) => { setShopName(t); updateSetting('shop_name', t); }}
              placeholder="Shop Name"
            />
            <Text style={[styles.label, { marginTop: 15 }]}>Shop WhatsApp (Receipt Target)</Text>
            <TextInput 
              style={styles.input} 
              value={shopWhatsApp} 
              onChangeText={(t) => { setShopWhatsApp(t); updateSetting('shop_whatsapp', t); }}
              placeholder="03001234567"
              keyboardType="phone-pad"
            />
            <Text style={[styles.label, { marginTop: 15 }]}>Security PIN (4 Digits)</Text>
            <TextInput 
              style={styles.input} 
              value={appPin} 
              onChangeText={(t) => { 
                if (t.length <= 4) {
                  setAppPin(t); 
                  if (t.length === 4) {
                    updateSetting('app_pin', t);
                    Alert.alert("PIN Updated", "New security PIN has been saved.");
                  }
                }
              }}
              placeholder="1234"
              keyboardType="numeric"
              maxLength={4}
              secureTextEntry
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Import & Sync</Text>
          <SettingRow 
            title="Import Customers" 
            sub="Pick Excel, CSV or TXT file" 
            icon="account-group-outline" 
            color="#10b981" 
            onPress={() => importData('customers')}
          />
          <SettingRow 
            title="Import Products" 
            sub="Pick Excel, CSV or TXT file" 
            icon="package-variant-closed" 
            color="#f59e0b" 
            onPress={() => importData('products')}
          />
          <SettingRow 
            title="Import Suppliers" 
            sub="Pick Excel, CSV or TXT file" 
            icon="truck-delivery-outline" 
            color="#3b82f6" 
            onPress={() => importData('suppliers')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Cloud & Sync</Text>
          <SettingRow 
            title="Google Drive Backup" 
            sub="Save your Khata to the cloud" 
            icon="google-drive" 
            color="#4285F4" 
            onPress={exportDB}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support & Debugging</Text>
          <SettingRow 
            title="Crash & Error Logs" 
            sub="View application error reports" 
            icon="bug-outline" 
            color="#ef4444" 
            onPress={() => router.push('/error-logs')}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: '#ef4444' }]}>Danger Zone</Text>
          <SettingRow 
            title="Clear All Data" 
            sub="Wipe entire database (Careful!)" 
            icon="database-remove" 
            color="#ef4444" 
            onPress={resetDB}
          />
        </View>

        <Text style={styles.version}>Version 1.2.8 (Full Import Support)</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  section: { marginVertical: 10, paddingHorizontal: 20 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: Theme.textLight, marginBottom: 10, textTransform: 'uppercase', marginLeft: 5 },
  inputCard: { backgroundColor: '#fff', padding: 20, borderRadius: 20, elevation: 1 },
  label: { fontSize: 12, fontWeight: 'bold', color: Theme.textLight, marginBottom: 5 },
  input: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 10, fontSize: 16, color: Theme.text },
  row: { backgroundColor: '#fff', padding: 18, borderRadius: 20, flexDirection: 'row', alignItems: 'center', marginBottom: 10, elevation: 1 },
  iconBox: { width: 50, height: 50, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  rowTitle: { fontSize: 16, fontWeight: 'bold', color: Theme.text },
  rowSub: { fontSize: 12, color: Theme.textLight, marginTop: 2 },
  version: { textAlign: 'center', color: '#94a3b8', fontSize: 12, marginVertical: 30 }
});
