// src/navigation/RootNavigator.jsx
// One stack, one navbar. The Navbar is the header for every main screen;
// auth / checkout screens keep the default native header.

import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';
import LoginScreen from '@/screens/LoginScreen';
import RegisterScreen from '@/screens/RegisterScreen';
import HomeScreen from '@/screens/HomeScreen';
import ProfileScreen from '@/screens/ProfileScreen';
import CartScreen from '@/screens/CartScreen';
import ProductViewScreen from '@/screens/ProductViewScreen';
import ForgotPasswordScreen from '@/screens/ForgotPasswordScreen';
import CheckoutScreen from '@/screens/CheckoutScreen';
import OrderDetailScreen from '@/screens/OrderDetailScreen';
import CatalogScreen from '@/screens/CatalogScreen';
import ContactScreen from '@/screens/ContactScreen';
import AdminScreen from '@/screens/AdminScreen';

const Stack = createNativeStackNavigator();

const renderNavbar = props => <Navbar {...props} />;

export default function RootNavigator() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack.Navigator initialRouteName="Home">
      {/* Main screens: the Navbar is their header */}
      <Stack.Group
        screenOptions={{
          header: renderNavbar,
          animation: 'fade',
        }}
      >
        {/* Transparent so the floating capsule sits over the hero */}
        <Stack.Screen name="Home" component={HomeScreen} options={{ headerTransparent: true }} />
        <Stack.Screen name="Catalog" component={CatalogScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="ProductDetail" component={ProductViewScreen} />
        <Stack.Screen name="Contact" component={ContactScreen} />
      </Stack.Group>

      {/* Everything else keeps the normal native header */}
      <Stack.Group>
        <Stack.Screen name="Login" component={LoginScreen} options={{ presentation: 'modal', title: 'Login' }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Reset password' }} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Checkout' }} />
        <Stack.Screen name="OrderDetail" component={OrderDetailScreen} options={{ title: 'Order' }} />
        <Stack.Screen name="Admin" component={AdminScreen} options={{ headerShown: false }} />
      </Stack.Group>
    </Stack.Navigator>
  );
}
