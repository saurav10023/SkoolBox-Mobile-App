import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StackActions } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Backpack,
  ChevronRight,
  Clock,
  FileText,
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
  X,
} from 'lucide-react-native';
import { useAdmin } from '@/context/AdminContext';
import { useAppAlert } from '@/context/AlertContext';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useNavbarState } from '@/context/NavbarContext';
import API from '@/api/axios'; // same axios instance you use on the web

const logo = require('@/images/logo.webp');

const BLUE = '#2563EB';
const PURPLE = '#7E22CE'; // admin
const GREY = '#374151';
const RECENT_KEY = 'recentSearches';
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

const Brand = memo(({ onPress }) => (
  <Pressable onPress={onPress} style={styles.brand} accessibilityRole="button" accessibilityLabel="Skool Box Gumla, home">
    <Image source={logo} style={styles.logo} resizeMode="contain" />
    <View style={styles.brandText}>
      <Text style={styles.name} numberOfLines={1}>Skool Box</Text>
      <Text style={styles.sub}>Gumla</Text>
    </View>
  </Pressable>
));

// Photo or initial; purple for admins, blue for everyone else
const Avatar = memo(({ user, size }) => {
  const color = user.role === 'admin' ? PURPLE : BLUE;
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.avatar, round, { borderColor: color, backgroundColor: color }]}>
      {user.avatar ? (
        <Image source={{ uri: user.avatar }} style={round} />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.42 }]}>
          {(user.username || 'U').charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
});

const IconButton = memo(({ label, onPress, children }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => [styles.iconBtn, pressed && styles.rowPressed]}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    {children}
  </Pressable>
));

const MenuRow = memo(({ Icon, label, onPress, active, color = BLUE, badge = 0 }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={badge > 0 ? `${label}, ${badge} pending` : label}
    accessibilityState={{ selected: !!active }}
    style={({ pressed }) => [styles.row, (active || pressed) && styles.rowActive]}
  >
    <Icon size={20} color={color} strokeWidth={1.9} />
    <Text style={[styles.rowText, active && { color }]}>{label}</Text>
    {badge > 0 && (
      <View style={styles.menuBadge}>
        <Text style={styles.menuBadgeText} maxFontSizeMultiplier={1} numberOfLines={1}>
          {badge > 99 ? '99+' : badge}
        </Text>
      </View>
    )}
    <ChevronRight size={16} color="#9CA3AF" />
  </Pressable>
));

/**
 * Rendered by the stack as the header for every main screen, so it receives
 * `navigation` and `route` as props. Scroll state comes from NavbarContext.
 */
