import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { StackActions } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Backpack,
  ChevronRight,
  Footprints,
  LogOut,
  Menu,
  MessageCircle,
  PenLine,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  User,
  X,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useNavbarState } from '@/context/NavbarContext';
import API from '@/api/axios'; // same axios instance you use on the web

const logo = require('@/images/logo.webp');

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const AMBER = '#D97706';
export const NAVBAR_HEIGHT = 60; // bar height, excluding the status bar inset

export const useNavbarHeight = () => {
  const insets = useSafeAreaInsets();
  return insets.top + NAVBAR_HEIGHT;
};

const navLinks = [
  { label: 'Uniforms', category: 'uniform', Icon: Shirt },
  { label: 'Bags', category: 'bag', Icon: Backpack },
  { label: 'Socks', category: 'socks', Icon: Footprints },
];

const Brand = ({ onPress }) => (
  <Pressable onPress={onPress} style={styles.brand} accessibilityRole="button" accessibilityLabel="Skool Box Gumla, home">
    <View style={styles.badgeRing}>
      <View style={styles.badgeFace}>
        <Image source={logo} style={styles.logo} resizeMode="contain" />
      </View>
    </View>
    <View>
      <Text style={styles.name}>Skool Box</Text>
      <View style={styles.subRow}>
        <View style={styles.subDot} />
        <Text style={styles.sub}>Gumla</Text>
      </View>
    </View>
  </Pressable>
);

/**
 * Rendered by the stack as the header for every main screen, so it receives
 * `navigation` and `route` as props. Scroll state comes from NavbarContext.
 */
