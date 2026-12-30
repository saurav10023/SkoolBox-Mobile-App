import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  FileDown,
  KeyRound,
  MapPin,
  Phone,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react-native';
import { getErrorMessage } from '@/api/axios';
import { generateInvoice } from '@/utils/generateInvoice';

const formatCurrency = amount => `₹${Number(amount || 0).toLocaleString('en-IN')}`;
const formatDeliveryLine = ({ deliveryAddress, city, pincode }) => {
  const addr = String(deliveryAddress || '').trim();
  const c = String(city || '').trim();
  let base = addr;
  if (addr && c) {
    base = addr.toLowerCase().includes(c.toLowerCase()) ? addr : `${addr}, ${c}`;
  } else {
    base = addr || c;
  }
  return pincode ? `${base} - ${pincode}` : base;
};
const formatStatusLabel = value =>
  String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());

export async function shareUserCredentials({ user, plainPassword, forOrder = false }) {
  if (!user) return;
  const intro = forOrder
    ? 'Your Skool Box account is ready for your order:'
    : 'Your Skool Box account is ready:';
  const lines = [
    intro,
    '',
    `User ID: ${user.username || ''}`,
    `Mobile: ${user.mobileNumber || ''}`,
    `Password: ${plainPassword || ''}`,
  ];
  if (user.role === 'admin') {
    lines.push('Role: Admin');
  }
  lines.push(
    '',
    forOrder
      ? 'Sign in with your User ID or Mobile number to view and track your order in your profile.'
      : 'Sign in with your User ID or Mobile number to access your Skool Box account.',
  );

  try {
    await Share.share({
      title: 'Skool Box Login Details',
      message: lines.join('\n'),
    });
  } catch {
    // User dismissed share sheet
  }
}

export async function shareOrderSummary(order) {
  if (!order) return;
  const orderLabel =
    order.orderNumber || (order._id ? order._id.slice(-6).toUpperCase() : 'ORDER');
  const items = Array.isArray(order.orderItems) ? order.orderItems : [];
  const itemLines = items.map(it => {
    const name = it.product?.name || it.name || 'Product';
    const qty = Number(it.quantity || 1);
    const price = Number(it.price || 0);
    return `• ${name} (${it.size}) × ${qty} — ${formatCurrency(price * qty)}`;
  });

  const payMethodText =
    order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment';
  const addressLine = formatDeliveryLine(order);

  const lines = [
    'Your Skool Box order has been placed!',
    '',
    `Order #${orderLabel}`,
    `Customer: ${order.customerName || 'Customer'}${order.phoneNumber ? ` (${order.phoneNumber})` : ''}`,
    ...(itemLines.length > 0 ? ['Items:', ...itemLines] : []),
    `Total: ${formatCurrency(order.totalAmount)}`,
    `Status: ${formatStatusLabel(order.orderStatus || 'placed')}`,
    `Payment: ${payMethodText} (${formatStatusLabel(order.paymentStatus || 'pending')})`,
    ...(addressLine ? [`Delivery: ${addressLine}`] : []),
  ];

  try {
    await Share.share({
      title: `Skool Box Order #${orderLabel}`,
      message: lines.join('\n'),
    });
  } catch {
    // User dismissed share sheet
  }
}

export function UserCreatedView({
  user,
  plainPassword,
  forOrder = false,
  onDone,
  doneLabel = 'Done',
}) {
  const displayUsername = user?.username || '';
  const displayMobile = user?.mobileNumber || '';
  const displayPassword = plainPassword || '';

  return (
    <View style={styles.formGap}>
      <View style={styles.credBox}>
        <View style={styles.credRow}>
          <View style={styles.credLabelWrap}>
            <User size={14} color="#64748B" />
            <Text style={styles.credLabel}>User ID</Text>
          </View>
          <Text style={styles.credValue} selectable>
            {displayUsername}
          </Text>
        </View>
        <View style={styles.credDivider} />
        <View style={styles.credRow}>
          <View style={styles.credLabelWrap}>
            <Phone size={14} color="#64748B" />
            <Text style={styles.credLabel}>Mobile</Text>
          </View>
          <Text style={styles.credValue} selectable>
            {displayMobile}
          </Text>
        </View>
        <View style={styles.credDivider} />
        <View style={styles.credRow}>
          <View style={styles.credLabelWrap}>
            <KeyRound size={14} color="#64748B" />
            <Text style={styles.credLabel}>Password</Text>
          </View>
          <Text style={styles.credValue} selectable>
            {displayPassword}
          </Text>
        </View>
        {user?.role === 'admin' && (
          <>
            <View style={styles.credDivider} />
            <View style={styles.credRow}>
              <View style={styles.credLabelWrap}>
                <ShieldCheck size={14} color="#64748B" />
                <Text style={styles.credLabel}>Role</Text>
              </View>
              <Text style={styles.credValue}>Admin</Text>
            </View>
          </>
        )}
      </View>

      <Pressable
        onPress={() => shareUserCredentials({ user, plainPassword, forOrder })}
        style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
      >
        <Share2 size={16} color="#2563EB" />
        <Text style={styles.shareBtnText}>Share ID & Password</Text>
      </Pressable>
      <Pressable
        onPress={onDone}
        style={({ pressed }) => [styles.proceedBtn, pressed && styles.pressed]}
      >
        <Text style={styles.proceedBtnText}>{doneLabel}</Text>
      </Pressable>
    </View>
  );
}

