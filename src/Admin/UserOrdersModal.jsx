// src/admin/UserOrdersModal.jsx
import React, { useCallback, useEffect, useState } from 'react';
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
  Calendar,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Mail,
  MapPin,
  PackageOpen,
  Phone,
  ShieldCheck,
  Truck,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Pulse from '@/components/Pulse';

const STATUS_STYLES = {
  placed: { bg: '#EFF6FF', text: '#2563EB' },
  processing: { bg: '#FEF3C7', text: '#B45309' },
  shipped: { bg: '#E0E7FF', text: '#4338CA' },
  delivered: { bg: '#DCFCE7', text: '#15803D' },
  cancelled: { bg: '#FEE2E2', text: '#DC2626' },
};

const PAYMENT_STYLES = {
  paid: { bg: '#DCFCE7', text: '#15803D' },
  pending: { bg: '#FEF3C7', text: '#B45309' },
  failed: { bg: '#FEE2E2', text: '#DC2626' },
  refund_initiated: { bg: '#FFEDD5', text: '#C2410C' },
  refund_completed: { bg: '#F3F4F6', text: '#6B7280' },
};

const LIMIT = 10;

const formatDate = d => {
  try {
    return new Date(d).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return new Date(d).toDateString();
  }
};

const formatAmount = amt =>
  `₹${Number(amt || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export default function UserOrdersModal({ user, onClose }) {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const fetchOrders = useCallback(
    async pageNum => {
      setLoading(true);
      setError('');
      try {
        const res = await API.get(
          `/api/v1/admin/users/${user._id}/orders?page=${pageNum}&limit=${LIMIT}`,
        );
        setOrders(res.data.data.orders || []);
        setPagination(res.data.data.pagination || null);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load orders'));
      } finally {
        setLoading(false);
      }
    },
    [user._id],
  );

  useEffect(() => {
    fetchOrders(page);
  }, [page, fetchOrders]);

  const toggleExpand = id => setExpandedId(prev => (prev === id ? null : id));

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { marginTop: insets.top + 16 }]}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <UserIcon size={18} color="#2563EB" />
                </View>
              )}
              <View style={styles.flex1}>
                <Text style={styles.title} numberOfLines={1}>
                  {user.username}'s orders
                </Text>
                <Text style={styles.subtitle}>
                  {pagination
                    ? `${pagination.total} total order${pagination.total !== 1 ? 's' : ''}`
                    : 'Loading…'}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={4} accessibilityLabel="Close">
              <X size={18} color="#4B5563" />
            </Pressable>
          </View>

          {/* Body */}
          <ScrollView
            contentContainerStyle={[
              styles.body,
              !(pagination && pagination.totalPages > 1) && {
                paddingBottom: Math.max(insets.bottom, 16) + 12,
              },
            ]}
          >
            {loading ? (
              <View style={styles.listGap}>
                {[1, 2, 3].map(i => (
                  <Pulse key={i} style={{ height: 86, borderRadius: 16 }} />
                ))}
              </View>
            ) : error ? (
              <View style={styles.centerBox}>
                <AlertCircle size={26} color="#DC2626" />
                <Text style={styles.errorText}>{error}</Text>
                <Pressable onPress={() => fetchOrders(page)} hitSlop={14} accessibilityRole="button">
                  <Text style={styles.retryLink}>Try again</Text>
                </Pressable>
              </View>
            ) : orders.length === 0 ? (
              <View style={styles.centerBox}>
                <PackageOpen size={30} color="#9CA3AF" />
                <Text style={styles.emptyText}>No orders placed yet</Text>
              </View>
            ) : (
              <View style={styles.listGap}>
                {orders.map(order => {
                  const isOpen = expandedId === order._id;
                  const sStyle = STATUS_STYLES[order.orderStatus] || {
                    bg: '#F3F4F6',
                    text: '#6B7280',
                  };
                  const pStyle = PAYMENT_STYLES[order.paymentStatus] || {
                    bg: '#F3F4F6',
                    text: '#6B7280',
                  };

                  return (
                    <View key={order._id} style={styles.orderCard}>
                      <Pressable
                        onPress={() => toggleExpand(order._id)}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        style={styles.orderSummary}
                      >
                        <View style={styles.flex1}>
                          <View style={styles.hashRow}>
                            <Text style={styles.orderNum}>Order #{order.orderNumber || order._id.slice(-6).toUpperCase()}</Text>
                            {order.createdByAdmin && (
                              <View style={styles.adminPill}>
                                <Text style={styles.adminPillText}>Added by admin</Text>
                              </View>
                            )}
                          </View>
                          <View style={styles.dateRow}>
                            <Calendar size={12} color="#9CA3AF" />
                            <Text style={styles.dateText}>{formatDate(order.createdAt)}</Text>
                          </View>
                        </View>

                        <View style={styles.summaryRight}>
                          <View style={[styles.badge, { backgroundColor: sStyle.bg }]}>
                            <Text style={[styles.badgeText, { color: sStyle.text }]}>
                              {order.orderStatus}
                            </Text>
                          </View>
                          <Text style={styles.amount}>{formatAmount(order.totalAmount)}</Text>
                        </View>
                      </Pressable>

                      {isOpen && (
                        <View style={styles.expandedBody}>
                          <View style={styles.payMeta}>
                            <View style={styles.metaLine}>
                              <CreditCard size={13} color="#9CA3AF" />
                              <Text style={styles.metaLabel}>Payment status:</Text>
                              <View style={[styles.badge, { backgroundColor: pStyle.bg }]}>
                                <Text style={[styles.badgeText, { color: pStyle.text }]}>
                                  {order.paymentStatus?.replace('_', ' ')}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.metaLine}>
                              <Wallet size={13} color="#9CA3AF" />
                              <Text style={styles.metaLabel}>Method:</Text>
                              <Text style={styles.metaStrong}>{order.paymentMethod}</Text>
                            </View>
                            {!!order.transactionId && (
                              <View style={styles.metaLine}>
                                <ShieldCheck size={13} color="#9CA3AF" />
                                <Text style={styles.metaLabel}>Transaction ID:</Text>
                                <Text style={styles.monoVal} numberOfLines={1}>
                                  {order.transactionId}
                                </Text>
                              </View>
                            )}
                            {!!order.razorpayPaymentId && (
                              <View style={styles.metaLine}>
                                <ShieldCheck size={13} color="#9CA3AF" />
                                <Text style={styles.metaLabel}>Razorpay ID:</Text>
                                <Text style={styles.monoVal} numberOfLines={1}>
                                  {order.razorpayPaymentId}
                                </Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.insetPanel}>
                            <View style={styles.deliveryHead}>
                              <Truck size={13} color="#4B5563" />
                              <Text style={styles.deliveryTitle}>Delivery details</Text>
                            </View>
                            {!!order.customerName && (
                              <View style={styles.metaLine}>
                                <UserIcon size={12} color="#9CA3AF" />
                                <Text style={styles.deliveryText}>{order.customerName}</Text>
                              </View>
                            )}
                            <View style={styles.metaLine}>
                              <MapPin size={12} color="#9CA3AF" />
                              <Text style={styles.deliveryText}>
                                {order.deliveryAddress}, {order.city}
                                {order.pincode ? ` – ${order.pincode}` : ''}
                              </Text>
                            </View>
                            <View style={styles.metaLine}>
                              <Phone size={12} color="#9CA3AF" />
                              <Text style={styles.deliveryText}>{order.phoneNumber}</Text>
                            </View>
                            {!!order.email && (
                              <View style={styles.metaLine}>
                                <Mail size={12} color="#9CA3AF" />
                                <Text style={styles.deliveryText}>{order.email}</Text>
                              </View>
                            )}
                          </View>

                          <Text style={styles.itemsHead}>
                            Items ({order.orderItems?.length || 0})
                          </Text>
                          {order.orderItems?.map((item, idx) => (
                            <View key={idx} style={styles.itemRow}>
                              {item.product?.images?.[0] ? (
                                <Image
                                  source={{ uri: item.product.images[0] }}
                                  style={styles.itemThumb}
                                />
                              ) : (
                                <View style={[styles.itemThumb, styles.avatarFallback]}>
                                  <PackageOpen size={15} color="#9CA3AF" />
                                </View>
                              )}
                              <View style={styles.flex1}>
                                <Text style={styles.itemName} numberOfLines={1}>
                                  {item.product?.name || 'Product unavailable'}
                                </Text>
                                <Text style={styles.itemSub}>
                                  Size: {item.size} · Qty: {item.quantity}
                                </Text>
                              </View>
                              <Text style={styles.itemPrice}>
                                {formatAmount(item.price * item.quantity)}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {pagination && pagination.totalPages > 1 && (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
              <Pressable
                onPress={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
                style={[styles.pageBtn, (page === 1 || loading) && styles.disabled]}
              >
                <ChevronLeft size={14} color="#4B5563" />
                <Text style={styles.pageBtnText}>Prev</Text>
              </Pressable>
              <Text style={styles.pageInfo}>
                Page {pagination.page} of {pagination.totalPages}
              </Text>
              <Pressable
                onPress={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
                disabled={page === pagination.totalPages || loading}
                style={[
                  styles.pageBtn,
                  (page === pagination.totalPages || loading) && styles.disabled,
                ]}
              >
                <Text style={styles.pageBtnText}>Next</Text>
                <ChevronRight size={14} color="#4B5563" />
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  disabled: { opacity: 0.35 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '88%' },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 999, backgroundColor: '#EFF6FF' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  title: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },
  subtitle: { fontSize: 12, color: '#6B7280' },
  closeBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },

  body: { padding: 16 },
  listGap: { gap: 10 },
  centerBox: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  errorText: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  retryLink: { fontSize: 12, fontWeight: '700', color: '#2563EB', marginTop: 4 },
  emptyText: { fontSize: 13, color: '#9CA3AF' },

  orderCard: { borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', overflow: 'hidden' },
  orderSummary: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, padding: 14 },
  hashRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  orderNum: { fontSize: 14, fontWeight: '800', color: '#111827' },
  adminPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#F1F5F9' },
  adminPillText: { fontSize: 11, fontWeight: '700', color: '#374151' },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  dateText: { fontSize: 11, color: '#6B7280' },
  summaryRight: { alignItems: 'flex-end', gap: 4 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  amount: { fontSize: 17, fontWeight: '800', color: '#111827' },

  expandedBody: { padding: 14, borderTopWidth: 1, borderTopColor: '#EEF2F7', gap: 12 },
  payMeta: { gap: 6 },
  metaLine: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  metaLabel: { fontSize: 12, color: '#6B7280' },
  metaStrong: { fontSize: 12, fontWeight: '700', color: '#374151', textTransform: 'uppercase' },
  monoVal: { fontSize: 11, color: '#374151', flex: 1 },

  insetPanel: { padding: 12, borderRadius: 16, backgroundColor: '#F8FAFC', gap: 6 },
  deliveryHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  deliveryTitle: { fontSize: 12, fontWeight: '700', color: '#374151' },
  deliveryText: { fontSize: 12, color: '#374151', flex: 1 },

  itemsHead: { fontSize: 12, fontWeight: '700', color: '#374151' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: '#F8FAFC' },
  itemThumb: { width: 48, height: 48, borderRadius: 14 },
  itemName: { fontSize: 12, fontWeight: '700', color: '#1F2937' },
  itemSub: { fontSize: 11, color: '#9CA3AF', marginTop: 1 },
  itemPrice: { fontSize: 12, fontWeight: '800', color: '#111827' },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
  },
  pageBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: '#F1F5F9' },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  pageInfo: { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
});