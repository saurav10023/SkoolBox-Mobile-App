// src/context/AdminContext.jsx
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import API from '@/api/axios';
import { useAuth } from './AuthContext';

export const AdminContext = createContext(null);

const POLL_INTERVAL_MS = 30000;

const sanitizeCount = value => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};

export const AdminProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const userId = user?._id;
  const isAdmin = user?.role === 'admin';

  const [tabBadges, setTabBadges] = useState({});
  const requestIdRef = useRef(0);

  const syncTabBadge = useCallback((tabId, count) => {
    if (!tabId) return;
    const next = sanitizeCount(count);
    setTabBadges(prev => {
      if ((prev[tabId] || 0) === next) return prev;
      return { ...prev, [tabId]: next };
    });
  }, []);

  const refreshAdminBadges = useCallback(async () => {
    if (!userId || !isAdmin) return 0;

    const requestId = ++requestIdRef.current;
    try {
      const res = await API.get('/api/v1/admin/get-pending-orders-count', {
        _skipAuthRedirect: true,
      });
      if (requestId !== requestIdRef.current) return 0;
      const pending = sanitizeCount(res.data?.data);
      syncTabBadge('orders', pending);
      return pending;
    } catch {
      return 0;
    }
  }, [userId, isAdmin, syncTabBadge]);

  useEffect(() => {
    if (authLoading) return undefined;

    if (!userId || !isAdmin) {
      requestIdRef.current += 1;
      setTabBadges({});
      return undefined;
    }

    refreshAdminBadges();

    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        refreshAdminBadges();
      }
    }, POLL_INTERVAL_MS);

    const appStateSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        refreshAdminBadges();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [authLoading, userId, isAdmin, refreshAdminBadges]);

  const totalBadgeCount = useMemo(
    () => Object.values(tabBadges).reduce((sum, n) => sum + sanitizeCount(n), 0),
    [tabBadges],
  );

  const value = useMemo(
    () => ({
      tabBadges,
      totalBadgeCount,
      pendingOrdersCount: tabBadges.orders || 0,
      syncTabBadge,
      refreshAdminBadges,
    }),
    [tabBadges, totalBadgeCount, syncTabBadge, refreshAdminBadges],
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export const useAdmin = () => {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within an AdminProvider');
  return ctx;
};
