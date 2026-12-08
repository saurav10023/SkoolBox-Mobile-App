// src/admin/Orders.jsx
import React, { useCallback, useEffect, useState } from 'react';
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
  CalendarDays,
  CheckCircle,
  ChevronDown,
  Clock,
  Filter,
  IndianRupee,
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
    return ['paid', 'refund_completed'].includes(order.paymentStatus);
  }
  if (order.orderStatus === 'cancelled') {
    return order.paymentStatus !== 'refund_initiated';
  }
  return false;
};

const firstOrderImage = order =>
  order.orderItems?.find(it => it.product?.images?.[0])?.product?.images?.[0] || null;

export default function Orders({ showToast }) {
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

  const activeFilterCount = [statusFilter, paymentFilter, startDate, endDate].filter(Boolean).length;
  const isSearchMode = searchQuery.trim().length > 0 || activeFilterCount > 0;

  const fetchOrders = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/orders/admin/grouped');
      setActiveOrders(res.data.data.active || []);
      setCompletedOrders(res.data.data.completed || []);
    } catch {
      showToast('Failed to fetch orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const runSearch = useCallback(async () => {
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
      setSearchResults(res.data.data.orders || []);
      setSearchTotal(res.data.data.pagination?.total ?? 0);
      setSearchTotalPages(res.data.data.pagination?.totalPages ?? 1);
    } catch {
      showToast('Search failed', 'error');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, [searchQuery, statusFilter, paymentFilter, startDate, endDate, searchPage, showToast]);

  useEffect(() => {
    if (!isSearchMode) {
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
      showToast('Order status updated', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update status'), 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handlePaymentStatusChange = async (orderId, paymentStatus) => {
    setUpdatingPaymentId(orderId);
    try {
      await API.patch(`/api/v1/orders/admin/${orderId}/payment-status`, { paymentStatus });
      applyOrderUpdate(orderId, {
        paymentStatus,
        ...(paymentStatus === 'failed' ? { orderStatus: 'cancelled' } : {}),
      });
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
      setCompletedOrders(prev => prev.filter(o => o._id !== orderId));
      setSearchResults(prev => prev.filter(o => o._id !== orderId));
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
        <Pressable onPress={() => toggleExpanded(order._id)} style={styles.summaryRow}>
          <View style={styles.thumbBox}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.thumbImg} resizeMode="cover" />
            ) : (
              <View style={styles.thumbFallback}>
                {isManual ? (
                  <UserCog size={17} color="#9333EA" />
                ) : (
                  <ShoppingBag size={17} color="#2563EB" />
                )}
              </View>
            )}
          </View>

          <View style={styles.flex1}>
            <View style={styles.summaryTitleRow}>
              <Text style={styles.orderNum}>
                #{order.orderNumber || order._id.slice(-6).toUpperCase()}
              </Text>
              <Text style={styles.customerName} numberOfLines={1}>
                {customerName}
              </Text>
            </View>
            <View style={styles.badgesRow}>
              <View style={[styles.pillBadge, { backgroundColor: sStyle.bg }]}>
                <Text style={[styles.pillBadgeText, { color: sStyle.text }]}>
                  {order.orderStatus}
                </Text>
              </View>
              <View style={[styles.pillBadge, { backgroundColor: pStyle.bg }]}>
                <Text style={[styles.pillBadgeText, { color: pStyle.text }]}>
                  {label(order.paymentStatus)}
                </Text>
              </View>
              <Text style={styles.shortDate}>{shortDate}</Text>
            </View>
          </View>

          <View style={styles.summaryRight}>
            <View style={styles.totalRow}>
              <IndianRupee size={13} color="#111827" />
              <Text style={styles.totalNum}>{order.totalAmount}</Text>
            </View>
            <ChevronDown
              size={16}
              color="#9CA3AF"
              style={isExpanded ? { transform: [{ rotate: '180deg' }] } : undefined}
            />
          </View>
        </Pressable>

        {isExpanded && (
          <View style={styles.expandedBody}>
            <View style={styles.expandedMetaRow}>
              <View
                style={[
                  styles.sourceBadge,
                  { backgroundColor: isManual ? '#9333EA' : '#2563EB' },
                ]}
              >
                {isManual ? (
                  <UserCog size={11} color="#fff" />
                ) : (
                  <ShoppingBag size={11} color="#fff" />
                )}
                <Text style={styles.sourceBadgeText}>
                  {isManual ? 'Admin Created' : 'Customer Order'}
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
                <Pencil size={11} color="#B45309" />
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
              <View
                style={[
                  styles.methodChip,
                  {
                    backgroundColor:
                      order.paymentMethod === 'cod' ? '#F0FDF4' : '#EEF2FF',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.methodChipText,
                    { color: order.paymentMethod === 'cod' ? '#16A34A' : '#4F46E5' },
                  ]}
                >
                  {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}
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

            {showControls && (
              <View style={styles.controlSection}>
                <Text style={styles.controlLabel}>Update status</Text>
                <View style={styles.controlRow}>
                  {ORDER_STATUSES.filter(s => s !== order.orderStatus).map(s => (
                    <Pressable
                      key={s}
                      onPress={() => handleStatusChange(order._id, s)}
                      disabled={updatingId === order._id}
                      style={styles.statusOptionBtn}
                    >
                      {updatingId === order._id ? (
                        <ActivityIndicator size="small" color="#2563EB" />
                      ) : (
                        <Text style={styles.statusOptionText}>→ {s}</Text>
                      )}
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
                        onPress={() => handlePaymentStatusChange(order._id, ps)}
                        disabled={updatingPaymentId === order._id}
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
                    {order.paymentStatus}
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
                    {updatingId === order._id ? 'Cancelling...' : 'Cancel Order'}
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
                  {deletingId === order._id ? 'Deleting...' : 'Delete Order'}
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
          <Pulse key={i} style={{ height: 74, borderRadius: 18 }} />
        ))}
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
            placeholder="Search by customer, phone, address or product..."
            placeholderTextColor="#9CA3AF"
            style={styles.searchInput}
          />
          {!!searchQuery && (
            <Pressable onPress={clearSearch} hitSlop={8}>
              <X size={16} color="#9CA3AF" />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => setShowFilters(true)}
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
              <Text style={styles.filterCountText}>{activeFilterCount}</Text>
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
              <Pulse key={i} style={{ height: 74, borderRadius: 18 }} />
            ))
          ) : searchResults.length === 0 ? (
            <View style={styles.emptyCard}>
              <PackageSearch size={28} color="#CBD5E1" />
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
          <View style={styles.segTrack}>
            <Pressable
              onPress={() => setView('active')}
              style={[styles.segBtn, view === 'active' && styles.segBtnActive]}
            >
              <Clock size={14} color={view === 'active' ? '#2563EB' : '#9CA3AF'} />
              <Text style={[styles.segText, view === 'active' && { color: '#2563EB' }]}>
                Active
              </Text>
              <View
                style={[
                  styles.segCount,
                  { backgroundColor: view === 'active' ? '#DBEAFE' : '#E5E7EB' },
                ]}
              >
                <Text
                  style={[
                    styles.segCountText,
                    { color: view === 'active' ? '#2563EB' : '#6B7280' },
                  ]}
                >
                  {activeOrders.length}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setView('completed')}
              style={[styles.segBtn, view === 'completed' && styles.segBtnActive]}
            >
              <CheckCircle size={14} color={view === 'completed' ? '#16A34A' : '#9CA3AF'} />
              <Text style={[styles.segText, view === 'completed' && { color: '#16A34A' }]}>
                Completed
              </Text>
              <View
                style={[
                  styles.segCount,
                  { backgroundColor: view === 'completed' ? '#DCFCE7' : '#E5E7EB' },
                ]}
              >
                <Text
                  style={[
                    styles.segCountText,
                    { color: view === 'completed' ? '#16A34A' : '#6B7280' },
                  ]}
                >
                  {completedOrders.length}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Source filter pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sourceRow}
          >
            {[
              { key: 'all', Icon: null, text: 'All', count: sourceCounts.all, activeBg: '#111827' },
              { key: 'admin', Icon: UserCog, text: 'Admin', count: sourceCounts.admin, activeBg: '#9333EA' },
              { key: 'customer', Icon: ShoppingBag, text: 'Customer', count: sourceCounts.customer, activeBg: '#2563EB' },
            ].map(({ key, Icon, text, count, activeBg }) => {
              const active = sourceFilter === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setSourceFilter(key)}
                  style={[
                    styles.sourcePill,
                    active && { backgroundColor: activeBg, borderColor: activeBg },
                  ]}
                >
                  {Icon && <Icon size={12} color={active ? '#fff' : '#4B5563'} />}
                  <Text style={[styles.sourceText, active && { color: '#fff' }]}>{text}</Text>
                  <View
                    style={[
                      styles.sourceCount,
                      {
                        backgroundColor: active
                          ? 'rgba(255,255,255,0.25)'
                          : '#EFF6FF',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourceCountText,
                        { color: active ? '#fff' : '#6B7280' },
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* List */}
          {currentOrders.length === 0 ? (
            <View style={styles.emptyCard}>
              <ShoppingBag size={28} color="#CBD5E1" />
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
              {currentOrders.map(order => renderOrderCard(order, view === 'active'))}
            </View>
          )}
        </>
      )}

      {/* Filter Modal */}
      <Modal
        visible={showFilters}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setShowFilters(false)}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { marginTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Filter size={15} color="#1D4ED8" />
                <Text style={styles.modalTitle}>Filter Orders</Text>
              </View>
              <Pressable onPress={() => setShowFilters(false)} hitSlop={8}>
                <X size={18} color="#6B7280" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              <Text style={styles.controlLabel}>Order Status</Text>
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
                {[...ORDER_STATUSES, 'cancelled'].map(s => (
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

              <Text style={styles.controlLabel}>Payment Status</Text>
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

      {confirmAction && (
        <ConfirmModal
          message={confirmAction.message}
          onCancel={() => setConfirmAction(null)}
          onConfirm={() =>
            confirmAction.type === 'cancel'
              ? executeCancelOrder(confirmAction.orderId)
              : executeDeleteOrder(confirmAction.orderId)
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  listGap: { gap: 12 },
  disabled: { opacity: 0.45 },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  searchInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 0 },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  filterBtnActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  filterCountBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  filterCountText: { fontSize: 10, fontWeight: '800', color: '#fff' },

  dropdown: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    padding: 8,
    gap: 4,
  },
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
  seeAllBtn: { alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  seeAllText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },

  searchInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  searchInfoText: { fontSize: 12, color: '#6B7280' },
  clearSearchRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearSearchText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },

  segTrack: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 4,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  segBtnActive: { backgroundColor: '#FFFFFF' },
  segText: { fontSize: 13, fontWeight: '700', color: '#9CA3AF' },
  segCount: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  segCountText: { fontSize: 10, fontWeight: '800' },

  sourceRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  sourceText: { fontSize: 12, fontWeight: '700', color: '#4B5563' },
  sourceCount: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  sourceCountText: { fontSize: 10, fontWeight: '800' },

  orderCard: {
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    overflow: 'hidden',
  },
  orderCardEditing: { borderColor: '#F59E0B', borderWidth: 1.5 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  thumbBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    overflow: 'hidden',
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  orderNum: { fontSize: 14, fontWeight: '900', color: '#111827' },
  customerName: { fontSize: 12, color: '#6B7280', textTransform: 'capitalize', flex: 1 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  pillBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillBadgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  shortDate: { fontSize: 11, color: '#9CA3AF' },
  summaryRight: { alignItems: 'flex-end', gap: 4 },
  totalRow: { flexDirection: 'row', alignItems: 'center' },
  totalNum: { fontSize: 14, fontWeight: '900', color: '#111827' },

  expandedBody: { padding: 14, borderTopWidth: 1, borderTopColor: '#EEF2F8', gap: 12 },
  expandedMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sourceBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  sourceBadgeText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  expandedMetaRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fullDate: { fontSize: 11, color: '#9CA3AF' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
  },
  editBtnActive: { backgroundColor: '#F59E0B' },
  editBtnText: { fontSize: 11, fontWeight: '700', color: '#4B5563' },

  amberNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  amberNoticeText: { flex: 1, fontSize: 11, fontWeight: '600', color: '#B45309' },

  infoBlock: { gap: 6 },
  infoLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  infoText: { flex: 1, fontSize: 12, color: '#4B5563' },
  methodChip: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, marginTop: 2 },
  methodChipText: { fontSize: 11, fontWeight: '700' },
  monoId: { fontSize: 11, color: '#9CA3AF' },

  itemsChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  itemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  itemChipImgBox: { width: 20, height: 20, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  itemChipText: { fontSize: 11, color: '#4B5563' },

  controlSection: { paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EEF2F8', gap: 8 },
  payControlHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  controlLabel: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusOptionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  statusOptionActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  statusOptionText: { fontSize: 12, fontWeight: '600', color: '#4B5563', textTransform: 'capitalize' },

  dangerSoftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  dangerSoftText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },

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

  paginationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingTop: 6 },
  pageBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EDFB' },
  pageBtnText: { fontSize: 12, fontWeight: '700', color: '#4B5563' },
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
    borderBottomColor: '#EEF2F8',
  },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalBody: { padding: 18, gap: 12 },
  dateRow: { flexDirection: 'row', gap: 10 },
  dateInput: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#1F2937',
  },
  modalFooter: { flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  modalClearBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center' },
  modalClearText: { fontSize: 14, fontWeight: '700', color: '#4B5563' },
  modalApplyBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center' },
  modalApplyText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
