// src/admin/Products.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  AlertCircle,
  ArrowUpDown,
  ChevronDown,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { queryClient } from '@/api/queryClient';
import Pulse from '@/components/Pulse';
import ConfirmModal from './ConfirmModal';
import ProductBuyersModal from './ProductBuyersModal';
import ProductCard from './ProductCard';
import ProductDetailSheet from './ProductDetailSheet';
import ProductModal from './ProductModal';
import StockModal from './StockModal';
import { COLORS, getCategory, getMinPrice, getStockStatus, titleCase } from './productUtils';

const GAP = 10;
const MIN_CARD_WIDTH = 330;

const STATUS_FILTERS = [
  { key: 'all', label: 'All', color: COLORS.primary, test: () => true },
  { key: 'low', label: 'Low stock', color: COLORS.warn, test: p => getStockStatus(p).lowStock },
  { key: 'out', label: 'Out of stock', color: COLORS.danger, test: p => getStockStatus(p).outOfStock },
  { key: 'hidden', label: 'Hidden', color: COLORS.body, test: p => !p.isAvailable },
];

const byName = (a, b) => String(a.name).localeCompare(String(b.name));
const SORTS = [
  { label: 'Name', compare: byName },
  { label: 'Lowest stock', compare: (a, b) => getStockStatus(a).total - getStockStatus(b).total || byName(a, b) },
  { label: 'Price', compare: (a, b) => (getMinPrice(a) ?? 0) - (getMinPrice(b) ?? 0) || byName(a, b) },
];

// Uniforms stay first, the rest are alphabetical.
const compareCategories = (a, b) =>
  Number(b.includes('uniform')) - Number(a.includes('uniform')) || a.localeCompare(b);

