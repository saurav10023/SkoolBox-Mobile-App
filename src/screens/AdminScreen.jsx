// src/screens/AdminScreen.jsx  (port of web AdminDashboard.jsx)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import API from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { TABS } from '@/Admin/constants';
import Overview from '@/Admin/Overview';
import Orders from '@/Admin/Orders';
import CreateOrder from '@/Admin/CreateOrder';
import Products from '@/Admin/Products';
import UsersTab from '@/Admin/UsersTab';
import Toast from '@/Admin/Toast';

export default function AdminScreen() {
  const { user, loading: authLoading } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState({});
  const [statsLoading, setStatsLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const fetchStats = useCallback(async () => {
    try {
      const [usersRes, ordersRes, productsRes, revenueRes, pendingRes] =
        await Promise.all([
          API.get('/api/v1/admin/get-total-users-count'),
          API.get('/api/v1/admin/get-all-orders-count'),
          API.get('/api/v1/admin/get-all-products-count'),
          API.get('/api/v1/admin/get-total-revenue'),
          API.get('/api/v1/admin/get-pending-orders-count'),
        ]);
      setStats({
        totalUsers: usersRes.data.data,
        totalOrders: ordersRes.data.data,
        totalProducts: productsRes.data.data,
        totalRevenue: revenueRes.data.data,
        pendingOrders: pendingRes.data.data,
        cancelledOrders: '—',
      });
    } catch (error) {
      console.warn('Failed to fetch admin stats', error);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigation.replace('Login');
      return;
    }
    if (user.role !== 'admin') {
      navigation.replace('Home');
    }
  }, [user, authLoading, navigation]);

  useFocusEffect(
    useCallback(() => {
      if (authLoading || !user || user.role !== 'admin') return;
      fetchStats();
      const interval = setInterval(fetchStats, 30000);
      return () => clearInterval(interval);
    }, [authLoading, user, fetchStats]),
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const pendingCount = Number(stats.pendingOrders) || 0;

  if (!user || user.role !== 'admin') {
    return null;
  }

  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
      <View style={[styles.blob, styles.blob2]} pointerEvents="none" />

      {/* Top bar */}
      <View style={styles.topbar}>
        <View style={styles.flex1}>
          <Text style={styles.title}>Admin Dashboard</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            Welcome back, {user.username}
          </Text>
        </View>
        {statsLoading && <View style={styles.pulseDot} />}
        <Pressable
          onPress={() => navigation.navigate('Home')}
          style={({ pressed }) => [styles.storeBtn, pressed && styles.pressed]}
        >
          <Text style={styles.storeBtnText}>← Store</Text>
        </Pressable>
      </View>

      {/* Tab strip */}
      <View style={styles.tabstrip}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabtrack}
        >
          {TABS.map(({ id, label, Icon }) => {
            const showBadge = id === 'orders' && pendingCount > 0;
            const isActive = activeTab === id;
            return (
              <Pressable
                key={id}
                onPress={() => setActiveTab(id)}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              >
                <Icon size={15} color={isActive ? '#1D4ED8' : '#6B7280'} />
                <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                  {label}
                </Text>
                {showBadge && (
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: isActive ? '#2563EB' : '#EF4444' },
                    ]}
                  >
                    <Text style={styles.badgeText}>
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Content */}
      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 32 + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {activeTab === 'overview' && <Overview stats={stats} />}
          {activeTab === 'orders' && <Orders showToast={showToast} />}
          {activeTab === 'create-order' && <CreateOrder showToast={showToast} />}
          {activeTab === 'products' && <Products showToast={showToast} />}
          {activeTab === 'users' && <UsersTab showToast={showToast} />}
        </ScrollView>
      </KeyboardAvoidingView>

      {toast && (
        <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#F3F6FC' },
  blob: { position: 'absolute', borderRadius: 999 },
  blob1: {
    width: 280,
    height: 280,
    top: -90,
    right: -80,
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  blob2: {
    width: 240,
    height: 240,
    bottom: -70,
    left: -70,
    backgroundColor: 'rgba(37,99,235,0.09)',
  },

  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderBottomWidth: 1,
    borderBottomColor: '#E5EDFB',
  },
  title: { fontSize: 18, fontWeight: '900', color: '#111827' },
  subtitle: { fontSize: 12, color: '#9CA3AF' },
  pulseDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#60A5FA' },
  storeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  storeBtnText: { fontSize: 12, fontWeight: '700', color: '#4B5563' },

  tabstrip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderBottomWidth: 1,
    borderBottomColor: '#E5EDFB',
  },
  tabtrack: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
  },
  tabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  tabTextActive: { color: '#1D4ED8', fontWeight: '700' },
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },

  content: { padding: 16 },
  pressed: { opacity: 0.85 },
});