function Navbar({ navigation, route }) {
  const nav = navigation;
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { user, logout } = useAuth();
  const { totalBadgeCount, refreshAdminBadges } = useAdmin();
  const { showAlert } = useAppAlert();
  const { cartCount } = useCart();
  const { scrollProgress, scrollToSection: scrollOnScreen } = useNavbarState();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [recent, setRecent] = useState([]);
  const inputRef = useRef(null);

  const isAdmin = user?.role === 'admin';
  const adminBadgeCount = isAdmin ? totalBadgeCount : 0;

  /* ── slide-over menu animation ── */
  const slide = useRef(new Animated.Value(0)).current;
  const [menuMounted, setMenuMounted] = useState(false);
  const sheetW = Math.min(screenW * 0.88, 380);

  const openMenu = () => {
    if (isAdmin) refreshAdminBadges();
    setMenuMounted(true);
    Animated.timing(slide, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  };
  const closeMenu = useCallback(
    after => {
      Animated.timing(slide, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
        isInteraction: false,
      }).start(() => {
        setMenuMounted(false);
        after?.();
      });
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
    setSearchFailed(false);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await API.get(
          `/api/v1/products/filter?name=${encodeURIComponent(q)}&isAvailable=true&limit=6`,
        );
        if (!cancelled) setResults(res.data?.data?.products || []);
      } catch {
        if (!cancelled) {
          setResults([]);
          setSearchFailed(true);
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  /* ── recent searches, kept on the device ── */
  useEffect(() => {
    if (!searchOpen) return;
    AsyncStorage.getItem(RECENT_KEY)
      .then(value => setRecent(value ? JSON.parse(value) : []))
      .catch(() => setRecent([]));
  }, [searchOpen]);

  const saveRecent = term => {
    const next = [term, ...recent.filter(t => t.toLowerCase() !== term.toLowerCase())].slice(0, 6);
    setRecent(next);
    AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
  };

  const clearRecent = () => {
    setRecent([]);
    AsyncStorage.removeItem(RECENT_KEY).catch(() => {});
  };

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
    saveRecent(q);
    closeSearch();
    nav.navigate('Catalog', { search: q });
  };

  const goToProduct = id => {
    if (query.trim()) saveRecent(query.trim());
    closeSearch();
    nav.navigate('ProductDetail', { id });
  };

  const scrollToSection = id => {
    closeMenu(() => {
      // Handled by Home if it is the focused screen, otherwise go to Home first
      if (!scrollOnScreen(id)) nav.navigate('Home', { scrollTo: id });
    });
  };

  const handleLogout = () => {
    closeMenu(() => {
      showAlert({
        title: 'Log out?',
        message: 'You will need to log in again to access your cart and orders.',
        tone: 'danger',
        icon: LogOut,
        confirmLabel: 'Log out',
        cancelLabel: 'Cancel',
        onConfirm: async () => {
          try {
            await logout();
            nav.navigate('Login');
          } catch {
            showAlert({
              title: 'Could not log out',
              message: 'Please try again.',
              tone: 'danger',
              confirmLabel: 'OK',
            });
          }
        },
      });
    });
  };

  const isActive = category =>
    route.name === 'Catalog' && route.params?.category === category;
  const allActive = route.name === 'Catalog' && !route.params?.category && !route.params?.search;

  // shown in the search screen before the user types
  const renderSuggestions = () => (
    <View style={styles.suggest}>
      {recent.length > 0 && (
        <>
          <View style={styles.suggestHead}>
            <Text style={styles.sectionLabel}>Recent searches</Text>
            <Pressable onPress={clearRecent} hitSlop={12}>
              <Text style={styles.clear}>Clear</Text>
            </Pressable>
          </View>
          <View style={styles.chips}>
            {recent.map(term => (
              <Pressable key={term} onPress={() => setQuery(term)} style={styles.chip}>
                <Clock size={14} color="#6B7280" />
                <Text style={styles.chipText}>{term}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Text style={styles.sectionLabel}>Browse categories</Text>
      <View style={styles.chips}>
        {navLinks.map(({ label, category, Icon }) => (
          <Pressable
            key={category}
            onPress={() => {
              closeSearch();
              goCategory(category);
            }}
            style={styles.chip}
          >
            <Icon size={14} color={BLUE} />
            <Text style={styles.chipText}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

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
      return (
        <Text style={styles.noResults}>
          {searchFailed ? 'Search failed. Check your connection.' : `No products found for "${query}"`}
        </Text>
      );
    }
    return renderSuggestions();
  };

  return (
    <>
      <View style={[styles.wrap, { paddingTop: insets.top }]}>
        <View style={styles.bar}>
          <Brand onPress={goHome} />

          <View style={styles.right}>
            <IconButton label="Search products" onPress={() => setSearchOpen(true)}>
              <Search size={21} color={GREY} />
            </IconButton>

            <IconButton label={`Cart, ${cartCount ?? 0} items`} onPress={goCart}>
              <ShoppingCart size={21} color={GREY} />
              {cartCount > 0 && (
                <View style={styles.countBadge}>
                  <Text style={styles.countText} maxFontSizeMultiplier={1} numberOfLines={1}>
                    {cartCount > 99 ? '99+' : cartCount}
                  </Text>
                </View>
              )}
            </IconButton>

            {user ? (
              <IconButton label={isAdmin ? 'Admin profile' : 'Profile'} onPress={goProfile}>
                <Avatar user={user} size={30} />
              </IconButton>
            ) : (
              <Pressable
                onPress={() => nav.navigate('Login')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.loginPill, pressed && styles.dim]}
              >
                <Text style={styles.loginText}>Login</Text>
              </Pressable>
            )}

            <IconButton
              label={adminBadgeCount > 0 ? `Open menu, ${adminBadgeCount} pending` : 'Open menu'}
              onPress={openMenu}
            >
              <Menu size={22} color={GREY} />
              {adminBadgeCount > 0 && (
                <View style={[styles.countBadge, styles.adminCountBadge]}>
                  <Text style={styles.countText} maxFontSizeMultiplier={1} numberOfLines={1}>
                    {adminBadgeCount > 99 ? '99+' : adminBadgeCount}
                  </Text>
                </View>
              )}
            </IconButton>
          </View>
        </View>
        <Animated.View
          pointerEvents="none"
          style={[styles.scrollDivider, { opacity: scrollProgress }]}
        />
      </View>

      {/* ── Search screen (lazy-mounted so inactive headers don't hold native modals) ── */}
      {searchOpen && (
        <Modal
          visible
          animationType="fade"
          onShow={() => setTimeout(() => inputRef.current?.focus(), 60)}
          onRequestClose={closeSearch}
          statusBarTranslucent
        >
          <View style={[styles.searchScreen, { paddingTop: insets.top }]}>
            <View style={styles.searchBar}>
              <View style={styles.searchField}>
                <Search size={18} color="#9CA3AF" />
                <TextInput
                  ref={inputRef}
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={goToResults}
                  placeholder="Search uniforms, bags, socks"
                  placeholderTextColor="#9CA3AF"
                  returnKeyType="search"
                  style={styles.searchInput}
                />
                {!!query && (
                  <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityLabel="Clear text">
                    <X size={16} color="#6B7280" />
                  </Pressable>
                )}
              </View>
              <Pressable onPress={closeSearch} hitSlop={12} accessibilityRole="button">
                <Text style={styles.cancel}>Cancel</Text>
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
            >
              {renderResults()}
            </ScrollView>
          </View>
        </Modal>
      )}

      {/* ── Slide-over menu ── */}
      {menuMounted && (
        <Modal visible transparent animationType="none" onRequestClose={() => closeMenu()} statusBarTranslucent>
        <View style={styles.menuRoot}>
          <Animated.View style={[styles.backdrop, { opacity: slide }]}>
            <Pressable style={{ flex: 1 }} onPress={() => closeMenu()} accessibilityLabel="Close menu" />
          </Animated.View>

          <Animated.View
            style={[
              styles.sheet,
              {
                width: sheetW,
                paddingTop: insets.top,
                paddingBottom: insets.bottom,
                transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [sheetW, 0] }) }],
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Brand onPress={() => closeMenu(goHome)} />
              <IconButton label="Close menu" onPress={() => closeMenu()}>
                <X size={22} color={GREY} />
              </IconButton>
            </View>

            <ScrollView contentContainerStyle={{ padding: 12, gap: 2 }} showsVerticalScrollIndicator={false}>
              {user && (
                <Pressable
                  onPress={() => closeMenu(goProfile)}
                  accessibilityRole="button"
                  style={[styles.profileCard, isAdmin && styles.profileCardAdmin]}
                >
                  <Avatar user={user} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName} numberOfLines={1}>{user.username}</Text>
                    <Text style={styles.profileEmail} numberOfLines={1}>{user.email}</Text>
                  </View>
                  {isAdmin && <Text style={styles.adminTag}>Admin</Text>}
                </Pressable>
              )}

              {isAdmin && (
                <MenuRow
                  Icon={ShieldCheck}
                  label="Admin dashboard"
                  color={PURPLE}
                  badge={adminBadgeCount}
                  onPress={() => closeMenu(() => nav.navigate('Admin'))}
                />
              )}

              <Text style={[styles.sectionLabel, styles.menuLabel]}>Shop</Text>
              <MenuRow Icon={ShoppingBag} label="All products" active={allActive} onPress={() => closeMenu(() => goCategory())} />
              {navLinks.map(({ label, category, Icon }) => (
                <MenuRow
                  key={category}
                  Icon={Icon}
                  label={label}
                  active={isActive(category)}
                  onPress={() => closeMenu(() => goCategory(category))}
                />
              ))}
              <MenuRow Icon={PenLine} label="Stationery" onPress={() => scrollToSection('stationery')} />
              <MenuRow
                Icon={MessageCircle}
                label="Contact us"
                active={route.name === 'Contact'}
                onPress={() => closeMenu(() => nav.navigate('Contact'))}
              />

              <Text style={[styles.sectionLabel, styles.menuLabel]}>Legal</Text>
              <MenuRow
                Icon={ShieldCheck}
                label="Privacy Policy"
                active={route.name === 'Legal' && route.params?.tab !== 'terms'}
                onPress={() => closeMenu(() => nav.navigate('Legal', { tab: 'privacy' }))}
              />
              <MenuRow
                Icon={FileText}
                label="Terms of Service"
                active={route.name === 'Legal' && route.params?.tab === 'terms'}
                onPress={() => closeMenu(() => nav.navigate('Legal', { tab: 'terms' }))}
              />
            </ScrollView>

            <View style={styles.sheetFooter}>
              {user ? (
                <Pressable onPress={handleLogout} style={({ pressed }) => [styles.logoutRow, pressed && styles.dim]}>
                  <LogOut size={18} color="#DC2626" />
                  <Text style={styles.logoutText}>Log out</Text>
                </Pressable>
              ) : (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable onPress={() => closeMenu(() => nav.navigate('Register'))} style={styles.btnSecondary}>
                    <Text style={styles.btnSecondaryText}>Register</Text>
                  </Pressable>
                  <Pressable onPress={() => closeMenu(() => nav.navigate('Login'))} style={styles.btnPrimary}>
                    <Text style={styles.btnPrimaryText}>Login</Text>
                  </Pressable>
                </View>
              )}
            </View>
          </Animated.View>
        </View>
        </Modal>
      )}
    </>
  );
}

export default memo(Navbar);

const styles = StyleSheet.create({
  wrap: { backgroundColor: '#FFFFFF' },
  scrollDivider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: '#E2E8F0' },
  bar: {
    height: NAVBAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 8,
    gap: 8,
  },
  right: { flexDirection: 'row', alignItems: 'center' },
  dim: { opacity: 0.7 },

  brand: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { flexShrink: 1 },
  logo: { width: 36, height: 36, borderRadius: 10 },
  name: { fontSize: 17, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  sub: { fontSize: 11, fontWeight: '500', color: '#6B7280' },

  iconBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  countBadge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  adminCountBadge: { backgroundColor: '#DC2626' },
  countText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, overflow: 'hidden' },
  initial: { color: '#FFFFFF', fontWeight: '700' },
  loginPill: {
    height: 34,
    marginHorizontal: 4,
    paddingHorizontal: 14,
    borderRadius: 999,
    justifyContent: 'center',
    backgroundColor: '#2563EB',
  },
  loginText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  /* search */
  searchScreen: { flex: 1, backgroundColor: '#FFFFFF' },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, height: 64 },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  searchInput: { flex: 1, fontSize: 15, color: '#111827', paddingVertical: 0 },
  cancel: { fontSize: 14, fontWeight: '600', color: '#2563EB' },
  suggest: { gap: 12, paddingTop: 8 },
  suggestHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280' },
  clear: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EEF2F7',
  },
  chipText: { fontSize: 13, fontWeight: '500', color: '#374151' },
  searchingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 16 },
  mutedText: { fontSize: 13, color: '#6B7280' },
  noResults: { paddingVertical: 32, textAlign: 'center', fontSize: 13, color: '#6B7280' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderRadius: 12 },
  resultThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  resultImg: { width: '100%', height: '100%' },
  resultName: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  resultCat: { fontSize: 12, color: '#6B7280', textTransform: 'capitalize' },
  resultPrice: { fontSize: 14, fontWeight: '800', color: '#111827' },
  seeAll: { alignItems: 'center', paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  seeAllText: { fontSize: 13, fontWeight: '700', color: '#2563EB' },

  /* menu */
  menuRoot: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.4)' },
  sheet: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderBottomLeftRadius: 22,
    elevation: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 8,
    height: 64,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    marginBottom: 6,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
  },
  profileCardAdmin: { backgroundColor: '#FAF5FF' },
  profileName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  profileEmail: { fontSize: 12, color: '#6B7280' },
  adminTag: {
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: PURPLE,
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  menuLabel: { marginTop: 12, marginBottom: 4, marginLeft: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48, paddingHorizontal: 12, borderRadius: 12 },
  rowActive: { backgroundColor: '#EFF6FF' },
  rowPressed: { backgroundColor: '#F1F5F9' },
  rowText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#1F2937' },
  menuBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
  },
  menuBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },

  sheetFooter: { padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  btnPrimary: { flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB' },
  btnPrimaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  btnSecondary: { flex: 1, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  btnSecondaryText: { color: '#111827', fontSize: 14, fontWeight: '700' },
  logoutRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: '#FEF2F2',
  },
  logoutText: { color: '#DC2626', fontSize: 14, fontWeight: '700' },
});