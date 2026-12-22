// src/context/AuthContext.jsx
// React Native version of Frontend/src/context/AuthContext.jsx

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { isAxiosError } from 'axios';
import storage from '@/utils/storage';
import API, { setSessionExpiredHandler } from '@/api/axios';
import {
  clearFcmTokenState,
  getStoredOrCurrentFcmToken,
  listenFcmTokenRefresh,
  syncFcmToken,
} from '@/utils/notifications';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);

  // Updates state AND keeps the cached copy in storage in sync.
  const setUser = useCallback(next => {
    setUserState(next);
    if (next) {
      storage.setItem('user', JSON.stringify(next)).catch(() => {});
    } else {
      storage.removeItem('user').catch(() => {});
    }
  }, []);

  const clearUser = useCallback(async () => {
    await clearFcmTokenState();
    await storage.clearAuth();
    setUserState(null);
  }, []);

  // axios.js calls this when the session is really dead (storage already cleared)
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearFcmTokenState();
      setUserState(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  // Verify the user with the backend.
  // Only a real 401 (after a failed refresh) logs out. Offline / server errors
  // keep the cached user so the app still opens without internet.
  const refreshUser = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/users/current-user', {
        _skipAuthRedirect: true,
      });
      setUserState(res.data.data);
      await storage.setItem('user', JSON.stringify(res.data.data));
    } catch (err) {
      if (isAxiosError(err) && err.response?.status === 401) {
        await clearUser();
      } else {
        console.warn('[auth] Could not refresh user, keeping cached session');
      }
    } finally {
      setLoading(false);
    }
  }, [clearUser]);

  // Restore session on app launch
  useEffect(() => {
    let cancelled = false;

    const restore = async () => {
      const [storedUser, accessToken, refreshToken] = await Promise.all([
        storage.getItem('user'),
        storage.getItem('accessToken'),
        storage.getItem('refreshToken'),
      ]);
      if (cancelled) return;

      // Nothing to restore: show login right away, no network call
      if (!accessToken && !refreshToken) {
        await storage.removeItem('user');
        setUserState(null);
        setLoading(false);
        return;
      }

      // Show the cached user immediately and verify in the background without blocking startup
      if (storedUser && storedUser !== 'undefined') {
        try {
          setUserState(JSON.parse(storedUser));
        } catch (err) {
          console.warn('[auth] Corrupted user in storage:', err);
          await storage.removeItem('user');
        }
      }

      setLoading(false);
      refreshUser();
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const login = useCallback(async data => {
    if (!data?.user || !data?.accessToken || !data?.refreshToken) {
      throw new Error('Invalid login response from server');
    }
    await Promise.all([
      storage.setItem('accessToken', data.accessToken),
      storage.setItem('refreshToken', data.refreshToken),
      storage.setItem('user', JSON.stringify(data.user)),
    ]);
    setUserState(data.user);
  }, []);

  // Register device FCM token whenever a session is active
  const userId = user?._id;
  useEffect(() => {
    if (loading || !userId) {
      return undefined;
    }
    syncFcmToken(userId);
    const unsubscribeRefresh = listenFcmTokenRefresh(userId);
    return () => unsubscribeRefresh?.();
  }, [loading, userId]);

  // Logout: tell the backend to revoke the refresh token, then clear locally
  const logout = useCallback(async () => {
    try {
      const [refreshToken, fcmToken] = await Promise.all([
        storage.getItem('refreshToken'),
        getStoredOrCurrentFcmToken(),
      ]);
      await API.post(
        '/api/v1/users/logout',
        { refreshToken, fcmToken },
        { _skipAuthRedirect: true },
      );
    } catch (error) {
      console.warn('[auth] Logout request failed (clearing locally anyway)', error);
    } finally {
      await clearUser();
    }
  }, [clearUser]);

  const value = useMemo(
    () => ({ user, loading, login, logout, setUser, refreshUser }),
    [user, loading, login, logout, setUser, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
