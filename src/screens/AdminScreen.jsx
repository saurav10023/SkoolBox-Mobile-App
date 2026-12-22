// src/screens/AdminScreen.jsx  (port of web AdminDashboard.jsx)
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Clock,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react-native';
import API from '@/api/axios';
import { useAdmin } from '@/context/AdminContext';
import { useAuth } from '@/context/AuthContext';
import { TABS } from '@/Admin/constants';
import Overview from '@/Admin/Overview';
import Orders from '@/Admin/Orders';
import CreateOrder from '@/Admin/CreateOrder';
import Products from '@/Admin/Products';
import UsersTab from '@/Admin/UsersTab';
import Toast from '@/Admin/Toast';

// Values from the Skool Box Mobile UI Style Guide
const COLORS = {
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  text: '#111827',
  muted: '#6B7280',
  faint: '#9CA3AF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  fill: '#F1F5F9',
  border: '#EEF2F7',
  dangerSoft: '#FEF2F2',
  error: '#DC2626',
};

const STAT_ENDPOINTS = [
  ['totalUsers', '/api/v1/admin/get-total-users-count'],
  ['totalOrders', '/api/v1/admin/get-all-orders-count'],
  ['totalProducts', '/api/v1/admin/get-all-products-count'],
  ['totalRevenue', '/api/v1/admin/get-total-revenue'],
  ['pendingOrders', '/api/v1/admin/get-pending-orders-count'],
];

function useReduceMotionRef() {
  const ref = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      ref.current = value;
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (value) => {
        ref.current = value;
      },
    );
    return () => sub.remove();
  }, []);

  return ref;
}