export default function Products({ showToast, onStatsChange }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [query, setQuery] = useState('');
  const [statusKey, setStatusKey] = useState('all');
  const [category, setCategory] = useState('all');
  const [sortIndex, setSortIndex] = useState(0);
  const [collapsed, setCollapsed] = useState({});
  const [width, setWidth] = useState(0);
  const [busyId, setBusyId] = useState(null);
  // One sheet at a time: { type: 'detail' | 'add' | 'edit' | 'stock' | 'buyers' | 'delete', id }
  const [sheet, setSheet] = useState(null);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const fetchProducts = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await API.get('/api/v1/products', { params: { limit: 500 } });
      setProducts(res.data.data || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      showToast('Failed to fetch products', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const notifyChange = useCallback(() => {
    onStatsChange?.();
    queryClient.invalidateQueries({ queryKey: ['products'] });
  }, [onStatsChange]);

  const handleProductSaved = useCallback(() => {
    fetchProducts();
    notifyChange();
  }, [fetchProducts, notifyChange]);

  const handleToggle = useCallback(
    async product => {
      setBusyId(product._id);
      try {
        const res = await API.patch(`/api/v1/products/${product._id}/toggle-availability`);
        const { isAvailable } = res.data.data;
        setProducts(prev => prev.map(p => (p._id === product._id ? { ...p, isAvailable } : p)));
        notifyChange();
        showToast(isAvailable ? 'Product is now visible' : 'Product hidden', 'success');
      } catch (err) {
        showToast(getErrorMessage(err, 'Failed to change visibility'), 'error');
      } finally {
        setBusyId(null);
      }
    },
    [notifyChange, showToast],
  );

  const handleDelete = async id => {
    setSheet(null);
    setBusyId(id);
    try {
      await API.delete(`/api/v1/products/${id}`);
      setProducts(prev => prev.filter(p => p._id !== id));
      notifyChange();
      showToast('Product deleted', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to delete product'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openDetail = useCallback(p => setSheet({ type: 'detail', id: p._id }), []);
  const openStock = useCallback(p => setSheet({ type: 'stock', id: p._id }), []);
  const closeSheet = useCallback(() => setSheet(null), []);

  // iOS cannot present a modal while another is still closing, so wait briefly.
  const switchSheet = next => {
    setSheet(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSheet(next), Platform.OS === 'ios' ? 350 : 0);
  };

  const categories = useMemo(
    () => [...new Set(products.map(getCategory))].sort(compareCategories),
    [products],
  );
  const activeCategory = categories.includes(category) ? category : 'all';

  // Search and category first, so the status counts match what a tap will show.
  const scoped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      p =>
        (activeCategory === 'all' || getCategory(p) === activeCategory) &&
        (!q || `${p.name} ${getCategory(p)}`.toLowerCase().includes(q)),
    );
  }, [products, query, activeCategory]);

  const statusFilter = STATUS_FILTERS.find(f => f.key === statusKey);

  const sections = useMemo(() => {
    const list = scoped.filter(statusFilter.test).sort(SORTS[sortIndex].compare);
    return categories
      .map(name => ({ name, items: list.filter(p => getCategory(p) === name) }))
      .filter(section => section.items.length > 0);
  }, [scoped, statusFilter, sortIndex, categories]);

  const columns = Math.max(1, Math.floor((width + GAP) / (MIN_CARD_WIDTH + GAP)));
  const cardStyle = columns > 1 ? { width: Math.floor((width - GAP * (columns - 1)) / columns) } : null;

  const selected = products.find(p => p._id === sheet?.id);
  const hasFilters = query || statusKey !== 'all' || activeCategory !== 'all';

  if (loading) {
    return (
      <View style={styles.gap}>
        {[1, 2, 3, 4].map(i => (
          <Pulse key={i} style={styles.skeleton} />
        ))}
      </View>
    );
  }

  if (loadError && products.length === 0) {
    return (
      <View style={styles.stateBox} accessibilityRole="alert">
        <AlertCircle size={28} color={COLORS.danger} />
        <Text style={styles.stateTitle}>Could not load products</Text>
        <Pressable
          onPress={() => {
            setLoading(true);
            fetchProducts();
          }}
          style={styles.primaryBtn}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.gap} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.row}>
        <View style={styles.searchBox}>
          <Search size={17} color={COLORS.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${products.length} products`}
            placeholderTextColor={COLORS.faint}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.searchInput}
          />
          {!!query && (
            <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityLabel="Clear search">
              <X size={16} color={COLORS.muted} />
            </Pressable>
          )}
        </View>
        <Pressable onPress={() => setSheet({ type: 'add' })} style={styles.primaryBtn} accessibilityRole="button" accessibilityLabel="Add product">
          <Plus size={17} color="#FFFFFF" />
          <Text style={styles.primaryText}>Add</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {STATUS_FILTERS.map(filter => {
          const active = statusKey === filter.key;
          return (
            <Pressable
              key={filter.key}
              onPress={() => setStatusKey(filter.key)}
              style={[styles.statusChip, active && { borderColor: filter.color, backgroundColor: COLORS.subtle }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.statusCount, { color: filter.color }]}>
                {scoped.filter(filter.test).length}
              </Text>
              <Text style={styles.chipText}>{filter.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {categories.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {['all', ...categories].map(name => {
            const active = activeCategory === name;
            return (
              <Pressable
                key={name}
                onPress={() => setCategory(name)}
                style={[styles.categoryChip, active && styles.categoryActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.categoryActiveText]}>
                  {name === 'all' ? 'All categories' : titleCase(name)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.toolbar}>
        <Pressable onPress={() => setSortIndex(i => (i + 1) % SORTS.length)} style={styles.toolBtn} accessibilityRole="button" accessibilityHint="Changes the sort order">
          <ArrowUpDown size={14} color={COLORS.muted} />
          <Text style={styles.toolText}>Sort: {SORTS[sortIndex].label}</Text>
        </Pressable>
        <Pressable onPress={fetchProducts} disabled={refreshing} style={styles.toolBtn} accessibilityRole="button">
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.muted} />
          ) : (
            <RefreshCw size={14} color={COLORS.muted} />
          )}
          <Text style={styles.toolText}>Refresh</Text>
        </Pressable>
      </View>

      {sections.length === 0 ? (
        <View style={styles.stateBox}>
          <Package size={32} color={COLORS.faint} />
          <Text style={styles.stateTitle}>
            {products.length === 0 ? 'No products yet' : 'No matching products'}
          </Text>
          {hasFilters ? (
            <Pressable
              onPress={() => {
                setQuery('');
                setStatusKey('all');
                setCategory('all');
              }}
              style={styles.toolBtn}
              accessibilityRole="button"
            >
              <Text style={styles.link}>Clear filters</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        sections.map(section => {
          // Searching or filtering always opens sections, so no match stays hidden.
          const closed = !hasFilters && !!collapsed[section.name];
          return (
            <View key={section.name} style={styles.gap}>
              <Pressable
                onPress={() => setCollapsed(prev => ({ ...prev, [section.name]: !prev[section.name] }))}
                disabled={!!hasFilters}
                style={styles.sectionHeader}
                accessibilityRole="button"
                accessibilityState={{ expanded: !closed }}
              >
                <Text style={styles.sectionTitle}>{titleCase(section.name)}</Text>
                <Text style={styles.sectionCount}>{section.items.length}</Text>
                <View style={styles.divider} />
                {!hasFilters && (
                  <ChevronDown size={16} color={COLORS.faint} style={closed ? styles.rotated : undefined} />
                )}
              </Pressable>
              {!closed && (
                <View style={styles.grid}>
                  {section.items.map(product => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      busy={busyId === product._id}
                      onOpen={openDetail}
                      onStock={openStock}
                      onToggle={handleToggle}
                      style={cardStyle || styles.fullWidth}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })
      )}

      {sheet?.type === 'detail' && selected && (
        <ProductDetailSheet
          product={selected}
          busy={busyId === selected._id}
          onClose={closeSheet}
          onToggle={handleToggle}
          onAction={type => switchSheet({ type, id: selected._id })}
        />
      )}
      {(sheet?.type === 'add' || (sheet?.type === 'edit' && selected)) && (
        <ProductModal
          product={sheet.type === 'edit' ? selected : undefined}
          categories={categories.filter(c => c !== 'uncategorized')}
          onClose={closeSheet}
          onSave={handleProductSaved}
          showToast={showToast}
        />
      )}
      {sheet?.type === 'stock' && selected && (
        <StockModal product={selected} onClose={closeSheet} onSave={handleProductSaved} showToast={showToast} />
      )}
      {sheet?.type === 'buyers' && selected && (
        <ProductBuyersModal product={selected} onClose={closeSheet} />
      )}
      {sheet?.type === 'delete' && selected && (
        <ConfirmModal
          message={`Delete "${selected.name}"? This cannot be undone.`}
          onConfirm={() => handleDelete(selected._id)}
          onCancel={closeSheet}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: GAP },
  row: { flexDirection: 'row', gap: 8 },
  skeleton: { height: 86, borderRadius: 18 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 14, color: COLORS.text },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, paddingHorizontal: 18, borderRadius: 999, backgroundColor: COLORS.primary },
  primaryText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  chipsRow: { gap: 8 },
  statusChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  statusCount: { fontSize: 15, fontWeight: '800' },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.body },
  categoryChip: { justifyContent: 'center', minHeight: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: COLORS.chip },
  categoryActive: { backgroundColor: COLORS.primary },
  categoryActiveText: { color: '#FFFFFF' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between' },
  toolBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 4 },
  toolText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  sectionTitle: { flexShrink: 1, fontSize: 15, fontWeight: '800', color: COLORS.text },
  sectionCount: { fontSize: 11, fontWeight: '700', color: COLORS.primary, backgroundColor: COLORS.primarySoft, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.border },
  rotated: { transform: [{ rotate: '-90deg' }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  fullWidth: { width: '100%' },
  stateBox: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  stateTitle: { fontSize: 14, fontWeight: '700', color: COLORS.body },
  link: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
});