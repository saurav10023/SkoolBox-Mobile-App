// src/admin/ProductBuyersModal.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Mail,
  Phone,
  RefreshCw,
  ShoppingBag,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Pulse from '@/components/Pulse';

const ORDER_STATUS_STYLES = {
  placed: { bg: '#EFF6FF', text: '#2563EB' },
  processing: { bg: '#FEF3C7', text: '#B45309' },
  shipped: { bg: '#F3E8FF', text: '#7E22CE' },
  delivered: { bg: '#DCFCE7', text: '#15803D' },
  cancelled: { bg: '#FEE2E2', text: '#B91C1C' },
};

const PAYMENT_STATUS_STYLES = {
  pending: { bg: '#FEF3C7', text: '#B45309' },
  paid: { bg: '#DCFCE7', text: '#15803D' },
  failed: { bg: '#FEE2E2', text: '#B91C1C' },
  refund_initiated: { bg: '#E0F2FE', text: '#0369A1' },
  refund_completed: { bg: '#F1F5F9', text: '#475569' },
};

const FALLBACK_BADGE_STYLE = {
  bg: '#F1F5F9',
  text: '#475569',
};

const formatDate = value => {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatAmount = value => {
  const numeric = Number(value) || 0;
  return `₹${numeric.toLocaleString('en-IN')}`;
};

const formatStatusLabel = value => {
  if (!value) {
    return 'Unknown';
  }
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
};

export default function ProductBuyersModal({ product, onClose }) {
  const insets = useSafeAreaInsets();
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSize, setSelectedSize] = useState('All');

  const productId = product?._id;

  const fetchSelloutTrack = useCallback(async () => {
    if (!productId) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await API.get(`/api/v1/admin/products/${productId}/sellout-track`);
      setBuyers(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load buyers history'));
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    setSelectedSize('All');
    setBuyers([]);
    fetchSelloutTrack();
  }, [fetchSelloutTrack]);

  const distinctSizes = useMemo(() => {
    const sizeSet = new Set();
    buyers.forEach(item => {
      if (item?.size) {
        sizeSet.add(String(item.size));
      }
    });
    return ['All', ...Array.from(sizeSet)];
  }, [buyers]);

  const filteredBuyers = useMemo(() => {
    if (selectedSize === 'All') {
      return buyers;
    }
    return buyers.filter(item => String(item?.size || '') === selectedSize);
  }, [buyers, selectedSize]);

  const stats = useMemo(() => {
    let totalUnits = 0;
    let totalRevenue = 0;
    filteredBuyers.forEach(item => {
      const qty = Number(item?.quantity) || 0;
      const price = Number(item?.price) || 0;
      totalUnits += qty;
      totalRevenue += qty * price;
    });
    return {
      totalUnits,
      totalRevenue,
      totalOrders: filteredBuyers.length,
    };
  }, [filteredBuyers]);

  if (!product) {
    return null;
  }

  return (
    <Modal
      visible={!!product}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropDismiss} onPress={onClose} accessible={false} />
        <View
          style={[
            styles.sheet,
            { marginTop: insets.top + 16, paddingBottom: insets.bottom },
          ]}
        >
          <View style={styles.handleBar} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerImageBox}>
                {product.images?.[0] ? (
                  <Image source={{ uri: product.images[0] }} style={styles.headerImage} />
                ) : (
                  <ShoppingBag size={20} color="#2563EB" />
                )}
              </View>
              <View style={styles.headerTextWrap}>
                <Text style={styles.title} numberOfLines={2}>
                  {product.name || 'Product buyers'}
                </Text>
                <Text style={styles.subtitle}>Buyers and sales history</Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              <Pressable
                onPress={fetchSelloutTrack}
                disabled={loading}
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel="Refresh buyers list"
              >
                <RefreshCw size={18} color="#2563EB" />
              </Pressable>
              <Pressable
                onPress={onClose}
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel="Close buyers modal"
              >
                <X size={18} color="#374151" />
              </Pressable>
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{stats.totalUnits}</Text>
              <Text style={styles.statLabel}>Units sold</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(stats.totalRevenue)}</Text>
              <Text style={styles.statLabel}>Revenue</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{stats.totalOrders}</Text>
              <Text style={styles.statLabel}>Purchases</Text>
            </View>
          </View>

          {distinctSizes.length > 2 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sizeFiltersContent}
              style={styles.sizeFiltersRow}
            >
              {distinctSizes.map(size => {
                const active = selectedSize === size;
                return (
                  <Pressable
                    key={size}
                    onPress={() => setSelectedSize(size)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.sizeChip, active && styles.sizeChipActive]}
                  >
                    <Text
                      style={[
                        styles.sizeChipText,
                        active && styles.sizeChipTextActive,
                      ]}
                    >
                      {size === 'All' ? 'All sizes' : `Size ${size}`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <View style={styles.skeletonList}>
                {[0, 1, 2].map(idx => (
                  <View key={idx} style={styles.skeletonCard}>
                    <Pulse style={styles.skeletonTitle} />
                    <Pulse style={styles.skeletonLine} />
                    <Pulse style={styles.skeletonLineShort} />
                  </View>
                ))}
              </View>
            ) : error ? (
              <View style={styles.centerBox}>
                <AlertCircle size={28} color="#DC2626" />
                <Text style={styles.errorTitle}>Could not load buyers</Text>
                <Text style={styles.centerSubtitle}>{error}</Text>
                <Pressable
                  onPress={fetchSelloutTrack}
                  accessibilityRole="button"
                  style={styles.retryBtn}
                >
                  <RefreshCw size={15} color="#FFFFFF" />
                  <Text style={styles.retryBtnText}>Retry</Text>
                </Pressable>
              </View>
            ) : filteredBuyers.length === 0 ? (
              <View style={styles.centerBox}>
                <ShoppingBag size={28} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>No purchases recorded yet</Text>
                <Text style={styles.centerSubtitle}>
                  {selectedSize === 'All'
                    ? 'Orders containing this product will appear here.'
                    : `No orders found for size ${selectedSize}.`}
                </Text>
              </View>
            ) : (
              filteredBuyers.map((item, idx) => {
                const qty = Number(item.quantity) || 0;
                const price = Number(item.price) || 0;
                const subtotal = qty * price;
                const orderBadge =
                  ORDER_STATUS_STYLES[item.orderStatus] || FALLBACK_BADGE_STYLE;
                const paymentBadge =
                  PAYMENT_STATUS_STYLES[item.paymentStatus] || FALLBACK_BADGE_STYLE;

                return (
                  <View
                    key={`${item.orderId || 'order'}-${item.size || 'na'}-${idx}`}
                    style={styles.buyerCard}
                  >
                    <View style={styles.buyerTopRow}>
                      <View style={styles.buyerIdentity}>
                        <View style={styles.nameRow}>
                          <Text style={styles.buyerName} numberOfLines={1}>
                            {item.customerName || 'Customer'}
                          </Text>
                          {item.createdByAdmin ? (
                            <View style={styles.adminTag}>
                              <Text style={styles.adminTagText}>Admin</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.orderMeta}>
                          {item.orderNumber ? `#${item.orderNumber} · ` : ''}
                          {formatDate(item.purchasedAt)}
                        </Text>
                      </View>
                      <Text style={styles.subtotalText}>
                        {formatAmount(subtotal)}
                      </Text>
                    </View>

                    {(item.phoneNumber || item.email) && (
                      <View style={styles.contactRow}>
                        {item.phoneNumber ? (
                          <View style={styles.contactItem}>
                            <Phone size={12} color="#64748B" />
                            <Text style={styles.contactText}>
                              {item.phoneNumber}
                            </Text>
                          </View>
                        ) : null}
                        {item.email ? (
                          <View style={styles.contactItem}>
                            <Mail size={12} color="#64748B" />
                            <Text style={styles.contactText} numberOfLines={1}>
                              {item.email}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    )}

                    <View style={styles.buyerFooterRow}>
                      <View style={styles.itemSpecWrap}>
                        {item.size ? (
                          <View style={styles.specPill}>
                            <Text style={styles.specPillText}>
                              Size {item.size}
                            </Text>
                          </View>
                        ) : null}
                        <Text style={styles.qtyPriceText}>
                          {qty} × {formatAmount(price)}
                        </Text>
                      </View>

                      <View style={styles.statusBadgesRow}>
                        <View
                          style={[styles.statusBadge, { backgroundColor: orderBadge.bg }]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: orderBadge.text },
                            ]}
                          >
                            {formatStatusLabel(item.orderStatus)}
                          </Text>
                        </View>
                        <View
                          style={[styles.statusBadge, { backgroundColor: paymentBadge.bg }]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: paymentBadge.text },
                            ]}
                          >
                            {formatStatusLabel(item.paymentStatus)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerImageBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerImage: { width: '100%', height: '100%' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%' },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    marginTop: 10,
    marginBottom: 8,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, marginRight: 8 },
  headerTextWrap: {
    flex: 1,
  },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },
  subtitle: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  statsRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 16 },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8, borderRadius: 22, backgroundColor: '#EFF6FF' },
  statValue: { fontSize: 17, fontWeight: '800', color: '#111827' },
  statLabel: { fontSize: 11, fontWeight: '600', color: '#6B7280', marginTop: 2 },
  sizeFiltersRow: { flexGrow: 0, flexShrink: 0, marginTop: 12 },
  sizeFiltersContent: { paddingHorizontal: 16, gap: 8 },
  sizeChip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  sizeChipActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#2563EB',
  },
  sizeChipText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  sizeChipTextActive: {
    color: '#2563EB',
  },
  bodyScroll: { flexGrow: 0, flexShrink: 1, marginTop: 12 },
  bodyContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },
  skeletonList: {
    gap: 10,
  },
  skeletonCard: { backgroundColor: '#F8FAFC', borderRadius: 22, padding: 16, gap: 8 },
  skeletonTitle: {
    height: 16,
    width: '55%',
    borderRadius: 6,
  },
  skeletonLine: {
    height: 12,
    width: '80%',
    borderRadius: 6,
  },
  skeletonLineShort: {
    height: 12,
    width: '40%',
    borderRadius: 6,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 16,
    gap: 8,
  },
  errorTitle: { fontSize: 14, fontWeight: '700', color: '#B91C1C' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
  centerSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  retryBtn: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: '#2563EB' },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  buyerCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', borderRadius: 22, padding: 14, gap: 10 },
  buyerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  buyerIdentity: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buyerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  adminTag: { backgroundColor: '#F1F5F9', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  adminTagText: { fontSize: 11, fontWeight: '700', color: '#374151' },
  orderMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  subtotalText: { fontSize: 17, fontWeight: '800', color: '#111827' },
  contactRow: { gap: 6 },
  contactItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contactText: {
    fontSize: 12,
    color: '#475569',
    flexShrink: 1,
  },
  buyerFooterRow: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  itemSpecWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  specPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  specPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  qtyPriceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  statusBadgesRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  statusBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});