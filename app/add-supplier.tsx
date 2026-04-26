import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, SafeAreaView, Alert, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Contacts from 'expo-contacts';
import db from './db';

const Theme = {
  primary: '#0f172a',
  secondary: '#3b82f6',
  background: '#f8fafc',
  text: '#1e293b',
  textLight: '#64748b',
};

export default function AddSupplier() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [address, setAddress] = useState('');
  const [balance, setBalance] = useState('');

  const pickContact = async () => {
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status === 'granted') {
        const { contact: picked } = await Contacts.presentContactPickerAsync();
        if (picked) {
          if (picked.phoneNumbers && picked.phoneNumbers.length > 0) {
            const rawNumber = picked.phoneNumbers[0].number || picked.phoneNumbers[0].digits || '';
            setContact(rawNumber.replace(/[^\d+]/g, ''));
          }
          if (!name && picked.name) {
            setName(picked.name);
          }
        }
      } else {
        Alert.alert("Permission Denied", "We need contact permissions to pick a phone number.");
      }
    } catch (_e) {
      Alert.alert("Error", "Could not open contact picker");
    }
  };

  const saveSupplier = () => {
    if (!name) {
      Alert.alert("Required", "Please enter at least the supplier name.");
      return;
    }

    try {
      db.runSync(
        "INSERT INTO suppliers (name, contact, address, balance) VALUES (?, ?, ?, ?)",
        [name, contact, address, parseFloat(balance || '0')]
      );
      Alert.alert("Success", "Supplier added successfully!", [
        { text: "OK", onPress: () => router.back() }
      ]);
    } catch (e) {
      Alert.alert("Error", "Could not save supplier.");
      console.error(e);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Supplier / Company Name *</Text>
          <View style={styles.inputWrapper}>
            <MaterialCommunityIcons name="truck-delivery" size={20} color={Theme.textLight} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="e.g. Nestle Pakistan"
              value={name}
              onChangeText={setName}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Contact Number</Text>
          <View style={styles.inputWrapper}>
            <MaterialCommunityIcons name="phone" size={20} color={Theme.textLight} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="0300-0000000"
              value={contact}
              onChangeText={setContact}
              keyboardType="phone-pad"
            />
            <TouchableOpacity onPress={pickContact} style={styles.rightIcon}>
              <MaterialCommunityIcons name="contacts-outline" size={24} color={Theme.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Address</Text>
          <View style={styles.inputWrapper}>
            <MaterialCommunityIcons name="map-marker" size={20} color={Theme.textLight} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="City, Area or Street"
              value={address}
              onChangeText={setAddress}
            />
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Opening Balance (Optional)</Text>
          <View style={styles.inputWrapper}>
            <MaterialCommunityIcons name="cash" size={20} color={Theme.textLight} style={styles.icon} />
            <TextInput
              style={styles.input}
              placeholder="0.00"
              value={balance}
              onChangeText={setBalance}
              keyboardType="numeric"
            />
          </View>
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={saveSupplier}>
          <Text style={styles.saveBtnText}>Save Supplier</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Theme.background },
  inputGroup: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: 'bold', color: Theme.text, marginBottom: 8, marginLeft: 5 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 12, fontSize: 16, color: Theme.text },
  rightIcon: { padding: 10 },
  saveBtn: {
    backgroundColor: Theme.secondary,
    padding: 18,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 10,
    elevation: 2
  },
  saveBtnText: { color: '#fff', fontSize: 18, fontWeight: 'bold' }
});