export default function Navbar({ navigation, route }) {
  const nav = navigation;
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { user, logout } = useAuth();
  const { cartCount } = useCart();
  const { scrolled, scrollToSection: scrollOnScreen } = useNavbarState();

  const [_menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  /* ── floating capsule animation (layout props, so no native driver) ── */
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(progress, {
      toValue: scrolled ? 1 : 0,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [scrolled, progress]);

  const shellStyle = {
    marginHorizontal: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }),
    marginTop: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }),
    height: progress.interpolate({ inputRange: [0, 1], outputRange: [NAVBAR_HEIGHT, 54] }),
    borderRadius: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 27] }),
    shadowOpacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.04, 0.22] }),
  };

  /* ── slide-over menu animation ── */
  const slide = useRef(new Animated.Value(0)).current;
  const [menuMounted, setMenuMounted] = useState(false);
  const sheetW = Math.min(screenW * 0.88, 380);

  const openMenu = () => {
    setMenuMounted(true);
    setMenuOpen(true);
    Animated.timing(slide, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  };
  const closeMenu = useCallback(
    after => {
      setMenuOpen(false);
      Animated.timing(slide, { toValue: 0, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(
        () => {
          setMenuMounted(false);
          after?.();
        },
      );
    },
    [slide],
  );

  /* ── debounced live search (same endpoint as the web) ── */
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await API.get(`/api/v1/products/filter?name=${encodeURIComponent(q)}&limit=6`);
        if (!cancelled) setResults(res.data?.data?.products || []);
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const closeSearch = () => {
    Keyboard.dismiss();
    setSearchOpen(false);
    setQuery('');
    setResults([]);
  };

  /* ── navigation helpers (everything is a stack screen now) ── */
  const goHome = () => {
    if (route.name === 'Home') return;
    nav.dispatch(StackActions.popToTop()); // Home is the first screen in the stack
  };
  const goCategory = category => nav.navigate('Catalog', category ? { category } : undefined);
  const goCart = () => nav.navigate('Cart');
  const goProfile = () => nav.navigate('Profile');

  const goToResults = () => {
    const q = query.trim();
    if (!q) return;
    closeSearch();
    nav.navigate('Catalog', { search: q });
  };

  const goToProduct = id => {
    closeSearch();
    nav.navigate('ProductDetail', { id });
  };

  const scrollToSection = id => {
    closeMenu(() => {
      // Handled by Home if it is the focused screen, otherwise go to Home first
      if (!scrollOnScreen(id)) nav.navigate('Home', { scrollTo: id });
    });
  };

  const handleLogout = async () => {
    closeMenu();
    await logout();
    nav.navigate('Login');
  };

  const isActive = category =>
    route.name === 'Catalog' && route.params?.category === category;

  /* ── search results (shared by the overlay) ── */
  const renderResults = () => {
    if (searching) {
      return (
        <View style={styles.searchingRow}>
          <ActivityIndicator size="small" color="#9CA3AF" />
          <Text style={styles.mutedText}>Searching...</Text>
        </View>
      );
    }
    if (results.length > 0) {
      return (
        <>
          {results.map(p => {
            const prices = (p.sizes || []).map(s => s.price).filter(n => typeof n === 'number');
            const minPrice = prices.length ? Math.min(...prices) : null;
            return (
              <Pressable
                key={p._id}
                onPress={() => goToProduct(p._id)}
                style={({ pressed }) => [styles.resultRow, pressed && styles.rowPressed]}
              >
                <View style={styles.resultThumb}>
                  {p.images?.[0] ? (
                    <Image source={{ uri: p.images[0] }} style={styles.resultImg} />
                  ) : (
                    <ShoppingBag size={14} color="#3B82F6" />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultName} numberOfLines={1}>{p.name}</Text>
                  <Text style={styles.resultCat}>{p.category}</Text>
                </View>
                {minPrice !== null && <Text style={styles.resultPrice}>₹{minPrice}</Text>}
              </Pressable>
            );
          })}
          <Pressable onPress={goToResults} style={styles.seeAll}>
            <Text style={styles.seeAllText}>See all results for "{query}"</Text>
          </Pressable>
        </>
      );
    }
    if (query.trim()) {
      return <Text style={styles.noResults}>No products found for "{query}"</Text>;
    }
    return null;
  };

  return (
    <>
      <View style={[styles.wrap, { paddingTop: insets.top }]} pointerEvents="box-none">
        <Animated.View style={[styles.shell, shellStyle]}>
          <Brand onPress={goHome} />

          <View style={styles.right}>
            <Pressable
              onPress={() => setSearchOpen(true)}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.iconPressed]}
              accessibilityRole="button"
              accessibilityLabel="Search products"
            >
              <Search size={19} color="#4B5563" />
            </Pressable>

            <Pressable
              onPress={goCart}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.iconPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Cart, ${cartCount ?? 0} items`}
            >
              <ShoppingCart size={19} color="#4B5563" />
              {cartCount > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                </View>
              )}
            </Pressable>

            <Pressable
              onPress={goProfile}
              style={({ pressed }) => [
                styles.iconBtn,
                route.name === 'Profile' && styles.iconBtnActive,
                pressed && styles.iconPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Profile"
            >
              <User size={19} color={route.name === 'Profile' ? BLUE_DARK : '#4B5563'} />
            </Pressable>

            <Pressable
              onPress={openMenu}
              style={({ pressed }) => [styles.iconBtn, pressed && styles.iconPressed]}
              accessibilityRole="button"
              accessibilityLabel="Open menu"
            >
              <Menu size={20} color="#4B5563" />
            </Pressable>
          </View>
        </Animated.View>
      </View>

      {/* ── Search overlay ── */}
      <Modal visible={searchOpen} animationType="fade" onRequestClose={closeSearch} statusBarTranslucent>
        <View style={[styles.searchScreen, { paddingTop: insets.top }]}>
          <View style={styles.searchBar}>
            <View style={styles.searchField}>
              <Search size={17} color="#9CA3AF" />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={goToResults}
                placeholder="Search uniforms, bags, socks..."
                placeholderTextColor="#9CA3AF"
                returnKeyType="search"
                style={styles.searchInput}
              />
            </View>
            <Pressable onPress={closeSearch} style={styles.iconBtn} accessibilityLabel="Close search">
              <X size={20} color="#4B5563" />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: insets.bottom + 24 }}
          >
            {renderResults()}
          </ScrollView>
        </View>
      </Modal>

      {/* ── Slide-over menu ── */}
      <Modal visible={menuMounted} transparent animationType="none" onRequestClose={() => closeMenu()} statusBarTranslucent>
        <View style={styles.menuRoot}>
          <Animated.View style={[styles.backdrop, { opacity: slide }]}>
            <Pressable style={{ flex: 1 }} onPress={() => closeMenu()} />
          </Animated.View>

          <Animated.View
            style={[
              styles.sheet,
              {
                width: sheetW,
                top: insets.top + 8,
                bottom: insets.bottom + 8,
                transform: [
                  { translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [sheetW + 24, 0] }) },
                ],
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Brand onPress={() => closeMenu(goHome)} />
              <Pressable onPress={() => closeMenu()} style={styles.iconBtn} accessibilityLabel="Close menu">
                <X size={20} color="#4B5563" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
              {user && (
                <Pressable
                  onPress={() => closeMenu(goProfile)}
                  style={[styles.profileCard, route.name === 'Profile' && styles.rowActive]}
                >
                  {user.avatar ? (
                    <Image source={{ uri: user.avatar }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <User size={20} color={BLUE} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName} numberOfLines={1}>{user.username}</Text>
                    <Text style={styles.profileEmail} numberOfLines={1}>{user.email}</Text>
                  </View>
                  <ChevronRight size={16} color={BLUE} />
                </Pressable>
              )}

              <Text style={styles.sectionLabel}>Shop</Text>
              <View style={{ gap: 8 }}>
                <Pressable
                  onPress={() => closeMenu(() => goCategory())}
                  style={({ pressed }) => [
                    styles.row,
                    route.name === 'Catalog' && !route.params?.category && !route.params?.search && styles.rowActive,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.chip}>
                    <ShoppingBag size={17} color={BLUE} />
                  </View>
                  <Text
                    style={[
                      styles.rowText,
                      route.name === 'Catalog' && !route.params?.category && !route.params?.search && { color: BLUE_DARK },
                    ]}
                  >
                    All Products
                  </Text>
                  <ChevronRight size={15} color="#D1D5DB" />
                </Pressable>

                {navLinks.map(({ label, category, Icon }) => {
                  const active = isActive(category);
                  return (
                    <Pressable
                      key={label}
                      onPress={() => closeMenu(() => goCategory(category))}
                      style={({ pressed }) => [styles.row, active && styles.rowActive, pressed && styles.rowPressed]}
                    >
                      <View style={styles.chip}>
                        <Icon size={17} color={BLUE} />
                      </View>
                      <Text style={[styles.rowText, active && { color: BLUE_DARK }]}>{label}</Text>
                      <ChevronRight size={15} color="#D1D5DB" />
                    </Pressable>
                  );
                })}

                <Pressable
                  onPress={() => scrollToSection('stationery')}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  <View style={styles.chip}>
                    <PenLine size={17} color={BLUE} />
                  </View>
                  <Text style={styles.rowText}>Stationery</Text>
                  <ChevronRight size={15} color="#D1D5DB" />
                </Pressable>

                <Pressable
                  onPress={() => closeMenu(() => nav.navigate('Contact'))}
                  style={({ pressed }) => [
                    styles.row,
                    route.name === 'Contact' && styles.rowActive,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.chip}>
                    <MessageCircle size={17} color={BLUE} />
                  </View>
                  <Text style={[styles.rowText, route.name === 'Contact' && { color: BLUE_DARK }]}>
                    Contact Us
                  </Text>
                  <ChevronRight size={15} color="#D1D5DB" />
                </Pressable>

                {user?.role === 'admin' && (
                  <Pressable
                    onPress={() => closeMenu(() => nav.navigate('Admin'))}
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                  >
                    <View style={styles.chip}>
                      <ShieldCheck size={17} color="#7E22CE" />
                    </View>
                    <Text style={[styles.rowText, { color: '#7E22CE' }]}>Admin Dashboard</Text>
                    <ChevronRight size={15} color="#D1D5DB" />
                  </Pressable>
                )}
              </View>
            </ScrollView>

            <View style={styles.sheetFooter}>
              {user ? (
                <Pressable onPress={handleLogout} style={({ pressed }) => [styles.logoutRow, pressed && styles.logoutPressed]}>
                  <LogOut size={16} color="#EF4444" />
                  <Text style={styles.logoutText}>Logout</Text>
                </Pressable>
              ) : (
                <View style={{ gap: 10 }}>
                  <Pressable onPress={() => closeMenu(() => nav.navigate('Login'))} style={styles.btnSecondary}>
                    <Text style={styles.btnSecondaryText}>Login</Text>
                  </Pressable>
                  <Pressable onPress={() => closeMenu(() => nav.navigate('Register'))} style={styles.btnPrimary}>
                    <Text style={styles.btnPrimaryText}>Register</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // Positioning (absolute overlay on Home) is handled by headerTransparent
  wrap: { backgroundColor: 'transparent' },

  shell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(229,237,251,0.9)',
    shadowColor: BLUE,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  right: { flexDirection: 'row', alignItems: 'center', gap: 5 },

  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badgeRing: { width: 40, height: 40, borderRadius: 12, padding: 2, backgroundColor: BLUE },
  badgeFace: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#fff',
    padding: 4,
    overflow: 'hidden',
  },
  logo: { width: '100%', height: '100%' },
  name: { fontSize: 17, fontWeight: '900', color: '#0F172A', letterSpacing: -0.3 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  subDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#F59E0B' },
  sub: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, color: AMBER },

  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(229,237,251,1)',
  },
  iconBtnActive: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  iconPressed: { transform: [{ scale: 0.94 }], backgroundColor: '#EFF6FF' },
  countBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  countText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  /* search */
  searchScreen: { flex: 1, backgroundColor: '#fff' },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, height: 64 },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F3F6FC',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  searchInput: { flex: 1, fontSize: 16, color: '#374151', paddingVertical: 0 },
  searchingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 16 },
  mutedText: { fontSize: 14, color: '#9CA3AF' },
  noResults: { paddingVertical: 20, textAlign: 'center', fontSize: 14, color: '#9CA3AF' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14 },
  resultThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  resultImg: { width: '100%', height: '100%' },
  resultName: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  resultCat: { fontSize: 12, color: '#9CA3AF', textTransform: 'capitalize' },
  resultPrice: { fontSize: 14, fontWeight: '700', color: BLUE_DARK },
  seeAll: { alignItems: 'center', paddingVertical: 14, marginTop: 4, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  seeAllText: { fontSize: 12, fontWeight: '600', color: BLUE },

  /* menu */
  menuRoot: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.35)' },
  sheet: {
    position: 'absolute',
    right: 8,
    borderRadius: 28,
    backgroundColor: '#fff',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    shadowColor: BLUE,
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: -8, height: 10 },
    elevation: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 12,
    height: 64,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F8',
  },
  sheetFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  sectionLabel: { fontSize: 12, fontWeight: '600', color: '#9CA3AF', marginBottom: 8, marginLeft: 4 },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginBottom: 20,
    borderRadius: 18,
    backgroundColor: '#F5F8FF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#DBEAFE' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  profileName: { fontSize: 14, fontWeight: '700', color: '#1F2937', textTransform: 'capitalize' },
  profileEmail: { fontSize: 12, color: '#9CA3AF' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#EEF2F8',
  },
  rowActive: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  rowPressed: { backgroundColor: '#EFF6FF' },
  rowText: { flex: 1, fontSize: 15, fontWeight: '600', color: '#374151' },
  chip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(37,99,235,0.12)',
  },

  btnPrimary: { alignItems: 'center', paddingVertical: 13, borderRadius: 16, backgroundColor: BLUE },
  btnPrimaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnSecondary: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#DBEAFE',
  },
  btnSecondaryText: { color: BLUE_DARK, fontSize: 15, fontWeight: '700' },

  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.22)',
  },
  logoutPressed: { backgroundColor: 'rgba(239,68,68,0.2)' },
  logoutText: { color: '#EF4444', fontSize: 15, fontWeight: '600' },
});
