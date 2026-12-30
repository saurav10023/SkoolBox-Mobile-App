// src/screens/CatalogScreen.jsx  (React Query + MMKV cache + virtualized FlatList grid)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowUpDown,
  Check,
  Filter,
  PackageX,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import storage from '@/utils/storage';
import Footer from '@/components/Footer';
import ProductCard, { SkeletonCard } from '@/components/ProductCard';

const CATEGORIES = ['all', 'uniform', 'bag', 'stationery', 'socks'];
const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest' },
  { id: 'priceAsc', label: 'Price: Low–High' },
  { id: 'priceDesc', label: 'Price: High–Low' },
  { id: 'oldest', label: 'Oldest' },
];
const DEFAULT_SIZE_SUGGESTIONS = ['S', 'M', 'L', 'XL', '28', '30', '32', '34'];
const BLUE = '#2563EB';
const H_PADDING = 16;
const GAP = 12;
const EMPTY_LIST = [];

export default function CatalogScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();

  const activeCategory = route.params?.category || 'all';
  const searchTerm = route.params?.search?.trim() || '';

  const [sizeFilter, setSizeFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [manualError, setManualError] = useState('');

  // Draft values for the bottom-sheet filter modal
  const [draftSize, setDraftSize] = useState('');
  const [draftMinPrice, setDraftMinPrice] = useState('');
  const [draftMaxPrice, setDraftMaxPrice] = useState('');
  const [draftInStock, setDraftInStock] = useState(false);
  const [draftSort, setDraftSort] = useState('newest');

  const cols = screenW >= 1024 ? 4 : screenW >= 700 ? 3 : 2;
  const cardW = Math.floor((screenW - H_PADDING * 2 - GAP * (cols - 1)) / cols);

  const listRef = useRef(null);

  const usesFilterEndpoint =
    !!searchTerm ||
    !!sizeFilter.trim() ||
    !!minPrice.trim() ||
    !!maxPrice.trim() ||
    inStockOnly ||
    sortBy !== 'newest';

  const defaultCacheKey = !usesFilterEndpoint ? `products:catalog:${activeCategory}` : null;
  const cachedEntry = useMemo(
    () => (defaultCacheKey ? storage.getCachedQuery(defaultCacheKey) : undefined),
    [defaultCacheKey],
  );

  const query = useQuery({
    queryKey: [
      'products',
      'catalog',
      activeCategory,
      searchTerm,
      sizeFilter.trim(),
      minPrice.trim(),
      maxPrice.trim(),
      inStockOnly,
      sortBy,
    ],
    queryFn: async () => {
      if (usesFilterEndpoint) {
        const params = { isAvailable: 'true', limit: 100 };
        if (searchTerm) params.name = searchTerm;
        if (activeCategory !== 'all') params.category = activeCategory;
        if (sizeFilter.trim()) params.size = sizeFilter.trim();
        if (minPrice.trim()) params.minPrice = minPrice.trim();
        if (maxPrice.trim()) params.maxPrice = maxPrice.trim();
        if (inStockOnly) params.inStock = 'true';
        if (sortBy && sortBy !== 'newest') params.sort = sortBy;
        const res = await API.get('/api/v1/products/filter', { params });
        return res.data?.data?.products || [];
      }

      const params = { available: 'true' };
      if (activeCategory !== 'all') params.category = activeCategory;
      const res = await API.get('/api/v1/products', { params });
      const list = res.data?.data || [];
      if (defaultCacheKey) {
        storage.setCachedQuery(defaultCacheKey, list);
      }
      return list;
    },
    initialData: cachedEntry?.data,
    initialDataUpdatedAt: cachedEntry?.updatedAt ?? 0,
  });

  const products = query.data ?? EMPTY_LIST;
  const hasProducts = products.length > 0;
  const loading = query.isPending && !hasProducts;
  const error =
    manualError ||
    (!hasProducts && query.isError ? getErrorMessage(query.error, 'Failed to load products') : '');

  const isErrorRef = useRef(false);
  isErrorRef.current = query.isError;

  useFocusEffect(
    useCallback(() => {
      if (isErrorRef.current) {
        query.refetch();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query.refetch]),
  );

  // Reset scroll offset when category or search query changes
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [activeCategory, searchTerm]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setManualError('');
    try {
      const res = await query.refetch();
      if (res.isError) {
        setManualError(getErrorMessage(res.error, 'Failed to load products'));
      }
    } finally {
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.refetch]);

  const sizeSuggestions = useMemo(() => {
    const found = new Set();
    products.forEach(p => {
      (p.sizes || []).forEach(s => {
        if (s?.size) found.add(String(s.size).trim());
      });
    });
    if (found.size === 0) return DEFAULT_SIZE_SUGGESTIONS;
    return Array.from(found).slice(0, 14);
  }, [products]);

  const openFilterSheet = useCallback(() => {
    setDraftSize(sizeFilter);
    setDraftMinPrice(minPrice);
    setDraftMaxPrice(maxPrice);
    setDraftInStock(inStockOnly);
    setDraftSort(sortBy);
    setShowFilters(true);
  }, [sizeFilter, minPrice, maxPrice, inStockOnly, sortBy]);

  const applyFilters = useCallback(() => {
    let min = draftMinPrice.replace(/\D/g, '');
    let max = draftMaxPrice.replace(/\D/g, '');
    if (min && max && Number(min) > Number(max)) {
      [min, max] = [max, min];
    }
    setSizeFilter(draftSize.trim());
    setMinPrice(min);
    setMaxPrice(max);
    setInStockOnly(draftInStock);
    setSortBy(draftSort);
    setManualError('');
    setShowFilters(false);
  }, [draftSize, draftMinPrice, draftMaxPrice, draftInStock, draftSort]);

  const resetDraftFilters = useCallback(() => {
    setDraftSize('');
    setDraftMinPrice('');
    setDraftMaxPrice('');
    setDraftInStock(false);
    setDraftSort('newest');
  }, []);

  const cycleSort = useCallback(() => {
    const idx = SORT_OPTIONS.findIndex(o => o.id === sortBy);
    const next = SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length];
    setSortBy(next.id);
    setManualError('');
  }, [sortBy]);

  const handleCategoryChange = useCallback(
    category => {
      setManualError('');
      navigation.setParams({ category: category === 'all' ? undefined : category });
    },
    [navigation],
  );

  const clearSearch = useCallback(() => {
    setManualError('');
    navigation.setParams({ search: undefined });
  }, [navigation]);

  const clearAllFilters = useCallback(() => {
    setManualError('');
    setSizeFilter('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setSortBy('newest');
    navigation.setParams({ category: undefined, search: undefined });
  }, [navigation]);

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const extraFilterCount = [
    sizeFilter.trim(),
    minPrice.trim() || maxPrice.trim(),
    inStockOnly,
    sortBy !== 'newest',
  ].filter(Boolean).length;

  const filtered = activeCategory !== 'all' || !!searchTerm || extraFilterCount > 0;
  const activeSortLabel = SORT_OPTIONS.find(o => o.id === sortBy)?.label || 'Newest';
  const title = searchTerm
    ? `Results for "${searchTerm}"`
    : activeCategory === 'all'
      ? 'All products'
      : activeCategory.charAt(0).toUpperCase() + activeCategory.slice(1);

  const skeletonItems = useMemo(
    () => Array.from({ length: cols * 3 }, (_, i) => ({ _skeletonId: i })),
    [cols],
  );

  const listData = loading ? skeletonItems : error && products.length === 0 ? EMPTY_LIST : products;

  const renderItem = useCallback(
    ({ item }) => {
      if (item._skeletonId !== undefined) {
        return <SkeletonCard width={cardW} />;
      }
      return <ProductCard product={item} width={cardW} showSetBadge />;
    },
    [cardW],
  );

  const keyExtractor = useCallback(
    (item, idx) => (item._skeletonId !== undefined ? `skel-${item._skeletonId}` : item._id || String(idx)),
    [],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerWrap}>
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

        {/* ── Quick Sort / Stock / Filter bar ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsRow}
        >
          <Pressable
            onPress={openFilterSheet}
            accessibilityRole="button"
            accessibilityLabel="Open filters"
            style={({ pressed }) => [
              styles.toolPill,
              extraFilterCount > 0 && styles.toolPillActive,
              pressed && styles.pressed,
            ]}
          >
            <SlidersHorizontal
              size={14}
              color={extraFilterCount > 0 ? '#FFFFFF' : '#374151'}
              strokeWidth={2}
            />
            <Text style={[styles.toolText, extraFilterCount > 0 && styles.toolTextActive]}>
              Filters{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setManualError('');
              setInStockOnly(s => !s);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: inStockOnly }}
            style={({ pressed }) => [
              styles.toolPill,
              inStockOnly && styles.toolPillSoft,
              pressed && styles.pressed,
            ]}
          >
            {inStockOnly && <Check size={13} color={BLUE} strokeWidth={2.5} />}
            <Text style={[styles.toolText, inStockOnly && styles.toolTextSoft]}>
              In stock only
            </Text>
          </Pressable>

          <Pressable
            onPress={cycleSort}
            accessibilityRole="button"
            accessibilityLabel={`Sort by ${activeSortLabel}`}
            style={({ pressed }) => [
              styles.toolPill,
              sortBy !== 'newest' && styles.toolPillSoft,
              pressed && styles.pressed,
            ]}
          >
            <ArrowUpDown
              size={13}
              color={sortBy !== 'newest' ? BLUE : '#374151'}
              strokeWidth={2}
            />
            <Text style={[styles.toolText, sortBy !== 'newest' && styles.toolTextSoft]}>
              {activeSortLabel}
            </Text>
          </Pressable>
        </ScrollView>

        {/* ── Active filter pills ── */}
        {filtered && (
          <View style={styles.activeRow}>
            <View style={styles.activeTagsWrap}>
              {!!searchTerm && (
                <Pressable onPress={clearSearch} style={styles.filterTag} accessibilityLabel="Remove search">
                  <Text style={styles.filterTagText} numberOfLines={1}>
                    "{searchTerm}"
                  </Text>
                  <X size={13} color={BLUE} />
                </Pressable>
              )}
              {!!sizeFilter.trim() && (
                <Pressable
                  onPress={() => setSizeFilter('')}
                  style={styles.filterTag}
                  accessibilityLabel="Remove size filter"
                >
                  <Text style={styles.filterTagText}>Size {sizeFilter.trim()}</Text>
                  <X size={13} color={BLUE} />
                </Pressable>
              )}
              {!!(minPrice.trim() || maxPrice.trim()) && (
                <Pressable
                  onPress={() => {
                    setMinPrice('');
                    setMaxPrice('');
                  }}
                  style={styles.filterTag}
                  accessibilityLabel="Remove price filter"
                >
                  <Text style={styles.filterTagText}>
                    {minPrice.trim() && maxPrice.trim()
                      ? `₹${minPrice.trim()}–₹${maxPrice.trim()}`
                      : minPrice.trim()
                        ? `From ₹${minPrice.trim()}`
                        : `Up to ₹${maxPrice.trim()}`}
                  </Text>
                  <X size={13} color={BLUE} />
                </Pressable>
              )}
              {inStockOnly && (
                <Pressable
                  onPress={() => setInStockOnly(false)}
                  style={styles.filterTag}
                  accessibilityLabel="Remove in-stock filter"
                >
                  <Text style={styles.filterTagText}>In stock</Text>
                  <X size={13} color={BLUE} />
                </Pressable>
              )}
              {sortBy !== 'newest' && (
                <Pressable
                  onPress={() => setSortBy('newest')}
                  style={styles.filterTag}
                  accessibilityLabel="Reset sort order"
                >
                  <Text style={styles.filterTagText}>{activeSortLabel}</Text>
                  <X size={13} color={BLUE} />
                </Pressable>
              )}
            </View>
            <Pressable onPress={clearAllFilters} hitSlop={12}>
              <Text style={styles.link}>Clear all</Text>
            </Pressable>
          </View>
        )}

        {/* ── Error ── */}
        {!!error && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <AlertCircle size={16} color="#DC2626" />
            <Text style={styles.errorText}>{error}</Text>
            {!loading && (
              <Pressable onPress={handleRefresh} style={styles.retryBtn}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    ),
    [
      title,
      loading,
      products.length,
      activeCategory,
      handleCategoryChange,
      openFilterSheet,
      extraFilterCount,
      inStockOnly,
      cycleSort,
      activeSortLabel,
      sortBy,
      filtered,
      searchTerm,
      clearSearch,
      sizeFilter,
      minPrice,
      maxPrice,
      clearAllFilters,
      error,
      handleRefresh,
    ],
  );

  const listEmpty = useMemo(() => {
    if (loading || error) return null;
    return (
      <View style={styles.empty}>
        <PackageX size={28} color="#9CA3AF" />
        <Text style={styles.emptyText}>
          No products found
          {searchTerm ? ` for "${searchTerm}"` : ''}
          {activeCategory !== 'all' ? ` in "${activeCategory}"` : ''}
          {sizeFilter.trim() ? ` in size "${sizeFilter.trim()}"` : ''}
        </Text>
        {filtered && (
          <Pressable onPress={clearAllFilters} hitSlop={12}>
            <Text style={styles.link}>View all products</Text>
          </Pressable>
        )}
      </View>
    );
  }, [loading, error, searchTerm, activeCategory, sizeFilter, filtered, clearAllFilters]);

  const listFooter = useMemo(
    () => <Footer variant="compact" onBackToTop={scrollToTop} />,
    [scrollToTop],
  );

  return (
    <View style={styles.page}>
      <FlatList
        ref={listRef}
        key={`catalog-${cols}`}
        data={listData}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        numColumns={cols}
        columnWrapperStyle={cols > 1 ? styles.columnWrapper : undefined}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        ListFooterComponentStyle={styles.footerWrap}
        contentContainerStyle={styles.scrollOuter}
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[BLUE]}
            tintColor={BLUE}
          />
        }
      />

      {/* ── Filters & Sort Modal (lazy-mounted) ── */}
      {showFilters && (
        <Modal
          visible
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setShowFilters(false)}
        >
          <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { marginTop: insets.top + 16 }]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleRow}>
                  <Filter size={15} color={BLUE} />
                  <Text style={styles.modalTitle}>Filter & sort</Text>
                </View>
                <Pressable onPress={() => setShowFilters(false)} hitSlop={14} accessibilityLabel="Close filters">
                  <X size={18} color="#6B7280" />
                </Pressable>
              </View>

              <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled">
                <Text style={styles.filterLabel}>Sort by</Text>
                <View style={styles.optionsWrap}>
                  {SORT_OPTIONS.map(opt => {
                    const active = draftSort === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setDraftSort(opt.id)}
                        style={[styles.optionBtn, active && styles.optionBtnActive]}
                      >
                        <Text style={[styles.optionText, active && styles.optionTextActive]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.filterLabel}>Availability</Text>
                <Pressable
                  onPress={() => setDraftInStock(s => !s)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: draftInStock }}
                  style={styles.stockToggleRow}
                >
                  <View style={[styles.checkbox, draftInStock && styles.checkboxActive]}>
                    {draftInStock && <Check size={12} color="#FFFFFF" strokeWidth={2.5} />}
                  </View>
                  <Text style={styles.stockToggleText}>Show in-stock items only</Text>
                </Pressable>

                <Text style={styles.filterLabel}>Size</Text>
                <View style={styles.optionsWrap}>
                  <Pressable
                    onPress={() => setDraftSize('')}
                    style={[styles.optionBtn, draftSize.trim() === '' && styles.optionBtnActive]}
                  >
                    <Text style={[styles.optionText, draftSize.trim() === '' && styles.optionTextActive]}>
                      Any size
                    </Text>
                  </Pressable>
                  {sizeSuggestions.map(sz => {
                    const active = draftSize.trim() === sz;
                    return (
                      <Pressable
                        key={sz}
                        onPress={() => setDraftSize(active ? '' : sz)}
                        style={[styles.optionBtn, active && styles.optionBtnActive]}
                      >
                        <Text style={[styles.optionText, active && styles.optionTextActive]}>{sz}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={draftSize}
                  onChangeText={setDraftSize}
                  placeholder="Or type exact size (e.g. M, 10, Free)"
                  placeholderTextColor="#9CA3AF"
                  style={styles.input}
                />

                <Text style={styles.filterLabel}>Price range (₹)</Text>
                <View style={styles.priceRow}>
                  <View style={styles.flex1}>
                    <TextInput
                      value={draftMinPrice}
                      onChangeText={t => setDraftMinPrice(t.replace(/\D/g, ''))}
                      keyboardType="number-pad"
                      placeholder="Min ₹"
                      placeholderTextColor="#9CA3AF"
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.flex1}>
                    <TextInput
                      value={draftMaxPrice}
                      onChangeText={t => setDraftMaxPrice(t.replace(/\D/g, ''))}
                      keyboardType="number-pad"
                      placeholder="Max ₹"
                      placeholderTextColor="#9CA3AF"
                      style={styles.input}
                    />
                  </View>
                </View>
              </ScrollView>

              <View style={[styles.modalFooter, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
                <Pressable onPress={resetDraftFilters} style={styles.modalClearBtn}>
                  <Text style={styles.modalClearText}>Reset</Text>
                </Pressable>
                <Pressable onPress={applyFilters} style={styles.modalApplyBtn}>
                  <Text style={styles.modalApplyText}>Apply</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollOuter: { flexGrow: 1 },
  headerWrap: { padding: H_PADDING, gap: GAP },
  columnWrapper: { paddingHorizontal: H_PADDING, gap: GAP, marginBottom: GAP },
  footerWrap: { marginTop: 'auto' },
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

  toolPill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  toolPillActive: { backgroundColor: BLUE, borderColor: BLUE },
  toolPillSoft: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  toolText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  toolTextActive: { color: '#FFFFFF' },
  toolTextSoft: { color: BLUE },

  activeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  activeTagsWrap: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filterTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
  },
  filterTagText: { fontSize: 12, fontWeight: '600', color: BLUE },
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

  empty: { width: '100%', alignItems: 'center', paddingVertical: 48, paddingHorizontal: H_PADDING, gap: 10 },
  emptyText: { fontSize: 13, color: '#6B7280', textAlign: 'center' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#111827' },
  modalBody: { padding: 18, gap: 12 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: '#6B7280', marginTop: 2 },
  optionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionBtn: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  optionBtnActive: { backgroundColor: BLUE, borderColor: BLUE },
  optionText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  optionTextActive: { color: '#FFFFFF' },
  stockToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: { backgroundColor: BLUE, borderColor: BLUE },
  stockToggleText: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#1F2937',
  },
  priceRow: { flexDirection: 'row', gap: 10 },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
  },
  modalClearBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
  },
  modalClearText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  modalApplyBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: BLUE,
  },
  modalApplyText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
