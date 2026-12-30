// src/admin/Orders.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle,
  ChevronDown,
  Clock,
  Filter,
  MapPin,
  Package,
  PackageSearch,
  Pencil,
  Phone,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  UserCog,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Pulse from '@/components/Pulse';
import ConfirmModal from './ConfirmModal';
import { ORDER_STATUSES, PAYMENT_COLORS, STATUS_COLORS } from './constants';

const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refund_initiated', 'refund_completed'];
const label = str => str.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const isOrderSettled = order => {
  if (order.orderStatus === 'delivered') {
    return order.paymentStatus === 'paid';
  }
  if (order.orderStatus === 'cancelled') {
    return !['paid', 'refund_initiated'].includes(order.paymentStatus);
  }
  return false;
};

const firstOrderImage = order =>
  order.orderItems?.find(it => it.product?.images?.[0])?.product?.images?.[0] || null;

export default function Orders({ showToast, onStatsChange }) {
  const insets = useSafeAreaInsets();
  const [activeOrders, setActiveOrders] = useState([]);
  const [completedOrders, setCompletedOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [updatingPaymentId, setUpdatingPaymentId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [view, setView] = useState('active');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [editingIds, setEditingIds] = useState(() => new Set());
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [confirmAction, setConfirmAction] = useState(null);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [searchTotalPages, setSearchTotalPages] = useState(1);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [visibleCount, setVisibleCount] = useState(25);
  const searchIdRef = useRef(0);

  const activeFilterCount = [statusFilter, paymentFilter, startDate, endDate].filter(Boolean).length;
  const isSearchMode = searchQuery.trim().length > 0 || activeFilterCount > 0;

  const fetchOrders = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/orders/admin/grouped', {
        params: { limit: 1000 },
      });
      setActiveOrders(res.data.data.active || []);
      setCompletedOrders(res.data.data.completed || []);
      setLoadError(false);
    } catch {
      setLoadError(true);
      showToast('Failed to fetch orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    setVisibleCount(25);
  }, [view, sourceFilter]);

  const runSearch = useCallback(async () => {
    const requestId = ++searchIdRef.current;
    try {
      const res = await API.get('/api/v1/orders/admin/search', {
        params: {
          query: searchQuery.trim(),
          status: statusFilter || undefined,
          paymentStatus: paymentFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page: searchPage,
          limit: 15,
        },
      });
      if (requestId !== searchIdRef.current) return;
      setSearchResults(res.data.data.orders || []);
      setSearchTotal(res.data.data.pagination?.total ?? 0);
      setSearchTotalPages(res.data.data.pagination?.totalPages ?? 1);
    } catch {
      if (requestId !== searchIdRef.current) return;
      showToast('Search failed', 'error');
      setSearchResults([]);
    } finally {
      if (requestId === searchIdRef.current) setSearching(false);
    }
  }, [searchQuery, statusFilter, paymentFilter, startDate, endDate, searchPage, showToast]);

  useEffect(() => {
    if (!isSearchMode) {
      searchIdRef.current += 1;
      setSearchResults([]);
      setSearching(false);
      setSuggestOpen(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(runSearch, 400);
    return () => clearTimeout(timer);
  }, [isSearchMode, runSearch]);

  const handleFilterChange = setter => val => {
    setter(val);
    setSearchPage(1);
  };

  const clearFilters = () => {
    setStatusFilter('');
    setPaymentFilter('');
    setStartDate('');
    setEndDate('');
    setSearchPage(1);
  };

  const clearSearchText = () => {
    setSearchQuery('');
    setSearchPage(1);
    setSuggestOpen(false);
  };

  const clearSearch = () => {
    setSearchQuery('');
    clearFilters();
    setSuggestOpen(false);
  };

  const jumpToOrder = orderId => {
    setSuggestOpen(false);
    setExpandedIds(prev => new Set(prev).add(orderId));
  };

  const toggleEditing = orderId => {
    setEditingIds(prev => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const toggleExpanded = orderId => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const applyOrderUpdate = (orderId, updates) => {
    const existing =
      activeOrders.find(o => o._id === orderId) ||
      completedOrders.find(o => o._id === orderId) ||
      searchResults.find(o => o._id === orderId);
    if (!existing) return;

    const updated = { ...existing, ...updates };
    const settled = isOrderSettled(updated);

    setActiveOrders(prev => {
      const withoutOrder = prev.filter(o => o._id !== orderId);
      return settled ? withoutOrder : [updated, ...withoutOrder];
    });
    setCompletedOrders(prev => {
      const withoutOrder = prev.filter(o => o._id !== orderId);
      return settled ? [updated, ...withoutOrder] : withoutOrder;
    });
    setSearchResults(prev => prev.map(o => (o._id === orderId ? updated : o)));
  };

  const handleStatusChange = async (orderId, status) => {
    setUpdatingId(orderId);
    try {
      await API.patch(`/api/v1/orders/admin/${orderId}/status`, { status });
      applyOrderUpdate(orderId, { orderStatus: status });
      onStatsChange?.();
      showToast('Order status updated', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update status'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePaymentStatusChange = async (orderId, paymentStatus) => {
    setConfirmAction(null);
    setUpdatingPaymentId(orderId);
    try {
      await API.patch(`/api/v1/orders/admin/${orderId}/payment-status`, { paymentStatus });
      applyOrderUpdate(orderId, {
        paymentStatus,
        ...(paymentStatus === 'failed' ? { orderStatus: 'cancelled' } : {}),
      });
      onStatsChange?.();
      showToast('Payment status updated', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update payment status'), 'error');
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const executeCancelOrder = async orderId => {
    setConfirmAction(null);
    setUpdatingId(orderId);
    try {
      await API.patch(`/api/v1/orders/admin/${orderId}/cancel`);
      const order =
        activeOrders.find(o => o._id === orderId) ||
        searchResults.find(o => o._id === orderId);
      const nextPaymentStatus =
        order?.paymentStatus === 'paid' ? 'refund_initiated' : order?.paymentStatus;
      applyOrderUpdate(orderId, {
        orderStatus: 'cancelled',
        paymentStatus: nextPaymentStatus,
      });
      onStatsChange?.();
      showToast('Order cancelled successfully', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to cancel order'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const executeDeleteOrder = async orderId => {
    setConfirmAction(null);
    setDeletingId(orderId);
    try {
      await API.delete(`/api/v1/orders/admin/${orderId}`);
      setActiveOrders(prev => prev.filter(o => o._id !== orderId));
      setCompletedOrders(prev => prev.filter(o => o._id !== orderId));
      setSearchResults(prev => prev.filter(o => o._id !== orderId));
      onStatsChange?.();
      showToast('Order permanently deleted', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to delete order'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const renderOrderCard = (order, editable) => {
    const isManual = !!order.createdByAdmin;
    const customerName = order.user?.username || order.customerName || 'Unknown';
    const customerPhone = order.user?.mobileNumber || order.phoneNumber || '—';
    const canDelete =
      ['delivered', 'cancelled'].includes(order.orderStatus) &&
      order.paymentStatus !== 'refund_initiated';
    const isEditing = editingIds.has(order._id);
    const isExpanded = expandedIds.has(order._id);
    const showControls = editable || isEditing;
    const shortDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
    });
    const thumb = firstOrderImage(order);
    const sStyle = STATUS_COLORS[order.orderStatus] || { bg: '#F3F4F6', text: '#4B5563' };
    const pStyle = PAYMENT_COLORS[order.paymentStatus] || { bg: '#F3F4F6', text: '#4B5563' };

    return (
      <View
        key={order._id}
        style={[styles.orderCard, isEditing && styles.orderCardEditing]}
      >
        <Pressable
          onPress={() => toggleExpanded(order._id)}
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          style={({ pressed }) => [styles.summaryRow, pressed && styles.pressed]}
        >
          <View style={styles.thumbBox}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.thumbImg} resizeMode="cover" />
            ) : (
              <View style={styles.thumbFallback}>
                {isManual ? (
                  <UserCog size={20} color="#2563EB" />
                ) : (
                  <ShoppingBag size={20} color="#2563EB" />
                )}
              </View>
            )}
          </View>

          <View style={styles.flex1}>
            <View style={styles.summaryTitleRow}>
              <Text style={styles.orderNum} numberOfLines={1}>
                #{order.orderNumber || order._id.slice(-6).toUpperCase()}
              </Text>
              <Text style={styles.totalNum}>₹{order.totalAmount}</Text>
            </View>
            <Text style={styles.customerName} numberOfLines={1}>
              {customerName} · {shortDate}
            </Text>
            <View style={styles.badgesRow}>
              <View style={[styles.pillBadge, { backgroundColor: sStyle.bg }]}>
                <Text style={[styles.pillBadgeText, { color: sStyle.text }]}>
                  {label(order.orderStatus)}
                </Text>
              </View>
              <View style={[styles.pillBadge, { backgroundColor: pStyle.bg }]}>
                <Text style={[styles.pillBadgeText, { color: pStyle.text }]}>
                  {label(order.paymentStatus)}
                </Text>
              </View>
            </View>
          </View>

          <ChevronDown
            size={18}
            color="#9CA3AF"
            style={isExpanded ? { transform: [{ rotate: '180deg' }] } : undefined}
          />
        </Pressable>

        {isExpanded && (
          <View style={styles.expandedBody}>
            <View style={styles.expandedMetaRow}>
              <View style={styles.sourceBadge}>
                {isManual ? (
                  <UserCog size={12} color="#374151" />
                ) : (
                  <ShoppingBag size={12} color="#374151" />
                )}
                <Text style={styles.sourceBadgeText}>
                  {isManual ? 'Admin created' : 'Customer order'}
                </Text>
              </View>

              <View style={styles.expandedMetaRight}>
                <CalendarDays size={11} color="#9CA3AF" />
                <Text style={styles.fullDate}>
                  {new Date(order.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
                {!editable && (
                  <Pressable
                    onPress={() => toggleEditing(order._id)}
                    style={[styles.editBtn, isEditing && styles.editBtnActive]}
                  >
                    {isEditing ? (
                      <X size={11} color="#fff" />
                    ) : (
                      <Pencil size={11} color="#6B7280" />
                    )}
                    <Text style={[styles.editBtnText, isEditing && { color: '#fff' }]}>
                      {isEditing ? 'Done' : 'Edit'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            {isEditing && (
              <View style={styles.amberNotice}>
                <Pencil size={14} color="#2563EB" />
                <Text style={styles.amberNoticeText}>
                  Correcting status or payment moves this order between Active and Completed automatically.
                </Text>
              </View>
            )}

            <View style={styles.infoBlock}>
              <View style={styles.infoLine}>
                <Phone size={12} color="#9CA3AF" />
                <Text style={styles.infoText}>{customerPhone}</Text>
              </View>
              <View style={styles.infoLine}>
                <MapPin size={12} color="#9CA3AF" />
                <Text style={styles.infoText}>
                  {order.deliveryAddress}, {order.city}
                </Text>
              </View>
              <View style={styles.methodChip}>
                <Text style={styles.methodChipText}>
                  {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}
                </Text>
              </View>
              {!!order.razorpayPaymentId && (
                <Text style={styles.monoId}>{order.razorpayPaymentId}</Text>
              )}
            </View>

            {(order.orderItems?.length ?? 0) > 0 && (
              <View style={styles.itemsChips}>
                {order.orderItems.map((item, i) => (
                  <View key={i} style={styles.itemChip}>
                    <View style={styles.itemChipImgBox}>
                      {item.product?.images?.[0] ? (
                        <Image
                          source={{ uri: item.product.images[0] }}
                          style={styles.thumbImg}
                        />
                      ) : (
                        <Package size={10} color="#9CA3AF" />
                      )}
                    </View>
                    <Text style={styles.itemChipText}>
                      {item.product?.name || 'Product'} ({item.size}) × {item.quantity}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {showControls && order.orderStatus !== 'cancelled' && (
              <View style={styles.controlSection}>
                <View style={styles.payControlHeader}>
                  <Text style={styles.controlLabel}>Move order to</Text>
                  {updatingId === order._id && (
                    <ActivityIndicator size="small" color="#2563EB" />
                  )}
                </View>
                <View style={styles.controlRow}>
                  {ORDER_STATUSES.filter(s => s !== order.orderStatus).map(s => (
                    <Pressable
                      key={s}
                      onPress={() => handleStatusChange(order._id, s)}
                      disabled={updatingId === order._id}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.statusOptionBtn,
                        updatingId === order._id && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={styles.statusOptionText}>{label(s)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.controlSection}>
              <View style={styles.payControlHeader}>
                <Text style={styles.controlLabel}>Payment</Text>
                {updatingPaymentId === order._id && (
                  <ActivityIndicator size="small" color="#2563EB" />
                )}
              </View>
              {showControls ? (
                <View style={styles.controlRow}>
                  {PAYMENT_STATUSES.map(ps => {
                    const active = order.paymentStatus === ps;
                    return (
                      <Pressable
                        key={ps}
                        onPress={() =>
                          ps === 'failed'
                            ? setConfirmAction({
                                type: 'payment-failed',
                                orderId: order._id,
                                message: 'Mark payment as failed? This also cancels the order.',
                              })
                            : handlePaymentStatusChange(order._id, ps)
                        }
                        disabled={active || updatingPaymentId === order._id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.statusOptionBtn,
                          active && styles.statusOptionActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusOptionText,
                            active && { color: '#FFFFFF' },
                          ]}
                        >
                          {label(ps)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={[styles.pillBadge, { backgroundColor: pStyle.bg, alignSelf: 'flex-start' }]}>
                  <Text style={[styles.pillBadgeText, { color: pStyle.text }]}>
                    {label(order.paymentStatus)}
                  </Text>
                </View>
              )}
            </View>

            {showControls &&
              !['cancelled', 'shipped', 'delivered'].includes(order.orderStatus) && (
                <Pressable
                  onPress={() =>
                    setConfirmAction({
                      type: 'cancel',
                      orderId: order._id,
                      message: 'Are you sure you want to cancel this order?',
                    })
                  }
                  disabled={updatingId === order._id}
                  style={styles.dangerSoftBtn}
                >
                  {updatingId === order._id ? (
                    <ActivityIndicator size="small" color="#DC2626" />
                  ) : (
                    <Package size={15} color="#DC2626" />
                  )}
                  <Text style={styles.dangerSoftText}>
                    {updatingId === order._id ? 'Cancelling...' : 'Cancel order'}
                  </Text>
                </Pressable>
              )}

            {!showControls && canDelete && (
              <Pressable
                onPress={() =>
                  setConfirmAction({
                    type: 'delete',
                    orderId: order._id,
                    message: 'Permanently delete this order? This cannot be undone.',
                  })
                }
                disabled={deletingId === order._id}
                style={styles.dangerSoftBtn}
              >
                {deletingId === order._id ? (
                  <ActivityIndicator size="small" color="#DC2626" />
                ) : (
                  <Trash2 size={15} color="#DC2626" />
                )}
                <Text style={styles.dangerSoftText}>
                  {deletingId === order._id ? 'Deleting...' : 'Delete order'}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.listGap}>
        {[1, 2, 3, 4].map(i => (
          <Pulse key={i} style={{ height: 96, borderRadius: 22 }} />
        ))}
      </View>
    );
  }

  if (loadError && activeOrders.length + completedOrders.length === 0) {
    return (
      <View style={styles.errorBox} accessibilityRole="alert">
        <AlertCircle size={18} color="#DC2626" />
        <Text style={styles.errorText}>Could not load orders.</Text>
        <Pressable
          onPress={() => {
            setLoading(true);
            fetchOrders();
          }}
          hitSlop={14}
          accessibilityRole="button"
        >
          <Text style={styles.errorText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const baseOrders = view === 'active' ? activeOrders : completedOrders;
  const currentOrders = baseOrders.filter(order => {
    if (sourceFilter === 'admin') return !!order.createdByAdmin;
    if (sourceFilter === 'customer') return !order.createdByAdmin;
    return true;
  });

  const sourceCounts = {
    all: baseOrders.length,
    admin: baseOrders.filter(o => !!o.createdByAdmin).length,
    customer: baseOrders.filter(o => !o.createdByAdmin).length,
  };
  const suggestions = searchQuery.trim() ? searchResults.slice(0, 5) : [];

  return (
    <View style={styles.listGap}>
      {/* Search + Filter bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchInputWrap}>
          {searching ? (
            <ActivityIndicator size="small" color="#2563EB" />
          ) : (
            <Search size={16} color="#9CA3AF" />
          )}
          <TextInput
            value={searchQuery}
            onChangeText={text => {
              setSearchQuery(text);
              setSearchPage(1);
              setSuggestOpen(true);
            }}
            onFocus={() => {
              if (searchQuery.trim()) setSuggestOpen(true);
            }}
            placeholder="Search name, phone or product"
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
          {!!searchQuery && (
            <Pressable onPress={clearSearchText} hitSlop={14} accessibilityLabel="Clear search text">
              <X size={16} color="#9CA3AF" />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => setShowFilters(true)}
          accessibilityRole="button"
          accessibilityLabel={`Filter orders, ${activeFilterCount} applied`}
          style={[
            styles.filterBtn,
            activeFilterCount > 0 && styles.filterBtnActive,
          ]}
        >
          <SlidersHorizontal
            size={16}
            color={activeFilterCount > 0 ? '#FFFFFF' : '#6B7280'}
          />
          {activeFilterCount > 0 && (
            <View style={styles.filterCountBadge}>
              <Text style={styles.filterCountText} maxFontSizeMultiplier={1} numberOfLines={1}>
                {activeFilterCount}
              </Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Suggestion dropdown */}
      {suggestOpen && !!searchQuery.trim() && (
        <View style={styles.dropdown}>
          {searching ? (
            <View style={styles.dropdownLoading}>
              <ActivityIndicator size="small" color="#9CA3AF" />
              <Text style={styles.dropdownMuted}>Searching...</Text>
            </View>
          ) : suggestions.length > 0 ? (
            <>
              {suggestions.map(order => {
                const thumb = firstOrderImage(order);
                const customerName = order.user?.username || order.customerName || 'Unknown';
                return (
                  <Pressable
                    key={order._id}
                    onPress={() => jumpToOrder(order._id)}
                    style={styles.suggestRow}
                  >
                    <View style={styles.suggestThumb}>
                      {thumb ? (
                        <Image source={{ uri: thumb }} style={styles.thumbImg} />
                      ) : (
                        <ShoppingBag size={14} color="#9CA3AF" />
                      )}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.suggestTitle} numberOfLines={1}>
                        #{order.orderNumber || order._id.slice(-6).toUpperCase()} · {customerName}
                      </Text>
                      <Text style={styles.suggestSub} numberOfLines={1}>
                        {order.orderItems?.[0]?.product?.name || '—'}
                        {order.orderItems?.length > 1
                          ? ` +${order.orderItems.length - 1} more`
                          : ''}
                      </Text>
                    </View>
                    <Text style={styles.suggestPrice}>₹{order.totalAmount}</Text>
                  </Pressable>
                );
              })}
              {searchTotal > suggestions.length && (
                <Pressable onPress={() => setSuggestOpen(false)} style={styles.seeAllBtn}>
                  <Text style={styles.seeAllText}>
                    See all {searchTotal} results for "{searchQuery.trim()}"
                  </Text>
                </Pressable>
              )}
            </>
          ) : (
            <Text style={styles.dropdownEmpty}>
              No orders found for "{searchQuery.trim()}"
            </Text>
          )}
        </View>
      )}

      {isSearchMode && !searching && (
        <View style={styles.searchInfoRow}>
          <Text style={styles.searchInfoText}>
            {searchTotal === 0
              ? 'No orders match your search'
              : `${searchTotal} order${searchTotal === 1 ? '' : 's'} found`}
          </Text>
          <Pressable onPress={clearSearch} style={styles.clearSearchRow}>
            <X size={12} color="#2563EB" />
            <Text style={styles.clearSearchText}>Clear search</Text>
          </Pressable>
        </View>
      )}

      {isSearchMode ? (
        <View style={styles.listGap}>
          {searching ? (
            [1, 2, 3].map(i => (
              <Pulse key={i} style={{ height: 96, borderRadius: 22 }} />
            ))
          ) : searchResults.length === 0 ? (
            <View style={styles.emptyCard}>
              <PackageSearch size={28} color="#9CA3AF" />
              <Text style={styles.emptyText}>No orders match your search</Text>
            </View>
          ) : (
            searchResults.map(order => renderOrderCard(order, !isOrderSettled(order)))
          )}

          {searchTotalPages > 1 && (
            <View style={styles.paginationRow}>
              <Pressable
                onPress={() => setSearchPage(p => Math.max(1, p - 1))}
                disabled={searchPage === 1}
                style={[styles.pageBtn, searchPage === 1 && styles.disabled]}
              >
                <Text style={styles.pageBtnText}>Prev</Text>
              </Pressable>
              <Text style={styles.pageInfo}>
                Page {searchPage} of {searchTotalPages}
              </Text>
              <Pressable
                onPress={() => setSearchPage(p => Math.min(searchTotalPages, p + 1))}
                disabled={searchPage === searchTotalPages}
                style={[styles.pageBtn, searchPage === searchTotalPages && styles.disabled]}
              >
                <Text style={styles.pageBtnText}>Next</Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : (
        <>
          {/* Active / Completed toggle */}
          <View style={styles.segTrack} accessibilityRole="tablist">
            {[
              { key: 'active', Icon: Clock, text: 'Active', count: activeOrders.length },
              { key: 'completed', Icon: CheckCircle, text: 'Completed', count: completedOrders.length },
            ].map(({ key, Icon, text, count }) => {
              const active = view === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setView(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[styles.segBtn, active && styles.segBtnActive]}
                >
                  <Icon size={16} color={active ? '#2563EB' : '#6B7280'} />
                  <Text style={[styles.segText, active && styles.segTextActive]}>
                    {text} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Source filter pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sourceRow}
          >
            {[
              { key: 'all', text: 'All', count: sourceCounts.all },
              { key: 'admin', text: 'Admin', count: sourceCounts.admin },
              { key: 'customer', text: 'Customer', count: sourceCounts.customer },
            ].map(({ key, text, count }) => {
              const active = sourceFilter === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setSourceFilter(key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.sourcePill, active && styles.sourcePillActive]}
                >
                  <Text style={[styles.sourceText, active && styles.sourceTextActive]}>
                    {text} ({count})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* List */}
          {currentOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <ShoppingBag size={28} color="#9CA3AF" />
              <Text style={styles.emptyText}>
                {sourceFilter === 'all'
                  ? view === 'active'
                    ? 'No active orders'
                    : 'No completed orders yet'
                  : `No ${sourceFilter === 'admin' ? 'admin-created' : 'customer'} orders in ${view}`}
              </Text>
            </View>
          ) : (
            <View style={styles.listGap}>
              {currentOrders
                .slice(0, visibleCount)
                .map(order => renderOrderCard(order, view === 'active'))}
              {currentOrders.length > visibleCount && (
                <Pressable
                  onPress={() => setVisibleCount(c => c + 25)}
                  style={({ pressed }) => [styles.loadMoreBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.loadMoreText}>
                    Show more ({currentOrders.length - visibleCount} remaining)
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </>
      )}

      {/* Filter Modal (lazy-mounted) */}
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
                <Filter size={15} color="#2563EB" />
                <Text style={styles.modalTitle}>Filter orders</Text>
              </View>
              <Pressable onPress={() => setShowFilters(false)} hitSlop={14} accessibilityLabel="Close filters">
                <X size={18} color="#6B7280" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.controlLabel}>Order status</Text>
              <View style={styles.controlRow}>
                <Pressable
                  onPress={() => handleFilterChange(setStatusFilter)('')}
                  style={[styles.statusOptionBtn, statusFilter === '' && styles.statusOptionActive]}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      statusFilter === '' && { color: '#fff' },
                    ]}
                  >
                    All statuses
                  </Text>
                </Pressable>
                {[...new Set([...ORDER_STATUSES, 'cancelled'])].map(s => (
                  <Pressable
                    key={s}
                    onPress={() => handleFilterChange(setStatusFilter)(s)}
                    style={[
                      styles.statusOptionBtn,
                      statusFilter === s && styles.statusOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        statusFilter === s && { color: '#fff' },
                      ]}
                    >
                      {label(s)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.controlLabel}>Payment status</Text>
              <View style={styles.controlRow}>
                <Pressable
                  onPress={() => handleFilterChange(setPaymentFilter)('')}
                  style={[
                    styles.statusOptionBtn,
                    paymentFilter === '' && styles.statusOptionActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusOptionText,
                      paymentFilter === '' && { color: '#fff' },
                    ]}
                  >
                    All payment statuses
                  </Text>
                </Pressable>
                {PAYMENT_STATUSES.map(s => (
                  <Pressable
                    key={s}
                    onPress={() => handleFilterChange(setPaymentFilter)(s)}
                    style={[
                      styles.statusOptionBtn,
                      paymentFilter === s && styles.statusOptionActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusOptionText,
                        paymentFilter === s && { color: '#fff' },
                      ]}
                    >
                      {label(s)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.dateRow}>
                <View style={styles.flex1}>
                  <Text style={styles.controlLabel}>From (YYYY-MM-DD)</Text>
                  <TextInput
                    placeholder="2026-01-01"
                    placeholderTextColor="#9CA3AF"
                    value={startDate}
                    onChangeText={handleFilterChange(setStartDate)}
                    style={styles.dateInput}
                  />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.controlLabel}>To (YYYY-MM-DD)</Text>
                  <TextInput
                    placeholder="2026-12-31"
                    placeholderTextColor="#9CA3AF"
                    value={endDate}
                    onChangeText={handleFilterChange(setEndDate)}
                    style={styles.dateInput}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
              <Pressable
                onPress={clearFilters}
                disabled={activeFilterCount === 0}
                style={[styles.modalClearBtn, activeFilterCount === 0 && styles.disabled]}
              >
                <Text style={styles.modalClearText}>Clear</Text>
              </Pressable>
              <Pressable onPress={() => setShowFilters(false)} style={styles.modalApplyBtn}>
                <Text style={styles.modalApplyText}>Apply</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
        </Modal>
      )}

      {confirmAction && (
        <ConfirmModal
          message={confirmAction.message}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() => {
            const { type, orderId } = confirmAction;
            if (type === 'cancel') executeCancelOrder(orderId);
            else if (type === 'delete') executeDeleteOrder(orderId);
            else handlePaymentStatusChange(orderId, 'failed');
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  pressed: { opacity: 0.8 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  errorText: { flexShrink: 1, marginRight: 'auto', fontSize: 13, fontWeight: '700', color: '#DC2626' },
  listGap: { gap: 12 },
  disabled: { opacity: 0.45 },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInputWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 48, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 0 },
  filterBtn: { width: 48, height: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  filterBtnActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterCountBadge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 999, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  filterCountText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },

  dropdown: { borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', padding: 8, gap: 4 },
  dropdownLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  dropdownMuted: { fontSize: 13, color: '#9CA3AF' },
  dropdownEmpty: { fontSize: 13, color: '#9CA3AF', textAlign: 'center', padding: 14 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12 },
  suggestThumb: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestTitle: { fontSize: 13, fontWeight: '700', color: '#1F2937' },
  suggestSub: { fontSize: 11, color: '#9CA3AF', marginTop: 1 },
  suggestPrice: { fontSize: 13, fontWeight: '800', color: '#2563EB' },
  seeAllBtn: { alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  seeAllText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },

  searchInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  searchInfoText: { fontSize: 12, color: '#6B7280' },
  clearSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearSearchText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },

  segTrack: { flexDirection: 'row', padding: 4, borderRadius: 999, backgroundColor: '#EEF2F7' },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 999 },
  segBtnActive: { backgroundColor: '#FFFFFF', shadowColor: '#0F172A', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  segText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  segTextActive: { color: '#2563EB', fontWeight: '700' },

  sourceRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  sourcePill: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  sourcePillActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  sourceText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  sourceTextActive: { color: '#2563EB', fontWeight: '700' },

  orderCard: { borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', overflow: 'hidden' },
  orderCardEditing: { borderColor: '#2563EB' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumbBox: { width: 64, height: 64, borderRadius: 16, backgroundColor: '#F1F5F9', overflow: 'hidden' },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryTitleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  orderNum: { flex: 1, fontSize: 14, fontWeight: '800', color: '#111827' },
  customerName: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  pillBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillBadgeText: { fontSize: 11, fontWeight: '700' },
  totalNum: { fontSize: 17, fontWeight: '800', color: '#111827' },

  expandedBody: { padding: 14, borderTopWidth: 1, borderTopColor: '#EEF2F7', gap: 12 },
  expandedMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sourceBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#F1F5F9' },
  sourceBadgeText: { fontSize: 11, fontWeight: '700', color: '#374151' },
  expandedMetaRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fullDate: { fontSize: 11, color: '#9CA3AF' },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#F1F5F9' },
  editBtnActive: { backgroundColor: '#2563EB' },
  editBtnText: { fontSize: 11, fontWeight: '700', color: '#374151' },

  amberNotice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#EFF6FF' },
  amberNoticeText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#374151' },

  infoBlock: { gap: 6 },
  infoLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  infoText: { flex: 1, fontSize: 12, color: '#374151' },
  methodChip: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginTop: 2, backgroundColor: '#F1F5F9' },
  methodChipText: { fontSize: 11, fontWeight: '700', color: '#374151' },
  monoId: { fontSize: 11, color: '#9CA3AF' },

  itemsChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  itemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EEF2F7',
  },
  itemChipImgBox: { width: 20, height: 20, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  itemChipText: { fontSize: 11, color: '#374151' },

  controlSection: { paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EEF2F7', gap: 8 },
  payControlHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  controlLabel: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusOptionBtn: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  statusOptionActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  statusOptionText: { fontSize: 12, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },

  dangerSoftBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: 999, backgroundColor: '#FEF2F2' },
  dangerSoftText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },

  emptyCard: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyText: { fontSize: 13, color: '#6B7280' },

  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 6 },
  loadMoreBtn: { alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 999, backgroundColor: '#EFF6FF' },
  loadMoreText: { fontSize: 13, fontWeight: '700', color: '#2563EB' },
  pageBtn: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: '#374151' },
  pageInfo: { fontSize: 12, color: '#6B7280' },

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
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalBody: { padding: 18, gap: 12 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateInput: { marginTop: 6, minHeight: 44, borderWidth: 1, borderColor: '#EEF2F7', backgroundColor: '#F8FAFC', borderRadius: 12, paddingHorizontal: 12, fontSize: 13, color: '#1F2937' },
  modalFooter: { flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  modalClearBtn: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: '#F1F5F9' },
  modalClearText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  modalApplyBtn: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: '#2563EB' },
  modalApplyText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});