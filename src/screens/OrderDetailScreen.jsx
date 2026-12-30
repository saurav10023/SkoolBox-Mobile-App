// src/screens/OrderDetailScreen.jsx  (restyled to the Skool Box mobile UI style guide)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle,
  Clock,
  CreditCard,
  FileDown,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShoppingBag,
  Trash2,
  Truck,
  UserCog,
  XCircle,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { queryClient } from '@/api/queryClient';
import RazorpayCheckout from 'react-native-razorpay';
import { generateInvoice } from '@/utils/generateInvoice';
import { buildRazorpayOptions, getRazorpayErrorInfo } from '@/utils/razorpay';
import { useAdmin } from '@/context/AdminContext';
import { useAppAlert } from '@/context/AlertContext';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

// Design tokens from the style guide. Move to src/utils/styles.js and import
// from there once the rest of the screens are migrated.
const C = {
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  text: '#111827',
  textStrong: '#1F2937',
  textSecondary: '#374151',
  muted: '#6B7280',
  faint: '#9CA3AF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  fill: '#F1F5F9',
  border: '#EEF2F7',
  success: '#15803D',
  successSoft: '#F0FDF4',
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
  error: '#DC2626',
  scrim: 'rgba(15,23,42,0.55)',
};

const STATUS_STEPS = ['placed', 'processing', 'shipped', 'delivered'];

// Blue marks progress, green marks done, red marks a problem, everything else is neutral.
const STATUS_STYLES = {
  placed: { bg: C.fill, text: C.textSecondary, Icon: Clock, label: 'Placed' },
  processing: { bg: C.primarySoft, text: C.primary, Icon: Package, label: 'Processing' },
  shipped: { bg: C.primarySoft, text: C.primary, Icon: Truck, label: 'Shipped' },
  delivered: { bg: C.successSoft, text: C.success, Icon: CheckCircle, label: 'Delivered' },
  cancelled: { bg: C.dangerSoft, text: C.danger, Icon: XCircle, label: 'Cancelled' },
};

const PAYMENT_STATUS_STYLES = {
  pending: { bg: C.fill, text: C.textSecondary },
  paid: { bg: C.successSoft, text: C.success },
  failed: { bg: C.dangerSoft, text: C.danger },
  refund_initiated: { bg: C.primarySoft, text: C.primary },
  refund_completed: { bg: C.successSoft, text: C.success },
};

const prettyStatus = s => String(s || '').replace(/_/g, ' ');

// Preserve populated product/user objects when an update endpoint returns bare IDs
const mergeOrderUpdate = (prevOrder, nextOrder) => {
  if (!nextOrder) return prevOrder;
  if (!prevOrder) return nextOrder;

  const prevItems = Array.isArray(prevOrder.orderItems) ? prevOrder.orderItems : [];
  const nextItems = Array.isArray(nextOrder.orderItems)
    ? nextOrder.orderItems.map((item, idx) => {
        if (item?.product && typeof item.product === 'object' && item.product.name) {
          return item;
        }
        const match =
          prevItems.find(
            p =>
              String(p?.product?._id || p?.product || '') ===
                String(item?.product?._id || item?.product || '') &&
              p?.size === item?.size,
          ) || prevItems[idx];
        return match?.product && typeof match.product === 'object'
          ? { ...item, product: match.product }
          : item;
      })
    : prevItems;

  return {
    ...prevOrder,
    ...nextOrder,
    user:
      nextOrder.user && typeof nextOrder.user === 'object'
        ? nextOrder.user
        : prevOrder.user,
    orderItems: nextItems,
  };
};

const formatDate = dateStr => {
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return new Date(dateStr).toDateString();
  }
};

const Feedback = ({ tone, message }) => {
  if (!message) return null;
  const ok = tone === 'success';
  return (
    <View
      style={[styles.feedback, { backgroundColor: ok ? C.successSoft : C.dangerSoft }]}
      accessibilityRole="alert"
    >
      {ok ? (
        <CheckCircle size={16} color={C.success} strokeWidth={1.9} />
      ) : (
        <AlertCircle size={16} color={C.error} strokeWidth={1.9} />
      )}
      <Text style={[styles.feedbackText, { color: ok ? C.success : C.error }]}>{message}</Text>
    </View>
  );
};

