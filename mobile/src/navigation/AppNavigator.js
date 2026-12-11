import React, { useContext } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import MainScreen from '../screens/MainScreen';
import InvoiceDetailsScreen from '../screens/InvoiceDetailsScreen';
import InvoiceHistoryScreen from '../screens/InvoiceHistoryScreen';
import AnalyticsScreen from '../screens/AnalyticsScreen';
import InventoryScreen from '../screens/InventoryScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { isAuthenticated, loading } = useContext(AuthContext);
  const { colors, fs } = useContext(ThemeContext);

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const themedHeaderOptions = {
    headerShown: true,
    headerTintColor: colors.headerText,
    headerStyle: { backgroundColor: colors.header },
    headerTitleStyle: { color: colors.headerText, fontSize: fs(18) },
  };

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {isAuthenticated ? (
        <>
          <Stack.Screen name="Main" component={MainScreen} />
          <Stack.Screen
            name="Analytics"
            component={AnalyticsScreen}
            options={{
              ...themedHeaderOptions,
              title: 'Reports & Analytics',
            }}
          />
          <Stack.Screen
            name="PurchaseInventory"
            component={InventoryScreen}
            options={{
              ...themedHeaderOptions,
              title: 'Purchase Inventory',
            }}
          />
          <Stack.Screen
            name="InvoiceDetails"
            component={InvoiceDetailsScreen}
            options={{
              ...themedHeaderOptions,
              title: 'Invoice Details',
            }}
          />
          <Stack.Screen
            name="InvoiceHistory"
            component={InvoiceHistoryScreen}
            options={{
              ...themedHeaderOptions,
              title: 'Invoice History',
            }}
          />
          <Stack.Screen
            name="PrivacyPolicy"
            component={PrivacyPolicyScreen}
            options={{
              ...themedHeaderOptions,
              title: 'Privacy Policy',
            }}
          />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