function IconButton({ label, onPress, disabled, children }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

// Shorter names so five tabs fit on a small phone
const SHORT_LABELS = { overview: 'Home', 'create-order': 'New order' };

function BottomTabs({ activeTab, onChange, tabBadges = {}, bottomInset }) {
  return (
    <View style={[styles.dockWrap, { paddingBottom: Math.max(bottomInset, 12) }]}>
      <View style={styles.dock} accessibilityRole="tablist">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          const badgeCount = Number(tabBadges[id]) || 0;
          const showBadge = badgeCount > 0;
          return (
            <Pressable
              key={id}
              onPress={() => onChange(id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={
                showBadge ? `${label}, ${badgeCount} pending` : label
              }
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            >
              <View style={[styles.tabIcon, isActive && styles.tabIconActive]}>
                <Icon
                  size={21}
                  strokeWidth={1.9}
                  color={isActive ? COLORS.surface : COLORS.muted}
                />
                {showBadge && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText} maxFontSizeMultiplier={1} numberOfLines={1}>
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[styles.tabText, isActive && styles.tabTextActive]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {SHORT_LABELS[id] ?? label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const formatNumber = (value) => {
  const n = Number(value);
  return value == null || Number.isNaN(n) ? '—' : n.toLocaleString('en-IN');
};

function Dashboard({ stats, pendingCount, updatedAt, onOpen }) {
  const tiles = [
    { id: 'orders', label: 'Orders', value: stats.totalOrders, Icon: ShoppingBag },
    { id: 'products', label: 'Products', value: stats.totalProducts, Icon: Package },
    { id: 'users', label: 'Users', value: stats.totalUsers, Icon: Users },
  ];

  return (
    <View style={styles.dashboard}>
      <View style={styles.revenueCard}>
        <View style={[styles.iconCircle, styles.iconCircleLarge]}>
          <IndianRupee size={22} color={COLORS.primary} />
        </View>
        <View style={styles.flex1}>
          <Text style={styles.cardLabel}>Total revenue</Text>
          <Text style={styles.revenueValue} numberOfLines={1} adjustsFontSizeToFit>
            {stats.totalRevenue == null ? '—' : `₹${formatNumber(stats.totalRevenue)}`}
          </Text>
          {updatedAt && (
            <Text style={styles.cardLabel}>
              Updated{' '}
              {updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          )}
        </View>
      </View>

      <Pressable
        onPress={() => onOpen('orders')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.pendingCard, pressed && styles.pressed]}
      >
        <View style={[styles.iconCircle, styles.iconCircleLarge]}>
          <Clock size={22} color={COLORS.primary} />
        </View>
        <View style={styles.flex1}>
          <Text style={styles.pendingTitle}>
            {stats.pendingOrders == null
              ? 'Pending orders unavailable'
              : pendingCount > 0
              ? `${formatNumber(pendingCount)} pending ${pendingCount === 1 ? 'order' : 'orders'}`
              : 'No pending orders'}
          </Text>
          <Text style={styles.pendingHint}>
            {pendingCount > 0 ? 'Tap to review' : 'Tap to see all orders'}
          </Text>
        </View>
        <ChevronRight size={20} color={COLORS.surface} />
      </Pressable>

      <View style={styles.tiles}>
        {tiles.map(({ id, label, value, Icon }) => (
          <Pressable
            key={id}
            onPress={() => onOpen(id)}
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${formatNumber(value)}`}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
          >
            <View style={styles.iconCircle}>
              <Icon size={18} color={COLORS.primary} />
            </View>
            <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatNumber(value)}
            </Text>
            <Text style={styles.cardLabel} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

    </View>
  );
}

function StatsSkeleton() {
  const pulse = useRef(new Animated.Value(1)).current;
  const reduceMotionRef = useReduceMotionRef();

  useEffect(() => {
    let loop;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled || reduce || reduceMotionRef.current) return;
      const step = (toValue) =>
        Animated.timing(pulse, {
          toValue,
          duration: 700,
          useNativeDriver: true,
        });
      loop = Animated.loop(Animated.sequence([step(0.45), step(1)]));
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [pulse, reduceMotionRef]);

  return (
    <Animated.View
      style={[styles.dashboard, { opacity: pulse }]}
      accessible
      accessibilityLabel="Loading dashboard"
    >
      <View style={[styles.skeleton, { height: 100 }]} />
      <View style={[styles.skeleton, { height: 80 }]} />
      <View style={styles.tiles}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.skeleton, styles.flex1, { height: 112 }]} />
        ))}
      </View>
    </Animated.View>
  );
}

function ErrorBox({ message, onRetry }) {
  return (
    <View style={styles.errorBox} accessibilityRole="alert">
      <AlertCircle size={18} color={COLORS.error} />
      <Text style={styles.errorText}>{message}</Text>
      <Pressable
        onPress={onRetry}
        hitSlop={14}
        accessibilityRole="button"
        style={({ pressed }) => pressed && styles.pressedLink}
      >
        <Text style={styles.retryText}>Retry</Text>
      </Pressable>
    </View>
  );
}

// Keeps a crash inside one tab from taking down the whole screen
class TabErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.warn(`Admin tab "${this.props.name}" crashed`, error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <ErrorBox
        message={`${this.props.name} could not be shown. ${error.message}`}
        onRetry={() => this.setState({ error: null })}
      />
    );
  }
}

// Only handles access. The dashboard mounts once an admin is confirmed,
// so none of its hooks can ever be skipped.
export default function AdminScreen() {
  const { user, loading: authLoading } = useAuth();
  const navigation = useNavigation();
  const route = useRoute();
  const isAdmin = user?.role === 'admin';
  const requestedTab = route.params?.initialTab;

  useEffect(() => {
    if (authLoading || isAdmin) return;
    navigation.replace(user ? 'Home' : 'Login');
  }, [user, isAdmin, authLoading, navigation]);

  if (authLoading) {
    return (
      <View style={[styles.page, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!isAdmin) return null;

  return <AdminDashboard user={user} requestedTab={requestedTab} />;
}

function AdminDashboard({ user, requestedTab }) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const reduceMotionRef = useReduceMotionRef();
  const { tabBadges, syncTabBadge } = useAdmin();

  const [activeTab, setActiveTab] = useState(() =>
    TABS.some((t) => t.id === requestedTab) ? requestedTab : 'overview',
  );

  useEffect(() => {
    if (requestedTab && TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);
  const [stats, setStats] = useState({});
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const toastTimerRef = useRef(null);
  const contentRef = useRef(null);
  const enter = useRef(new Animated.Value(1)).current;

  const fetchStats = useCallback(async () => {
    const results = await Promise.allSettled(
      STAT_ENDPOINTS.map(([, url]) => API.get(url)),
    );
    const next = {};
    let failed = false;
    results.forEach((result, i) => {
      if (result.status === 'fulfilled') {
        next[STAT_ENDPOINTS[i][0]] = result.value?.data?.data;
      } else {
        failed = true;
        console.warn('Failed to fetch admin stat', result.reason);
      }
    });
    if (Object.keys(next).length > 0) {
      setStats((prev) => ({ ...prev, ...next }));
      setUpdatedAt(new Date());
      if (next.pendingOrders !== undefined) {
        syncTabBadge('orders', next.pendingOrders);
      }
    }
    setStatsError(failed);
    setStatsLoading(false);
  }, [syncTabBadge]);

  const refreshStats = useCallback(async () => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    await fetchStats();
    setRefreshing(false);
  }, [fetchStats]);

  useFocusEffect(
    useCallback(() => {
      fetchStats();
      const interval = setInterval(fetchStats, 30000);
      return () => clearInterval(interval);
    }, [fetchStats]),
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Hide the bottom bar while typing
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Each tab opens at the top and fades up 16 px
  useLayoutEffect(() => {
    contentRef.current?.scrollTo({ y: 0, animated: false });
    if (reduceMotionRef.current) {
      enter.setValue(1);
      return;
    }
    enter.setValue(0);
    Animated.timing(enter, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, [activeTab, enter, reduceMotionRef]);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const pendingCount = Number(tabBadges.orders ?? stats.pendingOrders) || 0;
  const resolvedTabBadges = { ...tabBadges, orders: pendingCount };
  const hasStats = Object.keys(stats).length > 0;
  const isOverview = activeTab === 'overview';
  const activeLabel = TABS.find((t) => t.id === activeTab)?.label;

  const translateY = enter.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <IconButton
            label="Back to store"
            onPress={() => navigation.navigate('Home')}
          >
            <ArrowLeft size={20} color={COLORS.text} />
          </IconButton>

          <View style={styles.flex1}>
            <Text style={styles.title} numberOfLines={1}>
              {isOverview ? 'Admin dashboard' : activeLabel}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {isOverview ? `Welcome back, ${user.username}` : 'Admin'}
            </Text>
          </View>

          {isOverview && (
            <IconButton
              label="Refresh dashboard"
              onPress={refreshStats}
              disabled={refreshing || statsLoading}
            >
              {refreshing || statsLoading ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <RefreshCw size={18} color={COLORS.primary} />
              )}
            </IconButton>
          )}
        </View>
      </View>

      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          ref={contentRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              enabled={isOverview}
              refreshing={isOverview && refreshing}
              onRefresh={refreshStats}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        >
          <Animated.View
            style={{ opacity: enter, transform: [{ translateY }] }}
          >
            <TabErrorBoundary key={activeTab} name={activeLabel}>
              {isOverview && (
                <>
                  {statsError && (
                    <ErrorBox
                      message={
                        hasStats
                          ? 'Some numbers could not be updated.'
                          : 'Could not load the dashboard.'
                      }
                      onRetry={refreshStats}
                    />
                  )}
                  {statsLoading ? (
                    <StatsSkeleton />
                  ) : (
                    hasStats && (
                    <>
                      <Dashboard
                          stats={stats}
                          pendingCount={pendingCount}
                          updatedAt={updatedAt}
                          onOpen={setActiveTab}
                        />
                      <Text style={[styles.sectionTitle, styles.analyticsTitle]}>
                        Analytics
                      </Text>
                      <TabErrorBoundary name="Analytics">
                        <Overview
                          refreshKey={refreshKey}
                          onOpenProducts={() => setActiveTab('products')}
                        />
                      </TabErrorBoundary>
                    </>
                  )
                  )}
                </>
              )}
              {activeTab === 'orders' && (
                <Orders showToast={showToast} onStatsChange={fetchStats} />
              )}
              {activeTab === 'create-order' && (
                <CreateOrder
                  showToast={showToast}
                  onOrderCreated={fetchStats}
                  onStatsChange={fetchStats}
                />
              )}
              {activeTab === 'products' && (
                <Products showToast={showToast} onStatsChange={fetchStats} />
              )}
              {activeTab === 'users' && (
                <UsersTab showToast={showToast} onStatsChange={fetchStats} />
              )}
            </TabErrorBoundary>
          </Animated.View>
        </ScrollView>
        {toast && (
          <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />
        )}
      </KeyboardAvoidingView>

      {!keyboardOpen && (
        <BottomTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          tabBadges={resolvedTabBadges}
          bottomInset={insets.bottom}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  page: { flex: 1, backgroundColor: COLORS.background },

  header: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topBar: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: COLORS.text,
  },
  subtitle: { fontSize: 12, color: COLORS.muted },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.fill,
  },

  dockWrap: { paddingHorizontal: 12, paddingTop: 8 },
  dock: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  tabIcon: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
  tabIconActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  tabTextActive: { color: COLORS.primary, fontWeight: '700' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: COLORS.surface,
    backgroundColor: COLORS.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '700', color: COLORS.surface },

  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    padding: 16,
    paddingBottom: 24,
  },

  dashboard: { gap: 12 },
  revenueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  revenueValue: {
    fontSize: 26,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.4,
    color: COLORS.text,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySoft,
  },
  iconCircleLarge: { width: 48, height: 48 },
  cardLabel: { fontSize: 12, color: COLORS.muted },
  pendingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
  },
  pendingTitle: { fontSize: 17, fontWeight: '800', color: COLORS.surface },
  pendingHint: { fontSize: 12, color: COLORS.surface },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    gap: 6,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  tileValue: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: COLORS.text,
  },
  analyticsTitle: { marginTop: 24, marginBottom: 12 },
  skeleton: { borderRadius: 22, backgroundColor: COLORS.border },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    color: COLORS.error,
  },
  retryText: { fontSize: 13, fontWeight: '700', color: COLORS.error },

  pressed: { transform: [{ scale: 0.97 }] },
  pressedLink: { opacity: 0.6 },
});