const ConfirmDialog = ({
  visible,
  icon,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Go back',
  onConfirm,
  onCancel,
  loading,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={[styles.modalBackdrop, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.modalCard}>
          <View style={styles.modalIcon}>{icon}</View>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMsg}>{message}</Text>
          <View style={styles.modalActions}>
            <Pressable
              onPress={onCancel}
              disabled={loading}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.modalCancelBtn,
                loading && styles.dim,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.modalCancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={loading}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.modalConfirmBtn,
                loading && styles.dim,
                pressed && styles.pressed,
              ]}
            >
              {loading && <ActivityIndicator size="small" color={C.surface} />}
              <Text style={styles.modalConfirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const SectionHeader = ({ icon: Icon, title }) => (
  <View style={styles.sectionHeader}>
    <View style={styles.iconBoxSm}>
      <Icon size={15} color={C.primary} strokeWidth={1.9} />
    </View>
    <Text style={styles.sectionTitle}>{title}</Text>
  </View>
);

export default function OrderDetailScreen() {
  const id = useRoute().params?.id;
  const navigation = useNavigation();
  const { user, loading: authLoading } = useAuth();
  const { refreshAdminBadges } = useAdmin();
  const { showAlert } = useAppAlert();
  const scrollRef = useRef(null);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelSuccess, setCancelSuccess] = useState('');
  const [showConfirmCancel, setShowConfirmCancel] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState('');
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!id) {
      setError('Order not found');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await API.get(`/api/v1/orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load this order."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const userId = user?._id;
  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    fetchOrder();
  }, [id, userId, authLoading, navigation, fetchOrder]);

  const handleCancelOrder = async () => {
    setCancelling(true);
    setCancelError('');
    setShowConfirmCancel(false);
    try {
      const res = await API.patch(`/api/v1/orders/${id}/cancel`);
      setOrder(prev => mergeOrderUpdate(prev, res.data.data));
      setCancelSuccess('Order cancelled.');
      if (user?.role === 'admin') refreshAdminBadges();
    } catch (err) {
      setCancelError(getErrorMessage(err, "Couldn't cancel this order."));
    } finally {
      setCancelling(false);
    }
  };

  const handleDeleteOrder = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await API.delete(`/api/v1/orders/${id}`);
      if (user?.role === 'admin') refreshAdminBadges();
      navigation.navigate('Profile', { orderDeleted: true });
    } catch (err) {
      setDeleteError(getErrorMessage(err, "Couldn't delete this order."));
      setShowConfirmDelete(false);
      setDeleting(false);
    }
  };

  const handlePayNow = async () => {
    setPaymentLoading(true);
    setPaymentError('');
    setPaymentSuccess('');
    try {
      const res = await API.post('/api/v1/payment/create-order', {
        orderId: order._id,
        flow: 'order_retry',
      });
      const {
        razorpayOrderId,
        amount,
        currency,
        key,
        description: serverDescription,
        notes: serverNotes,
      } = res.data.data || {};
      if (!razorpayOrderId || !key) {
        setPaymentError("Couldn't start the payment session. Try again.");
        return;
      }

      const options = buildRazorpayOptions({
        key,
        amount,
        currency,
        razorpayOrderId,
        order,
        customerName: order.customerName || order.user?.username || user?.username || '',
        phoneNumber: order.phoneNumber || '',
        email: order.email || user?.email || '',
        deliveryAddress: order.deliveryAddress || '',
        city: order.city || '',
        flow: 'order_retry',
        serverDescription,
        serverNotes,
        themeColor: C.primary,
      });

      let paymentResponse;
      try {
        paymentResponse = await RazorpayCheckout.open(options);
      } catch (payErr) {
        const { message } = getRazorpayErrorInfo(payErr);
        try {
          const failRes = await API.post('/api/v1/payment/failure', {
            razorpay_order_id: razorpayOrderId,
          });
          if (failRes.data?.data) {
            setOrder(prev => mergeOrderUpdate(prev, failRes.data.data));
          }
          if (user?.role === 'admin') refreshAdminBadges();
          setPaymentError(message);
        } catch (failErr) {
          setPaymentError(
            getErrorMessage(
              failErr,
              `${message} Refresh the page to check the latest order status.`,
            ),
          );
        }
        return;
      }

      try {
        const verifyRes = await API.post('/api/v1/payment/verify', {
          razorpay_order_id: paymentResponse.razorpay_order_id || razorpayOrderId,
          razorpay_payment_id: paymentResponse.razorpay_payment_id,
          razorpay_signature: paymentResponse.razorpay_signature,
        });
        setOrder(prev => mergeOrderUpdate(prev, verifyRes.data.data));
        setPaymentSuccess('Payment received! Your order is confirmed.');
        queryClient.invalidateQueries({ queryKey: ['products'] });
        if (user?.role === 'admin') refreshAdminBadges();
      } catch (verifyErr) {
        setPaymentError(
          getErrorMessage(verifyErr, "Couldn't verify your payment. Contact support."),
        );
      }
    } catch (err) {
      setPaymentError(getErrorMessage(err, "Couldn't start the payment."));
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!order || invoiceLoading) return;
    setInvoiceLoading(true);
    try {
      await generateInvoice(order);
    } catch (err) {
      showAlert({
        title: 'Invoice error',
        message: getErrorMessage(err, "Couldn't generate the invoice PDF."),
        tone: 'danger',
        confirmLabel: 'OK',
      });
    } finally {
      setInvoiceLoading(false);
    }
  };

  const currentStepIndex = STATUS_STEPS.indexOf(order?.orderStatus);
  const isCancelled = order?.orderStatus === 'cancelled';
  const canCancel = order?.orderStatus === 'placed' || order?.orderStatus === 'processing';
  const canPay =
    order?.paymentMethod === 'online' &&
    order?.paymentStatus === 'pending' &&
    order?.orderStatus === 'placed';
  const canDelete =
    !!order &&
    ['delivered', 'cancelled'].includes(order.orderStatus) &&
    order.paymentStatus !== 'refund_initiated';

  /* ---------- Loading ---------- */
  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.scrollContent}>
          <View style={styles.topRow}>
            <Pulse style={{ height: 40, width: 40, borderRadius: 12 }} />
            <Pulse style={{ height: 28, width: 140, borderRadius: 10 }} />
          </View>
          <Pulse style={{ height: 100, borderRadius: 20 }} />
          <Pulse style={{ height: 110, borderRadius: 20 }} />
          <Pulse style={{ height: 200, borderRadius: 20 }} />
        </View>
      </View>
    );
  }

  /* ---------- Error ---------- */
  if (error || !order) {
    return (
      <View style={[styles.page, styles.centerBox]}>
        <View style={styles.emptyCard}>
          <View style={[styles.iconBoxLg, { backgroundColor: C.dangerSoft }]}>
            <AlertCircle size={22} color={C.error} strokeWidth={1.9} />
          </View>
          <Text style={styles.emptyTitle}>{error || 'Order not found'}</Text>
          <Pressable
            onPress={() => navigation.navigate('Profile')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Back to profile</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const status = STATUS_STYLES[order.orderStatus] || STATUS_STYLES.placed;
  const StatusIcon = status.Icon;
  const payStyle = PAYMENT_STATUS_STYLES[order.paymentStatus] || {
    bg: C.fill,
    text: C.textSecondary,
  };
  const orderLabel = order.orderNumber || order._id.slice(-6).toUpperCase();
  const progressPct =
    currentStepIndex >= 0 ? (currentStepIndex / (STATUS_STEPS.length - 1)) * 100 : 0;

  return (
    <View style={styles.page}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollOuter}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scrollContent}>
          {/* Top bar */}
          <View style={styles.topRow}>
            <Text style={styles.title}>Order details</Text>
            <Pressable
              onPress={() => navigation.navigate('Profile')}
              accessibilityRole="button"
              accessibilityLabel="View all orders in profile"
              style={({ pressed }) => [styles.allOrdersPill, pressed && styles.pressed]}
            >
              <Text style={styles.allOrdersText}>All orders</Text>
            </Pressable>
          </View>

          {/* Summary */}
          <Reveal>
            <View style={styles.card}>
              <View style={styles.summaryPad}>
                <Text style={styles.orderNumber}>#{orderLabel}</Text>
                <Text style={styles.placedDate}>Placed on {formatDate(order.createdAt)}</Text>
                <View style={styles.badgeGroup}>
                  <View style={[styles.badge, { backgroundColor: status.bg }]}>
                    <StatusIcon size={12} color={status.text} strokeWidth={1.9} />
                    <Text style={[styles.badgeText, { color: status.text }]}>{status.label}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: payStyle.bg }]}>
                    <Text style={[styles.badgeText, { color: payStyle.text }]}>
                      {prettyStatus(order.paymentStatus)}
                    </Text>
                  </View>
                  {order.createdByAdmin && (
                    <View style={[styles.badge, styles.adminOriginBadge]}>
                      <UserCog size={12} color={C.primary} strokeWidth={1.9} />
                      <Text style={[styles.badgeText, styles.adminOriginText]}>
                        Created by Admin
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
          </Reveal>

          {/* Feedback */}
          <Feedback tone="error" message={cancelError} />
          <Feedback tone="success" message={cancelSuccess} />
          <Feedback tone="error" message={paymentError} />
          <Feedback tone="success" message={paymentSuccess} />
          <Feedback tone="error" message={deleteError} />

          {/* Progress */}
          {!isCancelled ? (
            <Reveal delay={60}>
              <View style={styles.card}>
                <SectionHeader icon={Truck} title="Order progress" />
                <View style={styles.timelineWrap}>
                  <View style={styles.track}>
                    <View style={[styles.trackFill, { width: `${progressPct}%` }]} />
                  </View>
                  <View style={styles.timelineRow}>
                    {STATUS_STEPS.map((step, i) => {
                      const isDone = i <= currentStepIndex;
                      const isActive = i === currentStepIndex;
                      return (
                        <View key={step} style={styles.stepCol}>
                          <View
                            style={[
                              styles.stepDot,
                              isDone && styles.stepDotDone,
                              isActive && styles.stepDotActive,
                            ]}
                          >
                            {isDone ? (
                              <Check size={14} color={C.surface} strokeWidth={2.6} />
                            ) : (
                              <View style={styles.stepInnerIdle} />
                            )}
                          </View>
                          <Text
                            style={[
                              styles.stepLabel,
                              isDone && { color: C.text },
                              isActive && { color: C.primary },
                            ]}
                          >
                            {step}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>
            </Reveal>
          ) : (
            <Reveal delay={60}>
              <View style={styles.cancelledBanner}>
                <View style={styles.cancelledIcon}>
                  <XCircle size={20} color={C.danger} strokeWidth={1.9} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.cancelledTitle}>Order cancelled</Text>
                  <Text style={styles.cancelledSub}>This order has been cancelled.</Text>
                </View>
              </View>
            </Reveal>
          )}

          {/* Items */}
          <Reveal delay={120}>
            <View style={styles.card}>
              <SectionHeader icon={Package} title={`Items (${order.orderItems?.length || 0})`} />

              <View style={styles.itemsWrap}>
                {order.orderItems?.map((item, i) => {
                  const name = item.product?.name || 'Product';
                  const image = item.product?.images?.[0];
                  const prodId = item.product?._id;
                  const open = () => prodId && navigation.navigate('ProductDetail', { id: prodId });
                  return (
                    <View key={i} style={[styles.orderItemRow, i > 0 && styles.rowBorder]}>
                      <Pressable
                        onPress={open}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${name}`}
                        style={styles.itemThumb}
                      >
                        {image ? (
                          <Image
                            source={{ uri: image }}
                            style={styles.thumbImg}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={styles.thumbFallback}>
                            <ShoppingBag size={18} color={C.faint} strokeWidth={1.9} />
                          </View>
                        )}
                      </Pressable>

                      <View style={styles.flex1}>
                        <Pressable onPress={open} accessibilityRole="link">
                          <Text style={styles.itemName} numberOfLines={2}>
                            {name}
                          </Text>
                        </Pressable>
                        <View style={styles.itemMetaRow}>
                          <View style={styles.sizeTag}>
                            <Text style={styles.sizeTagText}>Size {item.size}</Text>
                          </View>
                          <Text style={styles.qtyLabel}>× {item.quantity}</Text>
                        </View>
                      </View>

                      <View style={styles.itemPriceCol}>
                        <Text style={styles.itemTotal}>₹{item.price * item.quantity}</Text>
                        <Text style={styles.itemEach}>₹{item.price} each</Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <View style={styles.orderTotalBar}>
                <Text style={styles.orderTotalLabel}>Order total</Text>
                <Text style={styles.orderTotalVal}>₹{order.totalAmount}</Text>
              </View>
            </View>
          </Reveal>

          {/* Delivery address */}
          <Reveal delay={160}>
            <View style={styles.card}>
              <SectionHeader icon={MapPin} title="Delivery address" />
              <View style={styles.cardBody}>
                <Text style={styles.addrText}>{order.deliveryAddress}</Text>
                <Text style={styles.addrCity}>{order.city}</Text>
                <View style={styles.addrPhoneRow}>
                  <Phone size={12} color={C.faint} strokeWidth={1.9} />
                  <Text style={styles.addrPhone}>{order.phoneNumber}</Text>
                </View>
              </View>
            </View>
          </Reveal>

          {/* Payment info */}
          <Reveal delay={200}>
            <View style={styles.card}>
              <SectionHeader icon={CreditCard} title="Payment" />
              <View style={[styles.cardBody, styles.payRows]}>
                <View style={styles.payRow}>
                  <Text style={styles.payLabel}>Method</Text>
                  <Text style={styles.payMethod}>{order.paymentMethod}</Text>
                </View>
                <View style={styles.payRow}>
                  <Text style={styles.payLabel}>Status</Text>
                  <View style={[styles.badge, { backgroundColor: payStyle.bg }]}>
                    <Text style={[styles.badgeText, { color: payStyle.text }]}>
                      {prettyStatus(order.paymentStatus)}
                    </Text>
                  </View>
                </View>
                {!!order.transactionId && (
                  <View style={styles.payRow}>
                    <Text style={styles.payLabel}>Transaction ID</Text>
                    <Text style={styles.monoVal} numberOfLines={1}>
                      {order.transactionId}
                    </Text>
                  </View>
                )}
                {!!order.razorpayPaymentId && (
                  <View style={styles.payRow}>
                    <Text style={styles.payLabel}>Payment ID</Text>
                    <Text style={styles.monoVal} numberOfLines={1}>
                      {order.razorpayPaymentId}
                    </Text>
                  </View>
                )}
                <View style={[styles.payRow, styles.payTotalBorder]}>
                  <Text style={styles.payTotalLabel}>Total</Text>
                  <Text style={styles.payTotalVal}>₹{order.totalAmount}</Text>
                </View>
              </View>
            </View>
          </Reveal>

          {/* Pay now */}
          {canPay && (
            <Reveal delay={240}>
              <View style={styles.card}>
                <View style={styles.actionCard}>
                  <View>
                    <Text style={styles.actionTitle}>Complete your payment</Text>
                    <Text style={styles.actionSub}>
                      Your order is reserved. Pay ₹{order.totalAmount} to confirm it.
                    </Text>
                  </View>
                  <Pressable
                    onPress={handlePayNow}
                    disabled={paymentLoading}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      paymentLoading && styles.dim,
                      pressed && styles.pressed,
                    ]}
                  >
                    {paymentLoading ? (
                      <ActivityIndicator size="small" color={C.surface} />
                    ) : (
                      <CreditCard size={16} color={C.surface} strokeWidth={1.9} />
                    )}
                    <Text style={styles.primaryBtnText}>
                      {paymentLoading ? 'Opening payment…' : `Pay ₹${order.totalAmount}`}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Reveal>
          )}

          {/* Cancel */}
          {canCancel && (
            <Reveal delay={240}>
              <View style={styles.card}>
                <View style={styles.actionCard}>
                  <View>
                    <Text style={styles.actionTitle}>Need to cancel?</Text>
                    <Text style={styles.actionSub}>
                      You can cancel this order until it ships.
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setShowConfirmCancel(true)}
                    disabled={cancelling}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.dangerBtnFull,
                      cancelling && styles.dim,
                      pressed && styles.pressed,
                    ]}
                  >
                    {cancelling ? (
                      <ActivityIndicator size="small" color={C.danger} />
                    ) : (
                      <Ban size={16} color={C.danger} strokeWidth={1.9} />
                    )}
                    <Text style={styles.dangerBtnText}>
                      {cancelling ? 'Cancelling…' : 'Cancel order'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Reveal>
          )}

          {/* Secondary actions */}
          <View style={styles.footerRow}>
            <Pressable
              onPress={handleDownloadInvoice}
              disabled={invoiceLoading}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.secondaryBtn,
                invoiceLoading && styles.dim,
                pressed && styles.pressed,
              ]}
            >
              {invoiceLoading ? (
                <ActivityIndicator size="small" color={C.textSecondary} />
              ) : (
                <FileDown size={15} color={C.textSecondary} strokeWidth={1.9} />
              )}
              <Text style={styles.secondaryBtnText}>
                {invoiceLoading ? 'Generating…' : 'Download invoice'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('Contact')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            >
              <MessageCircle size={15} color={C.textSecondary} strokeWidth={1.9} />
              <Text style={styles.secondaryBtnText}>Need help?</Text>
            </Pressable>
          </View>

          {canDelete && (
            <Pressable
              onPress={() => setShowConfirmDelete(true)}
              disabled={deleting}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.dangerBtnFull,
                deleting && styles.dim,
                pressed && styles.pressed,
              ]}
            >
              {deleting ? (
                <ActivityIndicator size="small" color={C.danger} />
              ) : (
                <Trash2 size={16} color={C.danger} strokeWidth={1.9} />
              )}
              <Text style={styles.dangerBtnText}>{deleting ? 'Deleting…' : 'Delete order'}</Text>
            </Pressable>
          )}
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>

      <ConfirmDialog
        visible={showConfirmCancel}
        icon={<XCircle size={22} color={C.error} strokeWidth={1.9} />}
        title="Cancel this order?"
        message="This can't be undone."
        confirmLabel="Cancel order"
        onCancel={() => setShowConfirmCancel(false)}
        onConfirm={handleCancelOrder}
        loading={cancelling}
      />

      <ConfirmDialog
        visible={showConfirmDelete}
        icon={<Trash2 size={22} color={C.error} strokeWidth={1.9} />}
        title="Delete this order?"
        message="It will be removed from your order history for good. This can't be undone."
        confirmLabel="Delete order"
        onCancel={() => setShowConfirmDelete(false)}
        onConfirm={handleDeleteOrder}
        loading={deleting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: C.background },
  centerBox: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, padding: 16, paddingBottom: 24, gap: 16 },

  /* Top bar */
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  allOrdersPill: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allOrdersText: { fontSize: 12, fontWeight: '700', color: C.primary },
  title: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },

  /* Error state */
  emptyCard: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 36,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: C.text, textAlign: 'center', marginBottom: 6 },
  iconBoxLg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Cards */
  card: {
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  cardBody: { padding: 16 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: C.text },
  iconBoxSm: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
  },

  /* Summary */
  summaryPad: { padding: 16, gap: 2 },
  orderNumber: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  placedDate: { fontSize: 12, color: C.muted },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  adminOriginBadge: { backgroundColor: C.primarySoft },
  adminOriginText: { color: C.primary, textTransform: 'none' },

  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  feedbackText: { flex: 1, fontSize: 13 },

  /* Timeline */
  timelineWrap: { paddingHorizontal: 12, paddingTop: 18, paddingBottom: 16 },
  track: {
    position: 'absolute',
    top: 32,
    left: '12.5%',
    right: '12.5%',
    height: 2,
    backgroundColor: C.border,
  },
  trackFill: { height: 2, backgroundColor: C.primary },
  timelineRow: { flexDirection: 'row' },
  stepCol: { flex: 1, alignItems: 'center', gap: 8 },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
    borderWidth: 2,
    borderColor: C.border,
  },
  stepDotDone: { backgroundColor: C.primary, borderColor: C.primary },
  stepDotActive: { borderColor: '#BFDBFE' },
  stepInnerIdle: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D1D5DB' },
  stepLabel: { fontSize: 11, fontWeight: '600', color: C.faint, textTransform: 'capitalize' },

  /* Cancelled */
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: C.dangerSoft,
  },
  cancelledIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
  },
  cancelledTitle: { fontSize: 14, fontWeight: '700', color: C.danger },
  cancelledSub: { fontSize: 12, color: C.muted, marginTop: 1 },

  /* Items */
  itemsWrap: { paddingHorizontal: 16 },
  orderItemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: C.border },
  itemThumb: {
    width: 56,
    height: 56,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: C.fill,
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  itemName: { fontSize: 13, fontWeight: '600', color: C.textStrong, lineHeight: 18 },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  sizeTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: C.fill,
  },
  sizeTagText: { fontSize: 11, fontWeight: '600', color: C.textSecondary },
  qtyLabel: { fontSize: 12, color: C.faint },
  itemPriceCol: { alignItems: 'flex-end' },
  itemTotal: { fontSize: 14, fontWeight: '700', color: C.text },
  itemEach: { fontSize: 11, color: C.faint, marginTop: 1 },

  orderTotalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: C.background,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  orderTotalLabel: { fontSize: 14, fontWeight: '700', color: C.textSecondary },
  orderTotalVal: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3 },

  /* Address */
  addrText: { fontSize: 14, fontWeight: '500', color: C.textStrong, lineHeight: 20 },
  addrCity: { fontSize: 13, color: C.muted, marginTop: 2 },
  addrPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  addrPhone: { fontSize: 13, color: C.muted },

  /* Payment */
  payRows: { gap: 10 },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  payLabel: { fontSize: 13, color: C.muted },
  payMethod: { fontSize: 13, fontWeight: '600', color: C.textSecondary, textTransform: 'capitalize' },
  monoVal: { fontSize: 12, color: C.textSecondary, maxWidth: '60%' },
  payTotalBorder: { paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  payTotalLabel: { fontSize: 14, fontWeight: '700', color: C.textSecondary },
  payTotalVal: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3 },

  /* Actions */
  actionCard: { padding: 16, gap: 14 },
  actionTitle: { fontSize: 14, fontWeight: '700', color: C.text },
  actionSub: { fontSize: 12, lineHeight: 17, color: C.muted, marginTop: 2 },

  primaryBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: C.primary,
  },
  primaryBtnFull: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: C.primary,
  },
  primaryBtnText: { color: C.surface, fontSize: 14, fontWeight: '700' },

  dangerBtnFull: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: C.dangerSoft,
  },
  dangerBtnText: { color: C.danger, fontSize: 14, fontWeight: '700' },

  footerRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: C.fill,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: C.textSecondary },

  /* Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: C.scrim,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    padding: 20,
    borderRadius: 20,
    backgroundColor: C.surface,
    alignItems: 'center',
    gap: 6,
  },
  modalIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.dangerSoft,
    marginBottom: 6,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3, textAlign: 'center' },
  modalMsg: { fontSize: 13, lineHeight: 18, color: C.muted, textAlign: 'center' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  modalCancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.fill,
  },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: C.textSecondary },
  modalConfirmBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.error,
  },
  modalConfirmText: { fontSize: 14, fontWeight: '700', color: C.surface },

  /* States */
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  dim: { opacity: 0.5 },
});