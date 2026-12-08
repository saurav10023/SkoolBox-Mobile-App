// src/screens/CheckoutScreen.jsx  (port of web Checkout.jsx)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  AlertCircle,
  Check,
  CheckCircle,
  ChevronRight,
  CreditCard,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  X,
  Zap,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import RazorpayCheckout from 'react-native-razorpay';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

const PAYMENT_METHOD = 'online';
const EMPTY_NEW = { name: '', phone: '', fullAddress: '', city: '' };
const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';

export default function CheckoutScreen() {
  const { user, loading: authLoading } = useAuth();
  const { cart, total, loading: cartLoading, error: cartError, fetchCart } = useCart();
  const navigation = useNavigation();
  const route = useRoute();
  const scrollRef = useRef(null);

  const buyNowProduct = route.params?.buyNow ? route.params.product : null;
  const isBuyNow = !!buyNowProduct;

  const orderItems = isBuyNow
    ? [
        {
          productId: buyNowProduct._id,
          name: buyNowProduct.name,
          image: buyNowProduct.image,
          size: buyNowProduct.size,
          quantity: buyNowProduct.quantity,
          price: buyNowProduct.price,
        },
      ]
    : (cart?.items || []).map(item => ({
        productId: item.product?._id,
        name: item.product?.name || 'Product',
        image: item.product?.images?.[0],
        size: item.size,
        quantity: item.quantity,
        price: item.price,
      }));

  const orderTotal = isBuyNow ? buyNowProduct.price * buyNowProduct.quantity : total;

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newAddress, setNewAddress] = useState(EMPTY_NEW);
  const [saveNewAddress, setSaveNewAddress] = useState(false);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState(null);

  const isPhoneValid = /^[0-9]{10}$/.test(newAddress.phone);
  const hasAddresses = addresses.length > 0;

  const fetchAddresses = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/users/addresses');
      const addrs = res.data.data || [];
      setAddresses(addrs);
      if (addrs.length > 0) {
        const def = addrs.find(a => a.isDefault) || addrs[0];
        setSelectedAddressId(def._id);
        setShowNewForm(false);
      } else {
        setShowNewForm(true);
      }
    } catch {
      setShowNewForm(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    fetchAddresses();
  }, [user, authLoading, navigation, fetchAddresses]);

  useEffect(() => {
    if (authLoading || isBuyNow || cartLoading) return;
    if ((cart !== null && (cart.items?.length ?? 0) === 0) || (cart === null && cartError)) {
      navigation.navigate('Cart');
    }
  }, [authLoading, isBuyNow, cartLoading, cart, cartError, navigation]);

  const selectedAddress = addresses.find(a => a._id === selectedAddressId);

  const isFormValid = () => {
    if (showNewForm) {
      return !!(
        newAddress.name.trim() &&
        isPhoneValid &&
        newAddress.fullAddress.trim() &&
        newAddress.city.trim()
      );
    }
    return !!selectedAddressId;
  };

  const getDeliveryDetails = () => {
    if (showNewForm) {
      return {
        phoneNumber: newAddress.phone,
        deliveryAddress: `${newAddress.fullAddress}, ${newAddress.city}`,
        city: newAddress.city,
      };
    }
    if (selectedAddress) {
      const parts = selectedAddress.fullAddress
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const last = parts[parts.length - 1];
      const city =
        last && /^\d{6}$/.test(last) && parts.length > 1
          ? parts[parts.length - 2]
          : last || 'N/A';
      return {
        phoneNumber: selectedAddress.phone,
        deliveryAddress: selectedAddress.fullAddress,
        city,
      };
    }
    return null;
  };

  const handlePlaceOrder = async () => {
    const details = getDeliveryDetails();
    if (!details) {
      setError('Please select or enter a delivery address');
      return;
    }

    setPlacing(true);
    setError('');
    let createdOrderId = null;

    try {
      if (showNewForm && saveNewAddress && addresses.length < 5) {
        try {
          const res = await API.post('/api/v1/users/addresses', {
            name: newAddress.name,
            phone: newAddress.phone,
            fullAddress: `${newAddress.fullAddress}, ${newAddress.city}`,
            isDefault: addresses.length === 0,
          });
          setAddresses(res.data.data || []);
        } catch {
          // non-blocking
        }
      }

      const orderPayload = isBuyNow
        ? {
            ...details,
            paymentMethod: PAYMENT_METHOD,
            buyNow: true,
            items: orderItems.map(({ productId, size, quantity, price }) => ({
              product: productId,
              size,
              quantity,
              price,
            })),
          }
        : {
            ...details,
            paymentMethod: PAYMENT_METHOD,
          };

      const res = await API.post('/api/v1/orders', orderPayload);
      const order = res.data.data;
      createdOrderId = order._id;
      setPlacedOrderId(createdOrderId);

      if (!isBuyNow) await fetchCart();

      const payRes = await API.post('/api/v1/payment/create-order', {
        orderId: createdOrderId,
      });
      const { razorpayOrderId, amount, currency, key } = payRes.data.data || {};

      if (!razorpayOrderId || !key) {
        setError(
          'Order created, but payment session could not be initialized. Redirecting to your order...',
        );
        setPlacing(false);
        setTimeout(() => navigation.replace('OrderDetail', { id: createdOrderId }), 1500);
        return;
      }

      const options = {
        key,
        amount: String(amount),
        currency: currency || 'INR',
        order_id: razorpayOrderId,
        name: 'Skool Box',
        description: 'Order Payment',
        prefill: {
          contact: details.phoneNumber,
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
          await API.post('/api/v1/payment/failure', {
            razorpay_order_id: razorpayOrderId,
          });
        } catch {
          // non-blocking
        }
        setError('Payment cancelled. Your order has been cancelled.');
        setPlacing(false);
        return;
      }

      try {
        await API.post('/api/v1/payment/verify', {
          razorpay_order_id: paymentResponse.razorpay_order_id,
          razorpay_payment_id: paymentResponse.razorpay_payment_id,
          razorpay_signature: paymentResponse.razorpay_signature,
        });
        setSuccess(true);
        setPlacing(false);
        setTimeout(() => navigation.replace('OrderDetail', { id: createdOrderId }), 2000);
      } catch {
        setError('Payment verification failed. Check your orders page.');
        setPlacing(false);
        setTimeout(() => navigation.replace('OrderDetail', { id: createdOrderId }), 1500);
      }
      return;
    } catch (err) {
      if (createdOrderId) {
        setError('Order created, but payment could not be started. Redirecting to your order...');
        setTimeout(() => navigation.replace('OrderDetail', { id: createdOrderId }), 1500);
      } else {
        setError(getErrorMessage(err, 'Failed to place order. Please try again.'));
      }
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.scrollContent}>
          <Pulse style={{ height: 180, borderRadius: 20 }} />
          <Pulse style={{ height: 130, borderRadius: 20 }} />
          <Pulse style={{ height: 220, borderRadius: 20 }} />
        </View>
      </View>
    );
  }

  if (success) {
    return (
      <View style={[styles.page, styles.centerBox]}>
        <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
        <View style={[styles.blob, styles.blob2]} pointerEvents="none" />
        <View style={styles.successCard}>
          <View style={styles.successIcon}>
            <CheckCircle size={32} color={BLUE} />
          </View>
          <Text style={styles.successTitle}>Order Placed!</Text>
          <Text style={styles.successSub}>
            Payment successful! Redirecting to order details...
          </Text>
          <Pressable
            onPress={() => navigation.replace('OrderDetail', { id: placedOrderId })}
            style={({ pressed }) => [styles.primaryBtnFull, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>View Order</Text>
            <ChevronRight size={15} color="#fff" />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
      <View style={[styles.blob, styles.blob2]} pointerEvents="none" />

      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollOuter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.scrollContent}>
        <View>
          <View style={styles.pill}>
            <View style={styles.pillDot} />
            <Text style={styles.pillText}>{isBuyNow ? 'Buy Now' : 'Checkout'}</Text>
          </View>
          <View style={styles.titleRow}>
            <Text style={styles.pageTitle}>Checkout</Text>
            {isBuyNow && (
              <View style={styles.buyNowTag}>
                <Zap size={11} color={BLUE_DARK} fill={BLUE_DARK} />
                <Text style={styles.buyNowTagText}>Buy Now</Text>
              </View>
            )}
          </View>
          <Text style={styles.pageSub}>Review your order and complete purchase</Text>
        </View>

        {!!error && (
          <View style={styles.errorBanner}>
            <AlertCircle size={15} color="#DC2626" />
            <Text style={styles.errorBannerText}>{error}</Text>
          </View>
        )}

        {/* ── Delivery Address ── */}
        <Reveal>
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.iconChipSm}>
                <MapPin size={14} color={BLUE} />
              </View>
              <Text style={styles.sectionTitle}>Delivery Address</Text>
            </View>

            <View style={styles.sectionBody}>
              {hasAddresses && !showNewForm && (
                <>
                  {addresses.map(addr => {
                    const selected = selectedAddressId === addr._id;
                    return (
                      <Pressable
                        key={addr._id}
                        onPress={() => setSelectedAddressId(addr._id)}
                        style={[styles.radioTile, selected && styles.radioTileSelected]}
                      >
                        <View
                          style={[styles.radioDotOuter, selected && styles.radioDotOuterSelected]}
                        >
                          {selected && <View style={styles.radioDotInner} />}
                        </View>
                        <View style={styles.flex1}>
                          <View style={styles.addrNameRow}>
                            <Text style={styles.addrName}>{addr.name}</Text>
                            {addr.isDefault && (
                              <View style={styles.defaultPill}>
                                <Star size={9} color={BLUE_DARK} fill={BLUE_DARK} />
                                <Text style={styles.defaultPillText}>Default</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.addrFull}>{addr.fullAddress}</Text>
                          <View style={styles.addrPhoneRow}>
                            <Phone size={11} color="#9CA3AF" />
                            <Text style={styles.addrPhone}>{addr.phone}</Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}

                  {addresses.length < 5 && (
                    <Pressable
                      onPress={() => {
                        setShowNewForm(true);
                        setNewAddress(EMPTY_NEW);
                      }}
                      style={({ pressed }) => [styles.dashedBtn, pressed && styles.pressed]}
                    >
                      <Plus size={15} color="#6B7280" />
                      <Text style={styles.dashedBtnText}>Use a different address</Text>
                    </Pressable>
                  )}
                </>
              )}

              {(showNewForm || !hasAddresses) && (
                <View style={styles.formGap}>
                  {hasAddresses && (
                    <Pressable
                      onPress={() => {
                        setShowNewForm(false);
                        setSaveNewAddress(false);
                        setNewAddress(EMPTY_NEW);
                      }}
                      style={styles.cancelNewBtn}
                    >
                      <X size={13} color="#6B7280" />
                      <Text style={styles.cancelNewText}>Cancel — use saved address</Text>
                    </Pressable>
                  )}

                  {!hasAddresses && (
                    <Text style={styles.noAddrHint}>
                      No saved addresses found. Please enter a delivery address.
                    </Text>
                  )}

                  <TextInput
                    placeholder="Full name *"
                    placeholderTextColor="#9CA3AF"
                    value={newAddress.name}
                    onChangeText={name => setNewAddress(prev => ({ ...prev, name }))}
                    style={styles.input}
                  />

                  <View>
                    <TextInput
                      placeholder="Phone number *"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={newAddress.phone}
                      onChangeText={text =>
                        setNewAddress(prev => ({ ...prev, phone: text.replace(/\D/g, '') }))
                      }
                      style={[
                        styles.input,
                        newAddress.phone && !isPhoneValid && styles.inputError,
                      ]}
                    />
                    {!!newAddress.phone && (
                      <Text
                        style={[
                          styles.phoneHint,
                          { color: isPhoneValid ? '#16A34A' : '#9CA3AF' },
                        ]}
                      >
                        {newAddress.phone.length}/10 {isPhoneValid ? '✓' : ''}
                      </Text>
                    )}
                  </View>

                  <TextInput
                    placeholder="House / Flat no., Street, Area *"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={2}
                    textAlignVertical="top"
                    value={newAddress.fullAddress}
                    onChangeText={fullAddress =>
                      setNewAddress(prev => ({ ...prev, fullAddress }))
                    }
                    style={[styles.input, styles.textArea]}
                  />

                  <TextInput
                    placeholder="City *"
                    placeholderTextColor="#9CA3AF"
                    value={newAddress.city}
                    onChangeText={city => setNewAddress(prev => ({ ...prev, city }))}
                    style={styles.input}
                  />

                  {addresses.length < 5 && (
                    <Pressable
                      onPress={() => setSaveNewAddress(s => !s)}
                      style={styles.checkboxRow}
                    >
                      <View style={[styles.checkbox, saveNewAddress && styles.checkboxChecked]}>
                        {saveNewAddress && <Check size={11} color="#fff" />}
                      </View>
                      <Text style={styles.checkboxLabel}>
                        Save this address for future orders
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          </View>
        </Reveal>

        {/* ── Payment ── */}
        <Reveal delay={80}>
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.iconChipSm}>
                <CreditCard size={14} color={BLUE} />
              </View>
              <Text style={styles.sectionTitle}>Payment</Text>
            </View>
            <View style={styles.sectionBody}>
              <View style={[styles.radioTile, styles.radioTileSelected]}>
                <View style={styles.iconChipMd}>
                  <ShieldCheck size={17} color={BLUE} />
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.payTitle}>Secure Online Payment</Text>
                  <Text style={styles.paySub}>
                    Pay via UPI, Card or Netbanking · powered by Razorpay
                  </Text>
                </View>
              </View>
              <Text style={styles.codNote}>
                Cash on Delivery is no longer available. All orders are paid online.
              </Text>
            </View>
          </View>
        </Reveal>

        {/* ── Order Summary ── */}
        <Reveal delay={140}>
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.iconChipSm}>
                <ShoppingBag size={14} color={BLUE} />
              </View>
              <Text style={styles.sectionTitle}>Order Summary</Text>
            </View>
            <View style={styles.sectionBody}>
              <View style={styles.summaryItems}>
                {orderItems.map(item => (
                  <View key={`${item.productId}-${item.size}`} style={styles.summaryItemRow}>
                    <View style={styles.summaryThumb}>
                      {item.image ? (
                        <Image
                          source={{ uri: item.image }}
                          style={styles.thumbImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.thumbFallback}>
                          <ShoppingBag size={14} color="#93C5FD" />
                        </View>
                      )}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.summaryItemName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.summaryItemMeta}>
                        Size: {item.size} × {item.quantity}
                      </Text>
                    </View>
                    <Text style={styles.summaryItemPrice}>
                      ₹{item.price * item.quantity}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.totalsBlock}>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLineLabel}>Subtotal</Text>
                  <Text style={styles.totalLineVal}>₹{orderTotal}</Text>
                </View>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLineLabel}>Delivery</Text>
                  <Text style={styles.freeText}>Free</Text>
                </View>
                <View style={styles.grandTotalRow}>
                  <Text style={styles.grandTotalLabel}>Total</Text>
                  <Text style={styles.grandTotalVal}>₹{orderTotal}</Text>
                </View>
              </View>

              {!showNewForm && selectedAddress && (
                <View style={styles.deliveringTile}>
                  <View style={styles.deliveringHeader}>
                    <MapPin size={11} color={BLUE} />
                    <Text style={styles.deliveringTitle}>Delivering to</Text>
                  </View>
                  <Text style={styles.deliveringSub}>
                    {selectedAddress.name} · {selectedAddress.phone}
                  </Text>
                  <Text style={styles.deliveringAddr}>{selectedAddress.fullAddress}</Text>
                </View>
              )}

              <View style={styles.methodTile}>
                <Tag size={12} color={BLUE} />
                <Text style={styles.methodText}>
                  Paying via <Text style={styles.methodBold}>Online Payment</Text>
                </Text>
              </View>

              <Pressable
                onPress={handlePlaceOrder}
                disabled={placing || !isFormValid()}
                style={({ pressed }) => [
                  styles.primaryBtnFull,
                  (placing || !isFormValid()) && styles.disabled,
                  pressed && styles.pressed,
                ]}
              >
                {placing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <CheckCircle size={16} color="#fff" />
                )}
                <Text style={styles.primaryBtnText}>
                  {placing ? 'Opening Payment...' : 'Pay Now'}
                </Text>
              </Pressable>

              <Text style={styles.termsNote}>
                By placing order you agree to our terms
              </Text>
            </View>
          </View>
        </Reveal>
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
        </ScrollView>
      </KeyboardAvoidingView>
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
    marginBottom: 8,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: BLUE_DARK,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  pageTitle: { fontSize: 22, fontWeight: '900', color: '#111827' },
  pageSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  buyNowTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
  },
  buyNowTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: BLUE_DARK,
    textTransform: 'uppercase',
  },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: { fontSize: 13, color: '#DC2626', flex: 1 },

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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F8',
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  sectionBody: { padding: 16, gap: 12 },
  iconChipSm: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  iconChipMd: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.14)',
  },

  radioTile: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#F8FAFF',
    borderWidth: 1.5,
    borderColor: '#E5EDFB',
  },
  radioTileSelected: { backgroundColor: '#EFF6FF', borderColor: BLUE },
  radioDotOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioDotOuterSelected: { borderColor: BLUE, backgroundColor: BLUE },
  radioDotInner: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },

  addrNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  addrName: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  defaultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
  },
  defaultPillText: { fontSize: 10, fontWeight: '700', color: BLUE_DARK },
  addrFull: { fontSize: 12, color: '#4B5563', marginTop: 3, lineHeight: 18 },
  addrPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  addrPhone: { fontSize: 12, color: '#9CA3AF' },

  dashedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  dashedBtnText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },

  formGap: { gap: 10 },
  cancelNewBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  cancelNewText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  noAddrHint: { fontSize: 12, fontWeight: '500', color: '#6B7280' },
  input: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  inputError: { borderColor: '#FCA5A5' },
  textArea: { minHeight: 68 },
  phoneHint: { fontSize: 12, marginTop: 4, marginLeft: 4 },

  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: BLUE, borderColor: BLUE },
  checkboxLabel: { fontSize: 12, fontWeight: '600', color: '#4B5563' },

  payTitle: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  paySub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  codNote: { fontSize: 12, color: '#9CA3AF' },

  summaryItems: { gap: 10 },
  summaryItemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryThumb: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#EFF6FF',
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryItemName: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  summaryItemMeta: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  summaryItemPrice: { fontSize: 13, fontWeight: '800', color: '#1F2937' },

  totalsBlock: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLineLabel: { fontSize: 12, color: '#6B7280' },
  totalLineVal: { fontSize: 12, fontWeight: '700', color: '#374151' },
  freeText: { fontSize: 12, fontWeight: '700', color: '#16A34A' },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F8',
  },
  grandTotalLabel: { fontSize: 14, fontWeight: '800', color: '#111827' },
  grandTotalVal: { fontSize: 17, fontWeight: '900', color: BLUE_DARK },

  deliveringTile: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 2,
  },
  deliveringHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  deliveringTitle: { fontSize: 12, fontWeight: '700', color: '#374151' },
  deliveringSub: { fontSize: 12, color: '#4B5563' },
  deliveringAddr: { fontSize: 11, color: '#9CA3AF', lineHeight: 16 },

  methodTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  methodText: { fontSize: 12, color: '#6B7280' },
  methodBold: { fontWeight: '700', color: '#374151' },

  primaryBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: BLUE,
  },
  primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  termsNote: { fontSize: 11, textAlign: 'center', color: '#9CA3AF' },

  successCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 12,
    padding: 28,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  successTitle: { fontSize: 20, fontWeight: '800', color: '#111827' },
  successSub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },

  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },
});
