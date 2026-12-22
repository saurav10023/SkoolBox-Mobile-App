import { PermissionsAndroid, Platform } from 'react-native';
import { getApp, getApps } from '@react-native-firebase/app';
import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  isDeviceRegisteredForRemoteMessages,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  registerDeviceForRemoteMessages,
  requestPermission,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import API from '@/api/axios';
import storage from '@/utils/storage';

const FCM_TOKEN_STORAGE_KEY = 'fcmToken';
let lastSyncedSessionPair = null;

function getMessagingSafe() {
  try {
    if (!getApps().length) {
      return null;
    }
    return getMessaging(getApp());
  } catch {
    return null;
  }
}

export function registerBackgroundNotificationHandler() {
  const messaging = getMessagingSafe();
  if (!messaging) {
    return false;
  }
  try {
    setBackgroundMessageHandler(messaging, async () => {});
    return true;
  } catch {
    return false;
  }
}

async function ensureNotificationPermission(messaging) {
  try {
    if (Platform.OS === 'android') {
      if (Platform.Version >= 33) {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        );
        return result === PermissionsAndroid.RESULTS.GRANTED;
      }
      return true;
    }

    if (Platform.OS === 'ios') {
      const authStatus = await requestPermission(messaging);
      const granted =
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL;
      if (granted && !isDeviceRegisteredForRemoteMessages(messaging)) {
        await registerDeviceForRemoteMessages(messaging);
      }
      return granted;
    }

    return true;
  } catch {
    return false;
  }
}

async function sendTokenToBackend(userId, token) {
  if (!userId || !token) {
    return false;
  }
  const pairKey = `${userId}:${token}`;
  if (lastSyncedSessionPair === pairKey) {
    return true;
  }
  try {
    await API.post(
      '/api/v1/users/fcm-token',
      { token },
      { _skipAuthRedirect: true },
    );
    lastSyncedSessionPair = pairKey;
    await storage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    return true;
  } catch {
    return false;
  }
}

export async function syncFcmToken(userId) {
  if (!userId) {
    return null;
  }
  const messaging = getMessagingSafe();
  if (!messaging) {
    return null;
  }

  try {
    const granted = await ensureNotificationPermission(messaging);
    if (!granted) {
      return null;
    }

    const token = await getToken(messaging);
    if (!token) {
      return null;
    }

    await sendTokenToBackend(userId, token);
    return token;
  } catch {
    return null;
  }
}

export function listenFcmTokenRefresh(userId) {
  if (!userId) {
    return () => {};
  }
  const messaging = getMessagingSafe();
  if (!messaging) {
    return () => {};
  }

  try {
    return onTokenRefresh(messaging, token => {
      if (token) {
        lastSyncedSessionPair = null;
        sendTokenToBackend(userId, token);
      }
    });
  } catch {
    return () => {};
  }
}

export async function getStoredOrCurrentFcmToken() {
  const cached = await storage.getItem(FCM_TOKEN_STORAGE_KEY).catch(() => null);
  if (cached) {
    return cached;
  }

  const messaging = getMessagingSafe();
  if (!messaging) {
    return null;
  }
  try {
    return (await getToken(messaging)) || null;
  } catch {
    return null;
  }
}

export async function clearFcmTokenState() {
  lastSyncedSessionPair = null;
  await storage.removeItem(FCM_TOKEN_STORAGE_KEY).catch(() => {});
}

export function extractNotificationContent(remoteMessage) {
  const title =
    remoteMessage?.notification?.title ||
    remoteMessage?.data?.title ||
    'Skool Box';
  const body =
    remoteMessage?.notification?.body ||
    remoteMessage?.data?.body ||
    '';
  const data = remoteMessage?.data || {};
  return { title, body, data };
}

export function navigateFromNotification(navigationRef, remoteMessage, currentUser) {
  try {
    if (!navigationRef?.isReady?.()) {
      return false;
    }

    const data = remoteMessage?.data || {};
    if (data.screen === 'OrderDetail' && data.orderId) {
      if (!currentUser) {
        return false;
      }
      navigationRef.navigate('OrderDetail', { id: String(data.orderId) });
      return true;
    }

    if (data.screen === 'Admin') {
      if (currentUser?.role !== 'admin') {
        return false;
      }
      navigationRef.navigate(
        'Admin',
        data.tab ? { initialTab: String(data.tab) } : undefined,
      );
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function subscribeNotificationEvents({ onForeground, onOpen }) {
  const messaging = getMessagingSafe();
  if (!messaging) {
    return () => {};
  }

  let cancelled = false;
  const unsubscribers = [];

  try {
    if (typeof onForeground === 'function') {
      unsubscribers.push(
        onMessage(messaging, remoteMessage => {
          onForeground(remoteMessage);
        }),
      );
    }

    if (typeof onOpen === 'function') {
      unsubscribers.push(
        onNotificationOpenedApp(messaging, remoteMessage => {
          if (remoteMessage) {
            onOpen(remoteMessage);
          }
        }),
      );

      getInitialNotification(messaging)
        .then(initialMessage => {
          if (!cancelled && initialMessage) {
            onOpen(initialMessage);
          }
        })
        .catch(() => {});
    }
  } catch {
    // Firebase not ready
  }

  return () => {
    cancelled = true;
    unsubscribers.forEach(unsub => {
      try {
        unsub?.();
      } catch {
        // ignore
      }
    });
  };
}
