// src/screens/OrderDetailScreen.jsx  (port of web OrderDetail.jsx)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  ArrowLeft,
  Ban,
  CheckCircle,
  Clock,
  CreditCard,
  FileDown,
  MapPin,
  Package,
  Phone,
  ShoppingBag,
  Trash2,
  Truck,
  XCircle,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import RazorpayCheckout from 'react-native-razorpay';
import { generateInvoice } from '@/utils/generateInvoice';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const STATUS_STEPS = ['placed', 'processing', 'shipped', 'delivered'];

const STATUS_STYLES = {
  placed: { bg: '#DBEAFE', text: '#1D4ED8', Icon: Clock, label: 'Placed' },
  processing: { bg: '#FEF9C3', text: '#A16207', Icon: AlertCircle, label: 'Processing' },
  shipped: { bg: '#F3E8FF', text: '#7E22CE', Icon: Truck, label: 'Shipped' },
  delivered: { bg: '#DCFCE7', text: '#15803D', Icon: CheckCircle, label: 'Delivered' },
  cancelled: { bg: '#FEE2E2', text: '#B91C1C', Icon: XCircle, label: 'Cancelled' },
};

const PAYMENT_STATUS_STYLES = {
  pending: { bg: '#FEF9C3', text: '#A16207' },
  paid: { bg: '#DCFCE7', text: '#15803D' },
  failed: { bg: '#FEE2E2', text: '#B91C1C' },
  refund_initiated: { bg: '#FFEDD5', text: '#C2410C' },
  refund_completed: { bg: '#CCFBF1', text: '#0F766E' },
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

const ConfirmDialog = ({
  visible,
  icon,
  title,
  message,
  confirmLabel,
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
          <View style={styles.modalHeader}>
            <View style={styles.iconChipLg}>{icon}</View>
            <View style={styles.flex1}>
              <Text style={styles.modalTitle}>{title}</Text>
              <Text style={styles.modalMsg}>{message}</Text>
            </View>
          </View>
          <View style={styles.modalActions}>
            <Pressable
              onPress={onCancel}
              disabled={loading}
              style={({ pressed }) => [
                styles.modalCancelBtn,
                loading && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={loading}
              style={({ pressed }) => [
                styles.modalConfirmBtn,
                loading && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {loading && <ActivityIndicator size="small" color="#fff" />}
              <Text style={styles.modalConfirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default function OrderDetailScreen() {
  const { id } = useRoute().params;
  const navigation = useNavigation();
  const { user, loading: authLoading } = useAuth();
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
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await API.get(`/api/v1/orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load order'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    fetchOrder();
  }, [id, user, authLoading, navigation, fetchOrder]);

  const handleCancelOrder = async () => {
    setCancelling(true);
    setCancelError('');
    setShowConfirmCancel(false);
    try {
      const res = await API.patch(`/api/v1/orders/${id}/cancel`);
      setOrder(res.data.data);
      setCancelSuccess('Order cancelled successfully.');
    } catch (err) {
      setCancelError(getErrorMessage(err, 'Failed to cancel order.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleDeleteOrder = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      await API.delete(`/api/v1/orders/${id}`);
      navigation.navigate('Profile', { orderDeleted: true });
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Failed to delete order.'));
      setShowConfirmDelete(false);
      setDeleting(false);
    }
  };

  const handlePayNow = async () => {
    setPaymentLoading(true);
    setPaymentError('');
    try {
      const res = await API.post('/api/v1/payment/create-order', {
        orderId: order._id,
      });
      const { razorpayOrderId, amount, currency, key } = res.data.data || {};
      if (!razorpayOrderId || !key) {
        setPaymentError('Could not start payment session. Try again.');
        return;
      }

      const options = {
        key,
        amount: String(amount),
        currency: currency || 'INR',
        order_id: razorpayOrderId,
        name: 'Skool Box',
        description: `Order #${order.orderNumber || order._id.slice(-6).toUpperCase()}`,
        prefill: {
          contact: order.phoneNumber || '',
          email: user?.email || '',
          name: user?.username || '',
        },
        theme: { color: BLUE },
      };

      let paymentResponse;
      try {
        paymentResponse = await RazorpayCheckout.open(options);
      } catch {
        try {
          const failRes = await API.post('/api/v1/payment/failure', {
            razorpay_order_id: razorpayOrderId,
          });
          if (failRes.data?.data) setOrder(failRes.data.data);
          setPaymentError('Payment cancelled. Order has been cancelled.');
        } catch {
          setPaymentError('Something went wrong. Please contact support.');
        }
        return;
      }

      try {
        const verifyRes = await API.post('/api/v1/payment/verify', {
          razorpay_order_id: paymentResponse.razorpay_order_id,
          razorpay_payment_id: paymentResponse.razorpay_payment_id,
          razorpay_signature: paymentResponse.razorpay_signature,
        });
        setOrder(verifyRes.data.data);
      } catch {
        setPaymentError('Payment verification failed. Contact support.');
      }
    } catch (err) {
      setPaymentError(getErrorMessage(err, 'Failed to initiate payment'));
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
      Alert.alert('Invoice Error', getErrorMessage(err, 'Failed to generate invoice PDF.'));
    } finally {
      setInvoiceLoading(false);
    }
  };

  const currentStepIndex = STATUS_STEPS.indexOf(order?.orderStatus);
  const isCancelled = order?.orderStatus === 'cancelled';
  const canCancel =
    order?.orderStatus === 'placed' || order?.orderStatus === 'processing';
  const canPay =
    order?.paymentMethod === 'online' &&
    order?.paymentStatus === 'pending' &&
    order?.orderStatus === 'placed';
  const canDelete =
    !!order &&
    ['delivered', 'cancelled'].includes(order.orderStatus) &&
    order.paymentStatus !== 'refund_initiated';

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.scrollContent}>
          <Pulse style={{ height: 32, width: 130, borderRadius: 10 }} />
          <Pulse style={{ height: 100, borderRadius: 20 }} />
          <Pulse style={{ height: 140, borderRadius: 20 }} />
          <Pulse style={{ height: 180, borderRadius: 20 }} />
        </View>
      </View>
    );
  }

  if (error || !order) {
    return (
      <View style={[styles.page, styles.centerBox]}>
        <View style={styles.emptyCard}>
          <AlertCircle size={40} color="#F87171" />
          <Text style={styles.errorStateText}>{error || 'Order not found'}</Text>
          <Pressable
            onPress={() => navigation.navigate('Profile')}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Back to Profile</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const status = STATUS_STYLES[order.orderStatus] || STATUS_STYLES.placed;
  const StatusIcon = status.Icon;
  const payStyle = PAYMENT_STATUS_STYLES[order.paymentStatus] || {
    bg: '#F3F4F6',
    text: '#4B5563',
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
        <Pressable
          onPress={() => navigation.navigate('Profile')}
          style={styles.backLink}
        >
          <ArrowLeft size={16} color="#4B5563" />
          <Text style={styles.backLinkText}>Back to Profile</Text>
        </Pressable>

        {/* Header */}
        <Reveal>
          <View style={styles.glassCard}>
            <View style={styles.cardPad}>
              <View style={styles.pill}>
                <View style={styles.pillDot} />
                <Text style={styles.pillText}>Order</Text>
              </View>
              <View style={styles.headerRow}>
                <View style={styles.flex1}>
                  <Text style={styles.orderNumber}>
                    #{order.orderNumber || order._id.slice(-6).toUpperCase()}
                  </Text>
                  <Text style={styles.placedDate}>
                    Placed on {formatDate(order.createdAt)}
                  </Text>
                </View>
                <View style={styles.badgeGroup}>
                  <View style={[styles.badge, { backgroundColor: status.bg }]}>
                    <StatusIcon size={13} color={status.text} />
                    <Text style={[styles.badgeText, { color: status.text }]}>
                      {status.label}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: payStyle.bg }]}>
                    <Text style={[styles.badgeText, { color: payStyle.text }]}>
                      {order.paymentStatus}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </Reveal>

        {/* Feedback */}
        {!!cancelError && (
          <View style={styles.feedbackCard}>
            <AlertCircle size={15} color="#DC2626" />
            <Text style={[styles.feedbackText, { color: '#DC2626' }]}>{cancelError}</Text>
          </View>
        )}
        {!!cancelSuccess && (
          <View style={styles.feedbackCard}>
            <CheckCircle size={15} color="#15803D" />
            <Text style={[styles.feedbackText, { color: '#15803D' }]}>{cancelSuccess}</Text>
          </View>
        )}
        {!!paymentError && (
          <View style={styles.feedbackCard}>
            <AlertCircle size={15} color="#DC2626" />
            <Text style={[styles.feedbackText, { color: '#DC2626' }]}>{paymentError}</Text>
          </View>
        )}
        {!!deleteError && (
          <View style={styles.feedbackCard}>
            <AlertCircle size={15} color="#DC2626" />
            <Text style={[styles.feedbackText, { color: '#DC2626' }]}>{deleteError}</Text>
          </View>
        )}

        {/* Status Timeline */}
        {!isCancelled ? (
          <Reveal delay={60}>
            <View style={styles.glassCard}>
              <View style={styles.cardPad}>
                <View style={styles.pill}>
                  <View style={styles.pillDot} />
                  <Text style={styles.pillText}>Progress</Text>
                </View>
                <View style={styles.timeline}>
                  <View style={styles.timelineTrack} />
                  <View
                    style={[
                      styles.timelineFill,
                      {
                        width:
                          currentStepIndex >= 0
                            ? `${(currentStepIndex / (STATUS_STEPS.length - 1)) * 100}%`
                            : '0%',
                      },
                    ]}
                  />
                  {STATUS_STEPS.map((step, i) => {
                    const isDone = i <= currentStepIndex;
                    const isActive = i === currentStepIndex;
                    return (
                      <View key={step} style={styles.stepCol}>
                        <View
                          style={[
                            styles.stepDot,
                            isDone ? styles.stepDotDone : styles.stepDotIdle,
                            isActive && styles.stepDotActive,
                          ]}
                        >
                          {isDone ? (
                            <CheckCircle size={15} color="#fff" />
                          ) : (
                            <View style={styles.stepInnerIdle} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.stepLabel,
                            { color: isDone ? BLUE_DARK : '#9CA3AF' },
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
              <View style={styles.iconChipRed}>
                <XCircle size={18} color="#EF4444" />
              </View>
              <View>
                <Text style={styles.cancelledTitle}>Order Cancelled</Text>
                <Text style={styles.cancelledSub}>This order has been cancelled.</Text>
              </View>
            </View>
          </Reveal>
        )}

        {/* Order Items */}
        <Reveal delay={120}>
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.iconChipSm}>
                <Package size={14} color={BLUE} />
              </View>
              <Text style={styles.sectionTitle}>
                Items ({order.orderItems?.length || 0})
              </Text>
            </View>

            <View style={styles.itemsWrap}>
              {order.orderItems?.map((item, i) => {
                const name = item.product?.name || 'Product';
                const image = item.product?.images?.[0];
                const prodId = item.product?._id;
                return (
                  <View
                    key={i}
                    style={[styles.orderItemRow, i > 0 && styles.rowBorder]}
                  >
                    <Pressable
                      onPress={() =>
                        prodId && navigation.navigate('ProductDetail', { id: prodId })
                      }
                      style={styles.itemThumb}
                    >
                      {image ? (
                        <Image source={{ uri: image }} style={styles.thumbImg} resizeMode="cover" />
                      ) : (
                        <View style={styles.thumbFallback}>
                          <ShoppingBag size={18} color="#93C5FD" />
                        </View>
                      )}
                    </Pressable>

                    <View style={styles.flex1}>
                      <Pressable
                        onPress={() =>
                          prodId && navigation.navigate('ProductDetail', { id: prodId })
                        }
                      >
                        <Text style={styles.itemName} numberOfLines={1}>
                          {name}
                        </Text>
                      </Pressable>
                      <View style={styles.itemMetaRow}>
                        <View style={styles.sizeTag}>
                          <Text style={styles.sizeTagText}>Size: {item.size}</Text>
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
              <Text style={styles.orderTotalLabel}>Order Total</Text>
              <Text style={styles.orderTotalVal}>₹{order.totalAmount}</Text>
            </View>
          </View>
        </Reveal>

        {/* Delivery Address */}
        <Reveal delay={160}>
          <View style={styles.glassCard}>
            <View style={styles.cardPad}>
              <View style={[styles.sectionTitleRow, { marginBottom: 10 }]}>
                <View style={styles.iconChipSm}>
                  <MapPin size={14} color={BLUE} />
                </View>
                <Text style={styles.sectionTitle}>Delivery Address</Text>
              </View>
              <Text style={styles.addrText}>{order.deliveryAddress}</Text>
              <Text style={styles.addrCity}>{order.city}</Text>
              <View style={styles.addrPhoneRow}>
                <Phone size={11} color="#9CA3AF" />
                <Text style={styles.addrPhone}>{order.phoneNumber}</Text>
              </View>
            </View>
          </View>
        </Reveal>

        {/* Payment Info */}
        <Reveal delay={200}>
          <View style={styles.glassCard}>
            <View style={styles.cardPad}>
              <View style={[styles.sectionTitleRow, { marginBottom: 12 }]}>
                <View style={styles.iconChipSm}>
                  <CreditCard size={14} color={BLUE} />
                </View>
                <Text style={styles.sectionTitle}>Payment Info</Text>
              </View>
              <View style={styles.payRows}>
                <View style={styles.payRow}>
                  <Text style={styles.payLabel}>Method</Text>
                  <Text style={styles.payMethod}>{order.paymentMethod}</Text>
                </View>
                <View style={styles.payRow}>
                  <Text style={styles.payLabel}>Status</Text>
                  <View style={[styles.payBadge, { backgroundColor: payStyle.bg }]}>
                    <Text style={[styles.payBadgeText, { color: payStyle.text }]}>
                      {order.paymentStatus}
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
                  <Text style={styles.payLabel}>Total Paid</Text>
                  <Text style={styles.payTotalVal}>₹{order.totalAmount}</Text>
                </View>
              </View>
            </View>
          </View>
        </Reveal>

        {/* Pay Now card */}
        {canPay && (
          <Reveal delay={240}>
            <View style={styles.glassCard}>
              <View style={styles.actionCard}>
                <View style={styles.flex1}>
                  <Text style={styles.actionTitle}>Complete your payment</Text>
                  <Text style={styles.actionSub}>
                    Your order is reserved. Pay ₹{order.totalAmount} to confirm it.
                  </Text>
                </View>
                <Pressable
                  onPress={handlePayNow}
                  disabled={paymentLoading}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    paymentLoading && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {paymentLoading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <CreditCard size={14} color="#fff" />
                  )}
                  <Text style={styles.primaryBtnText}>
                    {paymentLoading ? 'Loading...' : `Pay ₹${order.totalAmount}`}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Reveal>
        )}

        {/* Cancel Order */}
        {canCancel && (
          <Reveal delay={240}>
            <View style={styles.glassCard}>
              <View style={styles.actionCard}>
                <View style={styles.flex1}>
                  <Text style={styles.actionTitle}>Need to cancel?</Text>
                  <Text style={styles.actionSub}>
                    You can cancel this order as it hasn't been shipped yet.
                  </Text>
                </View>
                <Pressable
                  onPress={() => setShowConfirmCancel(true)}
                  disabled={cancelling}
                  style={({ pressed }) => [
                    styles.dangerOutlineBtn,
                    cancelling && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {cancelling ? (
                    <ActivityIndicator size="small" color="#DC2626" />
                  ) : (
                    <Ban size={14} color="#DC2626" />
                  )}
                  <Text style={styles.dangerBtnText}>
                    {cancelling ? 'Cancelling...' : 'Cancel Order'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </Reveal>
        )}

        {/* Invoice + Delete */}
        <View style={styles.footerRow}>
          <Pressable
            onPress={handleDownloadInvoice}
            disabled={invoiceLoading}
            style={({ pressed }) => [
              styles.invoiceBtn,
              invoiceLoading && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {invoiceLoading ? (
              <ActivityIndicator size="small" color={BLUE_DARK} />
            ) : (
              <FileDown size={13} color={BLUE_DARK} />
            )}
            <Text style={styles.invoiceBtnText}>
              {invoiceLoading ? 'Generating...' : 'Download Invoice'}
            </Text>
          </Pressable>

          {canDelete && (
            <Pressable
              onPress={() => setShowConfirmDelete(true)}
              disabled={deleting}
              style={({ pressed }) => [
                styles.deleteOrderBtn,
                deleting && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {deleting ? (
                <ActivityIndicator size="small" color="#DC2626" />
              ) : (
                <Trash2 size={13} color="#DC2626" />
              )}
              <Text style={styles.deleteOrderText}>
                {deleting ? 'Deleting...' : 'Delete Order'}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => navigation.navigate('Contact')}
            style={({ pressed }) => [styles.invoiceBtn, pressed && styles.pressed]}
          >
            <Text style={styles.invoiceBtnText}>Need Help?</Text>
          </Pressable>
        </View>
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>

      <ConfirmDialog
        visible={showConfirmCancel}
        icon={<XCircle size={20} color="#EF4444" />}
        title="Cancel Order?"
        message="This action cannot be undone."
        confirmLabel="Yes, Cancel"
        onCancel={() => setShowConfirmCancel(false)}
        onConfirm={handleCancelOrder}
        loading={cancelling}
      />

      <ConfirmDialog
        visible={showConfirmDelete}
        icon={<Trash2 size={20} color="#EF4444" />}
        title="Permanently Delete Order?"
        message="This will remove the order from your history forever. This cannot be undone."
        confirmLabel="Yes, Delete"
        onCancel={() => setShowConfirmDelete(false)}
        onConfirm={handleDeleteOrder}
        loading={deleting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#EFF6FF' },
  centerBox: { alignItems: 'center', justifyContent: 'center', padding: 24 },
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
  scrollContent: { flex: 1, padding: 16, paddingBottom: 24, gap: 14 },

  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backLinkText: { fontSize: 13, fontWeight: '700', color: '#4B5563' },

  emptyCard: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 28,
    paddingVertical: 36,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  errorStateText: { fontSize: 15, color: '#4B5563', textAlign: 'center' },

  glassCard: {
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    overflow: 'hidden',
    shadowColor: BLUE,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  cardPad: { padding: 16 },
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
    marginBottom: 10,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: BLUE_DARK,
  },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' },
  orderNumber: { fontSize: 19, fontWeight: '900', color: '#111827' },
  placedDate: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },

  feedbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  feedbackText: { fontSize: 13, flex: 1 },

  timeline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    position: 'relative',
    marginTop: 6,
  },
  timelineTrack: {
    position: 'absolute',
    top: 15,
    left: 16,
    right: 16,
    height: 2,
    backgroundColor: '#E5EDFB',
  },
  timelineFill: {
    position: 'absolute',
    top: 15,
    left: 16,
    height: 2,
    backgroundColor: BLUE,
  },
  stepCol: { alignItems: 'center', gap: 6, zIndex: 1 },
  stepDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  stepDotDone: { backgroundColor: BLUE, borderColor: BLUE },
  stepDotIdle: { backgroundColor: '#fff', borderColor: '#E5EDFB' },
  stepDotActive: { borderColor: '#93C5FD' },
  stepInnerIdle: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D1D5DB' },
  stepLabel: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },

  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  iconChipRed: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.14)',
  },
  cancelledTitle: { fontSize: 14, fontWeight: '800', color: '#B91C1C' },
  cancelledSub: { fontSize: 12, color: '#EF4444' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F8',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  iconChipSm: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  iconChipLg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.12)',
  },

  itemsWrap: { paddingHorizontal: 16 },
  orderItemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowBorder: { borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  itemThumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#EFF6FF',
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  itemName: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  itemMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  sizeTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  sizeTagText: { fontSize: 11, fontWeight: '700', color: BLUE_DARK },
  qtyLabel: { fontSize: 12, color: '#9CA3AF' },
  itemPriceCol: { alignItems: 'flex-end' },
  itemTotal: { fontSize: 14, fontWeight: '900', color: '#111827' },
  itemEach: { fontSize: 11, color: '#9CA3AF' },

  orderTotalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#F8FAFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF2F8',
  },
  orderTotalLabel: { fontSize: 14, fontWeight: '700', color: '#374151' },
  orderTotalVal: { fontSize: 18, fontWeight: '900', color: BLUE_DARK },

  addrText: { fontSize: 14, fontWeight: '600', color: '#1F2937', lineHeight: 20 },
  addrCity: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  addrPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  addrPhone: { fontSize: 12, color: '#9CA3AF' },

  payRows: { gap: 8 },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  payLabel: { fontSize: 12, color: '#9CA3AF' },
  payMethod: { fontSize: 12, fontWeight: '700', color: '#374151', textTransform: 'uppercase' },
  payBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  payBadgeText: { fontSize: 11, fontWeight: '700' },
  monoVal: { fontSize: 12, color: '#4B5563', maxWidth: '60%' },
  payTotalBorder: { paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  payTotalVal: { fontSize: 14, fontWeight: '900', color: BLUE_DARK },

  actionCard: { padding: 16, gap: 12 },
  actionTitle: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  actionSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: BLUE,
  },
  primaryBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  dangerOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  dangerBtnText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },

  footerRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' },
  invoiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  invoiceBtnText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },
  deleteOrderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteOrderText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    padding: 20,
    borderRadius: 20,
    backgroundColor: '#fff',
    gap: 16,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalMsg: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  modalCancelText: { fontSize: 13, fontWeight: '700', color: '#4B5563' },
  modalConfirmBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
  },
  modalConfirmText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },
});
