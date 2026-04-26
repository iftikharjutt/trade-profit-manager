import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { logError } from './error-logger';
import { ErrorBoundary } from '../components/ErrorBoundary';

// Global error handler for the app
const setupErrorHandler = () => {
  const originalHandler = ErrorUtils.getGlobalHandler();
  
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    logError(error, `GlobalCrash (Fatal: ${isFatal})`);
    if (originalHandler) {
      originalHandler(error, isFatal);
    }
  });
};

export default function RootLayout() {
  useEffect(() => {
    try {
      setupErrorHandler();
    } catch (e) {
      logError(e as Error, "RootLayout:SetupErrorHandler");
    }
  }, []);

  return (
    <ErrorBoundary>
      <Stack
        initialRouteName="index"
        screenOptions={{
          headerStyle: { backgroundColor: '#0f172a' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add-customer" options={{ title: 'Add New Customer' }} />
        <Stack.Screen name="add-product" options={{ title: 'Add New Product' }} />
        <Stack.Screen name="customer-selection" options={{ title: 'Select Customer' }} />
        <Stack.Screen name="order-entry" options={{ title: 'New Order' }} />
        <Stack.Screen name="checkout" options={{ title: 'Checkout & Receipt' }} />
        <Stack.Screen name="recovery" options={{ title: 'Cash Recovery' }} />
        <Stack.Screen name="customer-ledger" options={{ title: 'Customer Ledger' }} />
        <Stack.Screen name="reports" options={{ title: 'Business Reports' }} />
        <Stack.Screen name="inventory" options={{ title: 'Stock Management' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="suppliers" options={{ title: 'Suppliers' }} />
        <Stack.Screen name="add-supplier" options={{ title: 'Add New Supplier' }} />
        <Stack.Screen name="error-logs" options={{ title: 'Crash Reports', headerShown: false }} />
      </Stack>
    </ErrorBoundary>
  );
}
