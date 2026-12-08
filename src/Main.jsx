// src/Main.jsx
// React Native version of Frontend/src/main.jsx
import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';

import { AlertProvider } from '@/context/AlertContext';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import RootNavigator from '@/navigation/RootNavigator';
import { NavbarProvider } from './context/NavbarContext';

export default function Main() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <AlertProvider>
        <AuthProvider>
          <CartProvider>
            <NavigationContainer>
              <NavbarProvider>
                <RootNavigator />
              </NavbarProvider>
            </NavigationContainer>
          </CartProvider>
        </AuthProvider>
      </AlertProvider>
    </SafeAreaProvider>
  );
}