export function CreatedUserModal({ visible, user, plainPassword, onClose }) {
  const insets = useSafeAreaInsets();
  const isAdminUser = user?.role === 'admin';

  const handleClose = () => {
    Keyboard.dismiss();
    onClose?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={[styles.backdrop, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.dialogCard}>
            <Pressable
              onPress={handleClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={styles.closeBtn}
            >
              <X size={16} color="#64748B" />
            </Pressable>

            <View style={[styles.dialogIconBox, styles.dialogIconBoxSuccess]}>
              <CheckCircle2 size={24} color="#15803D" />
            </View>

            <Text style={styles.dialogTitle}>
              {isAdminUser ? 'Admin Account Created' : 'User Created'}
            </Text>
            <Text style={styles.dialogSubtitle}>
              Share this User ID and password so they can sign in to Skool Box.
            </Text>

            <UserCreatedView
              user={user}
              plainPassword={plainPassword}
              onDone={handleClose}
              doneLabel="Done"
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

export function CreatedOrderModal({ visible, order, onClose }) {
  const insets = useSafeAreaInsets();
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    if (visible) {
      setGeneratingPdf(false);
      setPdfError('');
    }
  }, [visible, order]);

  const handleClose = () => {
    if (generatingPdf) return;
    Keyboard.dismiss();
    onClose?.();
  };

  const handleSharePdf = async () => {
    if (!order || generatingPdf) return;
    setGeneratingPdf(true);
    setPdfError('');
    try {
      await generateInvoice(order);
    } catch (err) {
      setPdfError(getErrorMessage(err, 'Could not generate invoice PDF.'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  const orderLabel =
    order?.orderNumber || (order?._id ? order._id.slice(-6).toUpperCase() : 'ORDER');
  const items = Array.isArray(order?.orderItems) ? order.orderItems : [];
  const addressLine = order ? formatDeliveryLine(order) : '';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View style={[styles.backdrop, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.dialogCard}>
            <Pressable
              onPress={handleClose}
              disabled={generatingPdf}
              hitSlop={10}
              accessibilityLabel="Close"
              style={styles.closeBtn}
            >
              <X size={16} color="#64748B" />
            </Pressable>

            <View style={[styles.dialogIconBox, styles.dialogIconBoxSuccess]}>
              <CheckCircle2 size={24} color="#15803D" />
            </View>

            <Text style={styles.dialogTitle}>Order Created</Text>
            <Text style={styles.dialogSubtitle}>
              Order #{orderLabel} is ready. Share the summary or PDF invoice with the customer.
            </Text>

            {!!order && (
              <View style={styles.formGap}>
                <View style={styles.credBox}>
                  <View style={styles.credRow}>
                    <View style={styles.credLabelWrap}>
                      <ShoppingBag size={14} color="#64748B" />
                      <Text style={styles.credLabel}>Order #</Text>
                    </View>
                    <Text style={styles.credValue} selectable>
                      #{orderLabel}
                    </Text>
                  </View>

                  <View style={styles.credDivider} />
                  <View style={styles.credRow}>
                    <View style={styles.credLabelWrap}>
                      <User size={14} color="#64748B" />
                      <Text style={styles.credLabel}>Customer</Text>
                    </View>
                    <Text style={styles.credValue} numberOfLines={1}>
                      {order.customerName || 'Customer'}
                      {order.phoneNumber ? ` · ${order.phoneNumber}` : ''}
                    </Text>
                  </View>

                  <View style={styles.credDivider} />
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>Account</Text>
                    <Text
                      style={[
                        styles.accountLinkValue,
                        !order.linkedUsername && styles.accountUnlinkedValue,
                      ]}
                      numberOfLines={1}
                    >
                      {order.linkedUsername
                        ? `Linked to @${order.linkedUsername}`
                        : 'Not linked to an account'}
                    </Text>
                  </View>

                  {items.length > 0 && (
                    <>
                      <View style={styles.credDivider} />
                      <View style={styles.itemsBlock}>
                        <Text style={styles.credLabel}>
                          {items.length} {items.length === 1 ? 'Item' : 'Items'}
                        </Text>
                        {items.slice(0, 3).map((it, idx) => (
                          <View key={idx} style={styles.itemSummaryRow}>
                            <Text style={styles.itemSummaryName} numberOfLines={1}>
                              {it.product?.name || it.name || 'Product'} ({it.size}) × {it.quantity}
                            </Text>
                            <Text style={styles.itemSummaryPrice}>
                              {formatCurrency((it.price || 0) * (it.quantity || 1))}
                            </Text>
                          </View>
                        ))}
                        {items.length > 3 && (
                          <Text style={styles.moreItemsText}>
                            +{items.length - 3} more item{items.length - 3 === 1 ? '' : 's'}
                          </Text>
                        )}
                      </View>
                    </>
                  )}

                  {!!addressLine && (
                    <>
                      <View style={styles.credDivider} />
                      <View style={styles.credRow}>
                        <View style={styles.credLabelWrap}>
                          <MapPin size={14} color="#64748B" />
                          <Text style={styles.credLabel}>Delivery</Text>
                        </View>
                        <Text style={styles.addressValue} numberOfLines={2}>
                          {addressLine}
                        </Text>
                      </View>
                    </>
                  )}

                  <View style={styles.credDivider} />
                  <View style={styles.credRow}>
                    <Text style={styles.credLabel}>Total</Text>
                    <Text style={styles.totalAmountValue}>
                      {formatCurrency(order.totalAmount)}
                    </Text>
                  </View>
                </View>

                {!!pdfError && (
                  <View style={styles.errorBanner}>
                    <ShieldAlert size={14} color="#B91C1C" />
                    <Text style={styles.errorBannerText}>{pdfError}</Text>
                  </View>
                )}

                <Pressable
                  onPress={() => shareOrderSummary(order)}
                  disabled={generatingPdf}
                  style={({ pressed }) => [
                    styles.shareBtn,
                    generatingPdf && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Share2 size={16} color="#2563EB" />
                  <Text style={styles.shareBtnText}>Share Order Details</Text>
                </Pressable>

                <Pressable
                  onPress={handleSharePdf}
                  disabled={generatingPdf}
                  style={({ pressed }) => [
                    styles.pdfBtn,
                    generatingPdf && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {generatingPdf ? (
                    <ActivityIndicator size="small" color="#1D4ED8" />
                  ) : (
                    <FileDown size={16} color="#1D4ED8" />
                  )}
                  <Text style={styles.pdfBtnText}>
                    {generatingPdf ? 'Preparing PDF...' : 'Share PDF Invoice'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleClose}
                  disabled={generatingPdf}
                  style={({ pressed }) => [
                    styles.proceedBtn,
                    generatingPdf && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.proceedBtnText}>Done</Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.6 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    paddingHorizontal: 18,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 24,
  },
  dialogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    gap: 10,
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    right: 14,
    top: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  dialogIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  dialogIconBoxSuccess: {
    backgroundColor: '#DCFCE7',
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
  },
  dialogSubtitle: {
    fontSize: 12,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 18,
  },
  formGap: {
    gap: 8,
    marginTop: 4,
  },
  credBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  credRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  credLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  credLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  credValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
    textAlign: 'right',
  },
  accountLinkValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
    flexShrink: 1,
    textAlign: 'right',
  },
  accountUnlinkedValue: {
    color: '#B45309',
  },
  addressValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
    textAlign: 'right',
  },
  totalAmountValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  itemsBlock: {
    gap: 4,
  },
  itemSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  itemSummaryName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#1F2937',
  },
  itemSummaryPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  moreItemsText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  credDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
  shareBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563EB',
  },
  pdfBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pdfBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  proceedBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proceedBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
