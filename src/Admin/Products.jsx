// src/admin/Products.jsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ChevronDown,
  Eye,
  EyeOff,
  Package,
  PackageX,
  Pencil,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
} from 'lucide-react-native';
import API from '@/api/axios';
import Pulse from '@/components/Pulse';
import ConfirmModal from './ConfirmModal';
import ProductModal from './ProductModal';
import StockModal from './StockModal';

const SIZE_LOW_THRESHOLD = 3;
const TOTAL_LOW_THRESHOLD = 5;

const getStockStatus = product => {
  const sizes = product.sizes || [];
  const withStock = sizes.map(s => ({ ...s, stockNum: Number(s.stock) || 0 }));
  const total = withStock.reduce((a, s) => a + s.stockNum, 0);
  const outOfStock = sizes.length === 0 || withStock.every(s => s.stockNum === 0);
  const anySizeCriticallyLow = withStock.some(
    s => s.stockNum > 0 && s.stockNum < SIZE_LOW_THRESHOLD,
  );
  const totalLow = total > 0 && total < TOTAL_LOW_THRESHOLD;
  const lowStock = !outOfStock && (anySizeCriticallyLow || totalLow);
  return { total, outOfStock, lowStock, sizes: withStock };
};

const ProductRowCard = ({
  product,
  expanded,
  onToggle,
  onEdit,
  onStock,
  onToggleAvailability,
  onDelete,
}) => {
  const minPrice = product.sizes?.length
    ? Math.min(...product.sizes.map(s => Number(s.price) || 0))
    : null;
  const maxPrice = product.sizes?.length
    ? Math.max(...product.sizes.map(s => Number(s.price) || 0))
    : null;
  const status = getStockStatus(product);

  return (
    <View style={[styles.productCard, expanded && styles.productCardExpanded]}>
      <Pressable onPress={onToggle} style={styles.cardSummary}>
        <View style={styles.thumbBox}>
          {product.images?.[0] ? (
            <Image source={{ uri: product.images[0] }} style={styles.thumbImg} resizeMode="cover" />
          ) : (
            <View style={styles.thumbFallback}>
              <Package size={18} color="#CBD5E1" />
            </View>
          )}
        </View>

        <View style={styles.flex1}>
          <Text style={styles.productName} numberOfLines={1}>
            {product.name}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.priceRow}>
              <Tag size={11} color="#2563EB" />
              <Text style={styles.priceText}>
                {minPrice === null
                  ? '—'
                  : minPrice === maxPrice
                    ? `₹${minPrice}`
                    : `₹${minPrice}–${maxPrice}`}
              </Text>
            </View>
            <Text style={[styles.stockText, status.outOfStock && { color: '#EF4444' }]}>
              {status.total} in stock
            </Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: product.isAvailable ? '#DCFCE7' : '#FEE2E2' },
              ]}
            >
              <Text
                style={[
                  styles.statusBadgeText,
                  { color: product.isAvailable ? '#15803D' : '#DC2626' },
                ]}
              >
                {product.isAvailable ? 'Active' : 'Hidden'}
              </Text>
            </View>
            {status.outOfStock ? (
              <View style={[styles.statusBadge, { backgroundColor: '#FEE2E2' }]}>
                <PackageX size={10} color="#DC2626" />
                <Text style={[styles.statusBadgeText, { color: '#DC2626' }]}>Out of stock</Text>
              </View>
            ) : status.lowStock ? (
              <View style={[styles.statusBadge, { backgroundColor: '#FEF3C7' }]}>
                <AlertTriangle size={10} color="#B45309" />
                <Text style={[styles.statusBadgeText, { color: '#B45309' }]}>Low stock</Text>
              </View>
            ) : null}
          </View>
        </View>

        <ChevronDown
          size={18}
          color="#9CA3AF"
          style={expanded ? { transform: [{ rotate: '180deg' }] } : undefined}
        />
      </Pressable>

      {expanded && (
        <View style={styles.expandedBody}>
          {(product.images?.length ?? 0) > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imgsStrip}>
              {product.images.map((img, i) => (
                <Image key={i} source={{ uri: img }} style={styles.expandedImg} resizeMode="cover" />
              ))}
            </ScrollView>
          )}

          <View style={styles.catDescBlock}>
            <View style={styles.catPill}>
              <Text style={styles.catPillText}>{product.category}</Text>
            </View>
            {!!product.description && (
              <Text style={styles.descText}>{product.description}</Text>
            )}
          </View>

          {(product.sizes?.length ?? 0) > 0 && (
            <View style={styles.sizeTable}>
              <View style={styles.sizeTableHeader}>
                <Text style={[styles.tableColHead, { flex: 1 }]}>Size</Text>
                <Text style={[styles.tableColHead, { flex: 1 }]}>Price</Text>
                <Text style={[styles.tableColHead, { flex: 1 }]}>Stock</Text>
              </View>
              {status.sizes.map((s, i) => {
                const isOut = s.stockNum === 0;
                const isLow = !isOut && s.stockNum < SIZE_LOW_THRESHOLD;
                return (
                  <View key={i} style={styles.sizeTableRow}>
                    <Text style={[styles.tableCell, { flex: 1, fontWeight: '700' }]}>{s.size}</Text>
                    <Text style={[styles.tableCell, { flex: 1 }]}>₹{s.price}</Text>
                    <Text
                      style={[
                        styles.tableCell,
                        {
                          flex: 1,
                          fontWeight: '700',
                          color: isOut ? '#EF4444' : isLow ? '#D97706' : '#374151',
                        },
                      ]}
                    >
                      {isOut ? 'Out of stock' : isLow ? `${s.stockNum} (low)` : s.stockNum}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          <View style={styles.actionsRow}>
            <Pressable onPress={() => onEdit(product)} style={styles.actionBtn}>
              <Pencil size={11} color="#374151" />
              <Text style={styles.actionBtnText}>Edit</Text>
            </Pressable>
            <Pressable onPress={() => onStock(product)} style={styles.actionBtn}>
              <RefreshCw size={11} color="#374151" />
              <Text style={styles.actionBtnText}>Stock</Text>
            </Pressable>
            <Pressable
              onPress={() => onToggleAvailability(product)}
              style={[
                styles.actionBtn,
                {
                  borderColor: product.isAvailable ? '#FED7AA' : '#BBF7D0',
                },
              ]}
            >
              {product.isAvailable ? (
                <EyeOff size={11} color="#EA580C" />
              ) : (
                <Eye size={11} color="#16A34A" />
              )}
              <Text
                style={[
                  styles.actionBtnText,
                  { color: product.isAvailable ? '#EA580C' : '#16A34A' },
                ]}
              >
                {product.isAvailable ? 'Hide' : 'Show'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onDelete(product._id)}
              style={[styles.actionBtn, { borderColor: '#FECACA' }]}
            >
              <Trash2 size={11} color="#EF4444" />
              <Text style={[styles.actionBtnText, { color: '#EF4444' }]}>Delete</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
};

export default function Products({ showToast }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editProduct, setEditProduct] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [stockProduct, setStockProduct] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [openCategory, setOpenCategory] = useState(null);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/products');
      setProducts(res.data.data || []);
    } catch {
      showToast('Failed to fetch products', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleDelete = async id => {
    try {
      await API.delete(`/api/v1/products/${id}`);
      setProducts(prev => prev.filter(p => p._id !== id));
      showToast('Product deleted', 'success');
    } catch {
      showToast('Failed to delete product', 'error');
    } finally {
      setConfirm(null);
    }
  };

  const handleToggle = async product => {
    try {
      const res = await API.patch(`/api/v1/products/${product._id}/toggle-availability`);
      setProducts(prev =>
        prev.map(p =>
          p._id === product._id ? { ...p, isAvailable: res.data.data.isAvailable } : p,
        ),
      );
      showToast(`Product ${res.data.data.isAvailable ? 'enabled' : 'disabled'}`, 'success');
    } catch {
      showToast('Failed to toggle availability', 'error');
    }
  };

  const toggleExpanded = id => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const grouped = products.reduce((acc, p) => {
    const cat = p.category?.trim() || 'Uncategorized';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {});
  const categories = Object.keys(grouped).sort((a, b) => a.localeCompare(b));

  useEffect(() => {
    if (openCategory === null && categories.length > 0) {
      const uniformCat = categories.find(c => c.toLowerCase().includes('uniform'));
      setOpenCategory(uniformCat || categories[0]);
    }
  }, [categories, openCategory]);

  const outOfStockProducts = [];
  const lowStockProducts = [];
  products.forEach(p => {
    const status = getStockStatus(p);
    if (status.outOfStock) outOfStockProducts.push(p);
    else if (status.lowStock) lowStockProducts.push(p);
  });

  const jumpToProduct = product => {
    setOpenCategory(product.category?.trim() || 'Uncategorized');
    setExpandedIds(prev => new Set(prev).add(product._id));
  };

  if (loading) {
    return (
      <View style={styles.sectionGap}>
        {[1, 2, 3].map(i => (
          <Pulse key={i} style={{ height: 76, borderRadius: 18 }} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.sectionGap}>
      <View style={styles.topRow}>
        <Text style={styles.countText}>{products.length} products</Text>
        <Pressable onPress={() => setShowAddModal(true)} style={styles.addBtn}>
          <Plus size={15} color="#fff" />
          <Text style={styles.addBtnText}>Add Product</Text>
        </Pressable>
      </View>

      {(outOfStockProducts.length > 0 || lowStockProducts.length > 0) && (
        <View style={styles.alertsWrap}>
          <View style={styles.alertsSummary}>
            <View style={styles.alertAmberCard}>
              <View style={styles.alertAmberChip}>
                <AlertTriangle size={16} color="#B45309" />
              </View>
              <View>
                <Text style={styles.alertAmberNum}>{lowStockProducts.length}</Text>
                <Text style={styles.alertAmberLabel}>Low stock</Text>
              </View>
            </View>
            <View style={styles.alertRedCard}>
              <View style={styles.alertRedChip}>
                <PackageX size={16} color="#B91C1C" />
              </View>
              <View>
                <Text style={styles.alertRedNum}>{outOfStockProducts.length}</Text>
                <Text style={styles.alertRedLabel}>Out of stock</Text>
              </View>
            </View>
          </View>

          <View style={styles.alertsList}>
            {[...outOfStockProducts, ...lowStockProducts].map((product, idx) => {
              const status = getStockStatus(product);
              return (
                <Pressable
                  key={product._id}
                  onPress={() => jumpToProduct(product)}
                  style={[styles.alertListRow, idx > 0 && styles.alertRowBorder]}
                >
                  <View style={styles.alertRowThumb}>
                    {product.images?.[0] ? (
                      <Image source={{ uri: product.images[0] }} style={styles.thumbImg} />
                    ) : (
                      <Package size={14} color="#CBD5E1" />
                    )}
                  </View>
                  <Text style={styles.alertRowName} numberOfLines={1}>
                    {product.name}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: status.outOfStock ? '#FEE2E2' : '#FEF3C7' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: status.outOfStock ? '#DC2626' : '#B45309' },
                      ]}
                    >
                      {status.outOfStock ? 'Out of stock' : `${status.total} left`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {products.length === 0 ? (
        <View style={styles.emptyCard}>
          <Package size={32} color="#CBD5E1" />
          <Text style={styles.emptyText}>No products yet</Text>
        </View>
      ) : (
        <View style={styles.sectionGap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catTabsRow}
          >
            {categories.map(category => {
              const isActive = openCategory === category;
              return (
                <Pressable
                  key={category}
                  onPress={() => setOpenCategory(category)}
                  style={[styles.catTab, isActive && styles.catTabActive]}
                >
                  <Text style={[styles.catTabText, isActive && { color: '#fff' }]}>
                    {category}
                  </Text>
                  <View
                    style={[
                      styles.catTabCount,
                      { backgroundColor: isActive ? 'rgba(255,255,255,0.25)' : '#EFF6FF' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.catTabCountText,
                        { color: isActive ? '#fff' : '#6B7280' },
                      ]}
                    >
                      {grouped[category].length}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {openCategory && grouped[openCategory] && (
            <View style={styles.sectionGap}>
              {grouped[openCategory].map(product => (
                <ProductRowCard
                  key={product._id}
                  product={product}
                  expanded={expandedIds.has(product._id)}
                  onToggle={() => toggleExpanded(product._id)}
                  onEdit={setEditProduct}
                  onStock={setStockProduct}
                  onToggleAvailability={handleToggle}
                  onDelete={setConfirm}
                />
              ))}
            </View>
          )}
        </View>
      )}

      {showAddModal && (
        <ProductModal
          onClose={() => setShowAddModal(false)}
          onSave={fetchProducts}
          showToast={showToast}
        />
      )}
      {editProduct && (
        <ProductModal
          product={editProduct}
          onClose={() => setEditProduct(null)}
          onSave={fetchProducts}
          showToast={showToast}
        />
      )}
      {stockProduct && (
        <StockModal
          product={stockProduct}
          onClose={() => setStockProduct(null)}
          onSave={fetchProducts}
          showToast={showToast}
        />
      )}
      {confirm && (
        <ConfirmModal
          message="Delete this product? This cannot be undone."
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  sectionGap: { gap: 12 },

  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  countText: { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#2563EB',
  },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },

  alertsWrap: { gap: 10 },
  alertsSummary: { flexDirection: 'row', gap: 10 },
  alertAmberCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  alertAmberChip: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(252,211,77,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertAmberNum: { fontSize: 18, fontWeight: '900', color: '#B45309' },
  alertAmberLabel: { fontSize: 11, fontWeight: '600', color: '#D97706' },

  alertRedCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  alertRedChip: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(252,165,165,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertRedNum: { fontSize: 18, fontWeight: '900', color: '#B91C1C' },
  alertRedLabel: { fontSize: 11, fontWeight: '600', color: '#DC2626' },

  alertsList: {
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    overflow: 'hidden',
  },
  alertListRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  alertRowBorder: { borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  alertRowThumb: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertRowName: { flex: 1, fontSize: 13, fontWeight: '600', color: '#374151' },

  catTabsRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  catTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  catTabActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  catTabText: { fontSize: 12, fontWeight: '800', color: '#6B7280', textTransform: 'uppercase' },
  catTabCount: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  catTabCountText: { fontSize: 10, fontWeight: '700' },

  productCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    overflow: 'hidden',
  },
  productCardExpanded: { borderColor: '#BFDBFE' },
  cardSummary: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  thumbBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  productName: { fontSize: 15, fontWeight: '800', color: '#111827' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  priceText: { fontSize: 12, fontWeight: '800', color: '#2563EB' },
  stockText: { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700' },

  expandedBody: { padding: 14, borderTopWidth: 1, borderTopColor: '#EEF2F8', gap: 12 },
  imgsStrip: { gap: 8 },
  expandedImg: { width: 64, height: 64, borderRadius: 12 },
  catDescBlock: { gap: 6 },
  catPill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: '#EFF6FF' },
  catPillText: { fontSize: 11, fontWeight: '700', color: '#1D4ED8', textTransform: 'uppercase' },
  descText: { fontSize: 13, color: '#6B7280', lineHeight: 19 },

  sizeTable: { borderRadius: 12, backgroundColor: '#F8FAFF', borderWidth: 1, borderColor: '#E5EDFB', overflow: 'hidden' },
  sizeTableHeader: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#EFF6FF' },
  tableColHead: { fontSize: 11, fontWeight: '700', color: '#6B7280', textTransform: 'uppercase' },
  sizeTableRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  tableCell: { fontSize: 13, color: '#4B5563' },

  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  actionBtnText: { fontSize: 12, fontWeight: '600', color: '#374151' },

  emptyCard: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  emptyText: { fontSize: 13, color: '#9CA3AF' },
});
