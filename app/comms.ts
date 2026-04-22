import * as Linking from 'expo-linking';
import * as SMS from 'expo-sms';
import { Alert } from 'react-native';
import { logError } from './error-logger';

export const formatPhone = (phone: string) => {
  if (!phone) return '';
  // Assuming Pakistan numbers starting with 03xx
  if (phone.startsWith('0')) {
    return '92' + phone.slice(1);
  }
  return phone;
};

export const sendWhatsApp = async (phone: string, message: string) => {
  try {
    const formattedPhone = formatPhone(phone);
    const url = `whatsapp://send?text=${encodeURIComponent(message)}${formattedPhone ? '&phone=' + formattedPhone : ''}`;
    
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
      return true;
    } else {
      Alert.alert("WhatsApp Not Found", "Please install WhatsApp to send digital receipts.");
      return false;
    }
  } catch (error) {
    logError(error as Error, "Comms:sendWhatsApp");
    Alert.alert("Error", "Failed to open WhatsApp.");
    return false;
  }
};

export const sendSMS = async (phone: string, message: string) => {
  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (isAvailable) {
      const { result } = await SMS.sendSMSAsync([phone], message);
      return result === 'sent';
    } else {
      Alert.alert("SMS Not Available", "Standard text messaging is not supported on this device.");
      return false;
    }
  } catch (error) {
    logError(error as Error, "Comms:sendSMS");
    Alert.alert("Error", "Failed to send SMS.");
    return false;
  }
};
