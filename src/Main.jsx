// src/Main.jsx
// React Native version of Frontend/src/main.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from '@/api/queryClient';
import PushBanner from '@/components/PushBanner';
import { AdminProvider, useAdmin } from '@/context/AdminContext';
import { AlertProvider } from '@/context/AlertContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import RootNavigator from '@/navigation/RootNavigator';
import {
  extractNotificationContent,
  navigateFromNotification,
  subscribeNotificationEvents,
} from '@/utils/notifications';
import { NavbarProvider } from './context/NavbarContext';

const navigationRef = createNavigationContainerRef();

function AppShell() {
  const { user, loading: authLoading } = useAuth();
  const { refreshAdminBadges } = useAdmin();
  const [navReady, setNavReady] = useState(false);
  const [foregroundPush, setForegroundPush] = useState(null);
  const pendingMessageRef = useRef(null);
  const userRef = useRef(user);
  const authLoadingRef = useRef(authLoading);

  userRef.current = user;
  authLoadingRef.current = authLoading;

  const tryNavigate = useCallback(remoteMessage => {
    if (!remoteMessage) {
      return;
    }
    if (authLoadingRef.current || !navigationRef.isReady() || !userRef.current) {
      pendingMessageRef.current = remoteMessage;
      return;
    }
    pendingMessageRef.current = null;
    navigateFromNotification(navigationRef, remoteMessage, userRef.current);
  }, []);

  useEffect(() => {
    return subscribeNotificationEvents({
      onForeground: remoteMessage => {
        const content = extractNotificationContent(remoteMessage);
        setForegroundPush({ ...content, raw: remoteMessage });

        const type = content.data?.type || '';
        if (type === 'out_of_stock' || type === 'low_stock' || type === 'new_order') {
          queryClient.invalidateQueries({ queryKey: ['products'] });
        }
        if (userRef.current?.role === 'admin') {
          refreshAdminBadges();
        }
      },
      onOpen: remoteMessage => {
        tryNavigate(remoteMessage);
      },
    });
  }, [tryNavigate, refreshAdminBadges]);

  useEffect(() => {
    if (!navReady || authLoading || !user || !pendingMessageRef.current) {
      return;
    }
    const pending = pendingMessageRef.current;
    pendingMessageRef.current = null;
    navigateFromNotification(navigationRef, pending, user);
  }, [navReady, authLoading, user]);

  return (
    <>
      <NavigationContainer
        ref={navigationRef}
        onReady={() => setNavReady(true)}
      >
        <NavbarProvider>
          <RootNavigator />
        </NavbarProvider>
      </NavigationContainer>
      <PushBanner
        notification={foregroundPush}
        onDismiss={() => setForegroundPush(null)}
        onPress={() => {
          const raw = foregroundPush?.raw;
          setForegroundPush(null);
          if (raw) {
            tryNavigate(raw);
          }
        }}
      />
    </>
  );
}

export default function Main() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <QueryClientProvider client={queryClient}>
        <AlertProvider>
          <AuthProvider>
            <AdminProvider>
              <CartProvider>
                <AppShell />
              </CartProvider>
            </AdminProvider>
          </AuthProvider>
        </AlertProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
