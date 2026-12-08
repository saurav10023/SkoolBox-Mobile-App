// src/screens/CatalogScreen.jsx  (port of web Products.jsx)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  AlertCircle,
  Layers,
  PackageX,
  ShoppingBag,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

const CATEGORIES = ['all', 'uniform', 'bag', 'stationery', 'socks'];
const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const H_PADDING = 16;
const GAP = 12;

const SkeletonCard = ({ width }) => (
  <View style={[styles.productCard, { width }]}>
    <View style={styles.imageBox}>
      <Pulse style={styles.fill} />
    </View>
    <View style={styles.cardInfo}>
      <Pulse style={{ height: 14, width: '80%', borderRadius: 6 }} />
      <Pulse style={{ height: 14, width: '40%', borderRadius: 6 }} />
      <Pulse style={{ height: 34, borderRadius: 12, marginTop: 4 }} />
    </View>
  </View>
);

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
  const cardW = (screenW - H_PADDING * 2 - GAP * (cols - 1)) / cols;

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
        const params = { name: searchTerm, limit: 100 };
        if (activeCategory !== 'all') params.category = activeCategory;
        const res = await API.get('/api/v1/products/filter', { params });
        if (mountedRef.current && requestId === requestIdRef.current) {
          setProducts(res.data?.data?.products || []);
        }
      } else {
        const config = activeCategory === 'all' ? undefined : { params: { category: activeCategory } };
        const res = await API.get('/api/v1/products', config);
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

  return (
    <View style={styles.page}>
      <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
      <View style={[styles.blob, styles.blob2]} pointerEvents="none" />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollOuter}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scrollContent}>
        {/* ── Header ── */}
        <View style={styles.headerBlock}>
          <View style={styles.pill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>Browse</Text>
          </View>
          <View style={styles.titleRow}>
            <Text style={styles.pageTitle} numberOfLines={2}>
              {searchTerm ? `Results for "${searchTerm}"` : 'All Products'}
            </Text>
            <Text style={styles.countText}>
              {loading ? 'Loading…' : `${products.length} item${products.length !== 1 ? 's' : ''}`}
            </Text>
          </View>
        </View>

        {/* ── Filter Bar ── */}
        <View style={styles.filterBar}>
          <View style={styles.filterLabelRow}>
            <SlidersHorizontal size={13} color="#6B7280" />
            <Text style={styles.filterLabel}>Filter</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {CATEGORIES.map(cat => {
              const active = activeCategory === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => handleCategoryChange(cat)}
                  style={({ pressed }) => [
                    styles.chip,
                    active && styles.chipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {cat === 'all' ? 'All' : cat}
                  </Text>
                </Pressable>
              );
            })}

            {!!searchTerm && (
              <Pressable
                onPress={clearSearch}
                style={({ pressed }) => [styles.chip, styles.chipTag, pressed && styles.pressed]}
              >
                <Text style={styles.chipTagText}>"{searchTerm}"</Text>
                <X size={11} color={BLUE_DARK} />
              </Pressable>
            )}

            {(activeCategory !== 'all' || !!searchTerm) && (
              <Pressable
                onPress={clearAllFilters}
                style={({ pressed }) => [styles.chip, styles.chipClear, pressed && styles.pressed]}
              >
                <X size={11} color="#EF4444" />
                <Text style={styles.chipClearText}>Clear</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>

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
            Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} width={cardW} />)
          ) : products.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconChip}>
                <PackageX size={26} color="#93C5FD" />
              </View>
              <Text style={styles.emptyText}>
                No products found
                {searchTerm ? ` for "${searchTerm}"` : ''}
                {activeCategory !== 'all' ? ` in "${activeCategory}"` : ''}
              </Text>
              {(activeCategory !== 'all' || !!searchTerm) && (
                <Pressable onPress={clearAllFilters}>
                  <Text style={styles.clearLink}>View all products</Text>
                </Pressable>
              )}
            </View>
          ) : (
            products.map((product, i) => {
              const sizes = product.sizes || [];
              const minPrice = sizes.length
                ? Math.min(...sizes.map(s => Number(s.price)))
                : null;
              const isOutOfStock = !sizes.length || sizes.every(s => Number(s.stock) <= 0);
              const totalStock = sizes.length
                ? sizes.reduce((sum, s) => sum + Number(s.stock || 0), 0)
                : null;
              const isLowStock = !isOutOfStock && totalStock !== null && totalStock <= 5;
              const image = product.images?.[0];

              return (
                <Reveal key={product._id} delay={(i % 10) * 40}>
                  <Pressable
                    onPress={() => navigation.navigate('ProductDetail', { id: product._id })}
                    style={({ pressed }) => [
                      styles.productCard,
                      { width: cardW },
                      isOutOfStock && styles.cardOut,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    {/* Image */}
                    <View style={styles.imageBox}>
                      {image ? (
                        <Image
                          source={{ uri: image }}
                          style={styles.fill}
                          resizeMode="cover"
                          accessibilityLabel={product.name}
                        />
                      ) : (
                        <View style={styles.center}>
                          <ShoppingBag size={26} color="#BFDBFE" />
                        </View>
                      )}

                      {isOutOfStock && (
                        <View style={styles.oosOverlay}>
                          <View style={styles.glassBadge}>
                            <Text style={styles.oosText}>OUT OF STOCK</Text>
                          </View>
                        </View>
                      )}

                      {!!product.category && (
                        <View style={[styles.glassBadge, styles.catBadge]}>
                          <Text style={styles.catBadgeText}>{product.category}</Text>
                        </View>
                      )}

                      {isLowStock && (
                        <View style={styles.lowStockBadge}>
                          <Text style={styles.lowStockText}>Only {totalStock} left</Text>
                        </View>
                      )}

                      {!isOutOfStock && sizes.length > 0 && (
                        <View style={[styles.glassBadge, styles.sizesBadge]}>
                          <Layers size={10} color="#374151" />
                          <Text style={styles.sizesBadgeText}>
                            {sizes.length} size{sizes.length > 1 ? 's' : ''}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Info */}
                    <View style={styles.cardInfo}>
                      <Text style={styles.productName} numberOfLines={2}>
                        {product.name}
                      </Text>

                      <View style={styles.priceRow}>
                        <Tag size={11} color={BLUE_DARK} />
                        <Text style={styles.price}>
                          {minPrice !== null ? `₹${minPrice}` : '—'}
                        </Text>
                        {sizes.length > 1 && <Text style={styles.onwards}>onwards</Text>}
                      </View>

                      <Pressable
                        onPress={() => navigation.navigate('ProductDetail', { id: product._id })}
                        style={({ pressed }) => [styles.viewBtn, pressed && styles.pressed]}
                      >
                        <ShoppingBag size={12} color="#fff" />
                        <Text style={styles.viewBtnText}>View</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                </Reveal>
              );
            })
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
  page: { flex: 1, backgroundColor: '#EFF6FF' },
  blob: { position: 'absolute', borderRadius: 999 },
  blob1: {
    width: 300,
    height: 300,
    top: -110,
    left: -100,
    backgroundColor: 'rgba(37,99,235,0.14)',
  },
  blob2: {
    width: 280,
    height: 280,
    bottom: -90,
    right: -90,
    backgroundColor: 'rgba(59,130,246,0.12)',
  },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, paddingHorizontal: H_PADDING, paddingTop: 20, paddingBottom: 24, gap: 14 },

  headerBlock: { gap: 10 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: BLUE_DARK,
  },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  pageTitle: { flex: 1, fontSize: 24, fontWeight: '900', color: '#111827', letterSpacing: -0.4 },
  countText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },

  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: BLUE,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  filterLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280' },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  chipActive: { backgroundColor: BLUE, borderColor: BLUE },
  chipText: { fontSize: 12, fontWeight: '700', color: '#4B5563', textTransform: 'capitalize' },
  chipTextActive: { color: '#fff' },
  chipTag: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  chipTagText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },
  chipClear: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  chipClearText: { fontSize: 12, fontWeight: '700', color: '#EF4444' },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: { flex: 1, fontSize: 13, color: '#DC2626' },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  retryText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },

  emptyCard: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 52,
    paddingHorizontal: 20,
    gap: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  emptyIconChip: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  emptyText: { fontSize: 14, fontWeight: '500', color: '#6B7280', textAlign: 'center' },
  clearLink: { fontSize: 12, fontWeight: '700', color: BLUE_DARK, marginTop: 2 },

  productCard: {
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    overflow: 'hidden',
    shadowColor: BLUE,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  cardOut: { opacity: 0.78 },
  cardPressed: { transform: [{ scale: 0.98 }] },
  imageBox: {
    aspectRatio: 1,
    backgroundColor: '#EFF6FF',
    overflow: 'hidden',
  },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  oosOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassBadge: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  oosText: { fontSize: 10, fontWeight: '800', color: '#1F2937', letterSpacing: 0.5 },
  catBadge: { position: 'absolute', top: 8, left: 8 },
  catBadgeText: { fontSize: 10, fontWeight: '700', color: '#374151', textTransform: 'capitalize' },
  lowStockBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(245,158,11,0.92)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  lowStockText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  sizesBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sizesBadgeText: { fontSize: 10, fontWeight: '700', color: '#374151' },

  cardInfo: { padding: 11, gap: 7 },
  productName: { fontSize: 13, fontWeight: '700', color: '#1F2937', lineHeight: 18, minHeight: 36 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  price: { fontSize: 15, fontWeight: '900', color: BLUE_DARK },
  onwards: { fontSize: 10, color: '#9CA3AF' },

  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: BLUE,
    marginTop: 2,
  },
  viewBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
