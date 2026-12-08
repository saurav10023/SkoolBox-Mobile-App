// src/screens/CatalogScreen.jsx  (port of web Products.jsx)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { AlertCircle, PackageX, X } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Footer from '@/components/Footer';
import ProductCard, { SkeletonCard } from '@/components/ProductCard';

const CATEGORIES = ['all', 'uniform', 'bag', 'stationery', 'socks'];
const BLUE = '#2563EB';
const H_PADDING = 16;
const GAP = 12;

export default function CatalogScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { width: screenW } = useWindowDimensions();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const activeCategory = route.params?.category || 'all';
  const searchTerm = route.params?.search?.trim() || '';

  const cols = screenW >= 1024 ? 4 : screenW >= 700 ? 3 : 2;
  const cardW = Math.floor((screenW - H_PADDING * 2 - GAP * (cols - 1)) / cols);

  const scrollRef = useRef(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchProducts = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      if (searchTerm) {
        const params = { name: searchTerm, isAvailable: 'true', limit: 100 };
        if (activeCategory !== 'all') params.category = activeCategory;
        const res = await API.get('/api/v1/products/filter', { params });
        if (mountedRef.current && requestId === requestIdRef.current) {
          setProducts(res.data?.data?.products || []);
        }
      } else {
        const params = { available: 'true' };
        if (activeCategory !== 'all') params.category = activeCategory;
        const res = await API.get('/api/v1/products', { params });
        if (mountedRef.current && requestId === requestIdRef.current) {
          setProducts(res.data?.data || []);
        }
      }
    } catch (err) {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setError(getErrorMessage(err, 'Failed to load products'));
      }
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeCategory, searchTerm]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleCategoryChange = category => {
    navigation.setParams({ category: category === 'all' ? undefined : category });
  };

  const clearSearch = () => {
    navigation.setParams({ search: undefined });
  };

  const clearAllFilters = () => {
    navigation.setParams({ category: undefined, search: undefined });
  };

  const filtered = activeCategory !== 'all' || !!searchTerm;
  const title = searchTerm
    ? `Results for "${searchTerm}"`
    : activeCategory === 'all'
      ? 'All products'
      : activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1);

  return (
    <View style={styles.page}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollOuter}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scrollContent}>
        {/* ── Header ── */}
        <View style={styles.titleRow}>
          <Text style={styles.pageTitle} numberOfLines={2}>
            {title}
          </Text>
          <Text style={styles.countText}>
            {loading ? 'Loading…' : `${products.length} item${products.length !== 1 ? 's' : ''}`}
          </Text>
        </View>

        {/* ── Category chips ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {CATEGORIES.map(cat => {
            const active = activeCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => handleCategoryChange(cat)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filtered && (
          <View style={styles.activeRow}>
            {!!searchTerm && (
              <Pressable onPress={clearSearch} style={styles.searchTag} accessibilityLabel="Remove search">
                <Text style={styles.searchTagText} numberOfLines={1}>
                  "{searchTerm}"
                </Text>
                <X size={13} color={BLUE} />
              </Pressable>
            )}
            <Pressable onPress={clearAllFilters} hitSlop={12}>
              <Text style={styles.link}>Clear filters</Text>
            </Pressable>
          </View>
        )}

        {/* ── Error ── */}
        {!!error && (
          <View style={styles.errorBanner}>
            <AlertCircle size={16} color="#DC2626" />
            <Text style={styles.errorText}>{error}</Text>
            {!loading && (
              <Pressable onPress={fetchProducts} style={styles.retryBtn}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* ── Grid ── */}
        <View style={styles.grid}>
          {loading ? (
            Array.from({ length: cols * 3 }).map((_, i) => <SkeletonCard key={i} width={cardW} />)
          ) : products.length === 0 ? (
            <View style={styles.empty}>
              <PackageX size={28} color="#9CA3AF" />
              <Text style={styles.emptyText}>
                No products found
                {searchTerm ? ` for "${searchTerm}"` : ''}
                {activeCategory !== 'all' ? ` in "${activeCategory}"` : ''}
              </Text>
              {filtered && (
                <Pressable onPress={clearAllFilters} hitSlop={12}>
                  <Text style={styles.link}>View all products</Text>
                </Pressable>
              )}
            </View>
          ) : (
            products.map((product, i) => (
              <ProductCard key={product._id} product={product} index={i % 10} width={cardW} showSetBadge />
            ))
          )}
        </View>
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, padding: H_PADDING, gap: GAP },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },

  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  pageTitle: { flex: 1, fontSize: 22, fontWeight: '800', color: '#111827', letterSpacing: -0.4 },
  countText: { fontSize: 12, color: '#6B7280' },

  chipsScroll: { marginHorizontal: -H_PADDING, flexGrow: 0 },
  chipsRow: { paddingHorizontal: H_PADDING, gap: 8 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
  },
  chipActive: { backgroundColor: BLUE, borderColor: BLUE },
  chipText: { fontSize: 13, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  chipTextActive: { color: '#FFFFFF' },

  activeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12 },
  searchTag: {
    flexShrink: 1,
    marginRight: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
  },
  searchTagText: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: BLUE },
  link: { fontSize: 13, fontWeight: '700', color: BLUE },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
  },
  errorText: { flex: 1, fontSize: 13, color: '#DC2626' },
  retryBtn: { paddingHorizontal: 4 },
  retryText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  empty: { width: '100%', alignItems: 'center', paddingVertical: 48, gap: 10 },
  emptyText: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});