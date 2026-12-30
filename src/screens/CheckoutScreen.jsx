// src/screens/CheckoutScreen.jsx  (restyled to the Skool Box mobile UI style guide)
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
  ArrowRight,
  Check,
  CheckCircle,
  CreditCard,
  MapPin,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  X,
  Zap,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { queryClient } from '@/api/queryClient';
import RazorpayCheckout from 'react-native-razorpay';
import { buildRazorpayOptions, getRazorpayErrorInfo } from '@/utils/razorpay';
import { useAdmin } from '@/context/AdminContext';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

const PAYMENT_METHOD = 'online';
const EMPTY_NEW = { name: '', phone: '', fullAddress: '', city: '' };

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
  dangerSoft: '#FEF2F2',
  error: '#DC2626',
  disabledFill: '#F3F4F6',
};

export default function CheckoutScreen() {
  const { user, loading: authLoading } = useAuth();
  const { refreshAdminBadges } = useAdmin();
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
  const [redirecting, setRedirecting] = useState(false);
  const [cartOrderCancelled, setCartOrderCancelled] = useState(false);
  const redirectTimerRef = useRef(null);

  useEffect(() => () => {
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
  }, []);

  const scheduleOrderRedirect = useCallback(
    (orderId, delayMs) => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      setRedirecting(true);
      redirectTimerRef.current = setTimeout(() => {
        navigation.replace('OrderDetail', { id: orderId });
      }, delayMs);
    },
    [navigation],
  );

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

  const userId = user?._id;
  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      navigation.navigate('Login');
      return;
    }
    fetchAddresses();
  }, [userId, authLoading, navigation, fetchAddresses]);

  useEffect(() => {
    if (authLoading || isBuyNow || cartLoading || placing || success || placedOrderId) return;
    if ((cart !== null && (cart.items?.length ?? 0) === 0) || (cart === null && cartError)) {
      navigation.navigate('Cart');
    }
  }, [authLoading, isBuyNow, cartLoading, placing, success, placedOrderId, cart, cartError, navigation]);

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
      const cleanAddr = newAddress.fullAddress.trim();
      const cleanCity = newAddress.city.trim();
      return {
        phoneNumber: newAddress.phone,
        deliveryAddress: `${cleanAddr}, ${cleanCity}`,
        city: cleanCity,
      };
    }
    if (selectedAddress) {
      const explicitCity = String(selectedAddress.city || '').trim();
      const parts = String(selectedAddress.fullAddress || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      const last = parts[parts.length - 1];
      let city = explicitCity;
      if (!city) {
        if (parts.length > 1) {
          city =
            last && /^\d{6}$/.test(last) && parts.length > 1
              ? parts[parts.length - 2]
              : last || 'Gumla';
        } else if (last) {
          city = /gumla/i.test(last)
            ? 'Gumla'
            : last.split(/\s+/).length <= 2
              ? last
              : 'Gumla';
        } else {
          city = 'Gumla';
        }
      }
      if (/^\d{6}$/.test(city)) city = 'Gumla';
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
      setError('Select or enter a delivery address.');
      return;
    }

    setPlacing(true);
    setError('');
    setCartOrderCancelled(false);
    let createdOrderId = null;

    try {
      if (showNewForm && saveNewAddress && addresses.length < 5) {
        try {
          const res = await API.post('/api/v1/users/addresses', {
            name: newAddress.name.trim(),
            phone: newAddress.phone,
            fullAddress: `${newAddress.fullAddress.trim()}, ${newAddress.city.trim()}`,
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

      if (!isBuyNow) await fetchCart(true);
      if (user?.role === 'admin') refreshAdminBadges();

      const flow = isBuyNow ? 'buy_now' : 'cart_checkout';
      const payRes = await API.post('/api/v1/payment/create-order', {
        orderId: createdOrderId,
        flow,
      });
      const {
        razorpayOrderId,
        amount,
        currency,
        key,
        description: serverDescription,
        notes: serverNotes,
      } = payRes.data.data || {};

      if (!razorpayOrderId || !key) {
        setError(
          'Order created, but the payment session could not start. Taking you to your order…',
        );
        setPlacing(false);
        scheduleOrderRedirect(createdOrderId, 1500);
        return;
      }

      const customerName =
        (showNewForm ? newAddress.name.trim() : selectedAddress?.name) ||
        user?.username ||
        '';
      const options = buildRazorpayOptions({
        key,
        amount,
        currency,
        razorpayOrderId,
        order,
        orderItems,
        customerName,
        phoneNumber: details.phoneNumber,
        email: user?.email || '',
        deliveryAddress: details.deliveryAddress,
        city: details.city,
        flow,
        serverDescription,
        serverNotes,
        themeColor: C.primary,
      });

      let paymentResponse;
      try {
        paymentResponse = await RazorpayCheckout.open(options);
      } catch (payErr) {
        try {
          await API.post('/api/v1/payment/failure', {
            razorpay_order_id: razorpayOrderId,
          });
          if (user?.role === 'admin') refreshAdminBadges();
        } catch {
          // non-blocking
        }
        const { message } = getRazorpayErrorInfo(payErr);
        setError(message);
        if (!isBuyNow) setCartOrderCancelled(true);
        setPlacing(false);
        return;
      }

      try {
        await API.post('/api/v1/payment/verify', {
          razorpay_order_id: paymentResponse.razorpay_order_id || razorpayOrderId,
          razorpay_payment_id: paymentResponse.razorpay_payment_id,
          razorpay_signature: paymentResponse.razorpay_signature,
        });
        queryClient.invalidateQueries({ queryKey: ['products'] });
        if (user?.role === 'admin') refreshAdminBadges();
        setSuccess(true);
        setPlacing(false);
        scheduleOrderRedirect(createdOrderId, 2000);
      } catch (verifyErr) {
        setError(
          getErrorMessage(
            verifyErr,
            "Couldn't verify your payment. Check your orders page.",
          ),
        );
        setPlacing(false);
        scheduleOrderRedirect(createdOrderId, 1500);
      }
      return;
    } catch (err) {
      if (createdOrderId) {
        setError('Order created, but payment could not start. Taking you to your order…');
        scheduleOrderRedirect(createdOrderId, 1500);
      } else {
        setError(getErrorMessage(err, "Couldn't place your order. Try again."));
      }
      setPlacing(false);
    }
  };

  const payDisabled = placing || redirecting || !isFormValid();

  /* ---------- Loading: skeletons shaped like the final cards ---------- */
  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.scrollContent}>
          <Pulse style={{ height: 44, width: 160, borderRadius: 12 }} />
          <Pulse style={{ height: 180, borderRadius: 20 }} />
          <Pulse style={{ height: 110, borderRadius: 20 }} />
          <Pulse style={{ height: 220, borderRadius: 20 }} />
        </View>
      </View>
    );
  }

  /* ---------- Success ---------- */
  if (success) {
    return (
      <View style={[styles.page, styles.centerBox]}>
        <View style={styles.successCard}>
          <View style={styles.successIcon}>
            <CheckCircle size={28} color={C.success} strokeWidth={1.9} />
          </View>
          <Text style={styles.successTitle}>Order placed</Text>
          <Text style={styles.successSub}>Payment received. Taking you to your order…</Text>
          <Pressable
            onPress={() => navigation.replace('OrderDetail', { id: placedOrderId })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>View order</Text>
            <ArrowRight size={16} color={C.surface} strokeWidth={1.9} />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollOuter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.scrollContent}>
            {/* Header */}
            <View>
              <View style={styles.titleRow}>
                <Text style={styles.title}>Checkout</Text>
                {isBuyNow && (
                  <View style={styles.buyNowTag}>
                    <Zap size={11} color={C.primary} strokeWidth={1.9} />
                    <Text style={styles.buyNowTagText}>Buy now</Text>
                  </View>
                )}
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                Review your order and pay
              </Text>
            </View>

            {/* Error */}
            {!!error && (
              <View style={styles.errorBox} accessibilityRole="alert">
                <AlertCircle size={16} color={C.error} strokeWidth={1.9} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* ── Delivery address ── */}
            <Reveal>
              <View style={styles.card}>
                <View style={styles.sectionHeader}>
                  <View style={styles.iconBoxSm}>
                    <MapPin size={15} color={C.primary} strokeWidth={1.9} />
                  </View>
                  <Text style={styles.sectionTitle}>Delivery address</Text>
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
                            accessibilityRole="radio"
                            accessibilityState={{ selected }}
                            style={({ pressed }) => [
                              styles.tile,
                              selected && styles.tileSelected,
                              pressed && styles.pressed,
                            ]}
                          >
                            <View style={[styles.radioOuter, selected && styles.radioOuterOn]}>
                              {selected && <View style={styles.radioInner} />}
                            </View>
                            <View style={styles.flex1}>
                              <View style={styles.addrNameRow}>
                                <Text style={styles.addrName}>{addr.name}</Text>
                                {addr.isDefault && (
                                  <View style={styles.defaultPill}>
                                    <Star size={9} color={C.primary} strokeWidth={1.9} />
                                    <Text style={styles.defaultPillText}>Default</Text>
                                  </View>
                                )}
                              </View>
                              <Text style={styles.addrFull}>{addr.fullAddress}</Text>
                              <View style={styles.addrPhoneRow}>
                                <Phone size={11} color={C.faint} strokeWidth={1.9} />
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
                          accessibilityRole="button"
                          style={({ pressed }) => [styles.ghostRow, pressed && styles.pressed]}
                        >
                          <Plus size={16} color={C.textSecondary} strokeWidth={1.9} />
                          <Text style={styles.ghostRowText}>Use a different address</Text>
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
                          accessibilityRole="button"
                          hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                          style={({ pressed }) => [styles.linkRow, pressed && styles.linkPressed]}
                        >
                          <X size={14} color={C.textSecondary} strokeWidth={1.9} />
                          <Text style={styles.linkText}>Use a saved address</Text>
                        </Pressable>
                      )}

                      {!hasAddresses && (
                        <Text style={styles.helper}>
                          No saved addresses yet. Enter a delivery address.
                        </Text>
                      )}

                      <TextInput
                        placeholder="Full name"
                        placeholderTextColor={C.faint}
                        accessibilityLabel="Full name"
                        value={newAddress.name}
                        onChangeText={name => setNewAddress(prev => ({ ...prev, name }))}
                        style={styles.input}
                      />

                      <View>
                        <TextInput
                          placeholder="Phone number"
                          placeholderTextColor={C.faint}
                          accessibilityLabel="Phone number"
                          keyboardType="phone-pad"
                          maxLength={10}
                          value={newAddress.phone}
                          onChangeText={text =>
                            setNewAddress(prev => ({ ...prev, phone: text.replace(/\D/g, '') }))
                          }
                          style={[
                            styles.input,
                            !!newAddress.phone && !isPhoneValid && styles.inputError,
                          ]}
                        />
                        {!!newAddress.phone && (
                          <Text
                            style={[
                              styles.phoneHint,
                              { color: isPhoneValid ? C.success : C.faint },
                            ]}
                          >
                            {newAddress.phone.length}/10 digits
                          </Text>
                        )}
                      </View>

                      <TextInput
                        placeholder="House or flat no., street, area"
                        placeholderTextColor={C.faint}
                        accessibilityLabel="Address"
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
                        placeholder="City"
                        placeholderTextColor={C.faint}
                        accessibilityLabel="City"
                        value={newAddress.city}
                        onChangeText={city => setNewAddress(prev => ({ ...prev, city }))}
                        style={styles.input}
                      />

                      {addresses.length < 5 && (
                        <Pressable
                          onPress={() => setSaveNewAddress(s => !s)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: saveNewAddress }}
                          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                          style={styles.checkboxRow}
                        >
                          <View style={[styles.checkbox, saveNewAddress && styles.checkboxOn]}>
                            {saveNewAddress && (
                              <Check size={12} color={C.surface} strokeWidth={2.4} />
                            )}
                          </View>
                          <Text style={styles.checkboxLabel}>Save this address for next time</Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </View>
              </View>
            </Reveal>

            {/* ── Payment ── */}
            <Reveal delay={80}>
              <View style={styles.card}>
                <View style={styles.sectionHeader}>
                  <View style={styles.iconBoxSm}>
                    <CreditCard size={15} color={C.primary} strokeWidth={1.9} />
                  </View>
                  <Text style={styles.sectionTitle}>Payment</Text>
                </View>
                <View style={styles.sectionBody}>
                  <View style={[styles.tile, styles.tileSelected]}>
                    <View style={styles.iconBoxMd}>
                      <ShieldCheck size={18} color={C.primary} strokeWidth={1.9} />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.payTitle}>Secure online payment</Text>
                      <Text style={styles.paySub}>UPI, card or netbanking, powered by Razorpay</Text>
                    </View>
                  </View>
                  <Text style={styles.helper}>
                    Cash on delivery isn't available. All orders are paid online.
                  </Text>
                </View>
              </View>
            </Reveal>

            {/* ── Order summary ── */}
            <Reveal delay={140}>
              <View style={styles.card}>
                <View style={styles.sectionHeader}>
                  <View style={styles.iconBoxSm}>
                    <ShoppingBag size={15} color={C.primary} strokeWidth={1.9} />
                  </View>
                  <Text style={styles.sectionTitle}>Order summary</Text>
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
                              <ShoppingBag size={16} color={C.faint} strokeWidth={1.9} />
                            </View>
                          )}
                        </View>
                        <View style={styles.flex1}>
                          <Text style={styles.summaryItemName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.summaryItemMeta}>
                            Size {item.size} × {item.quantity}
                          </Text>
                        </View>
                        <Text style={styles.summaryItemPrice}>₹{item.price * item.quantity}</Text>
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
                    <View style={styles.infoTile}>
                      <View style={styles.infoHeader}>
                        <MapPin size={12} color={C.primary} strokeWidth={1.9} />
                        <Text style={styles.infoTitle}>Delivering to</Text>
                      </View>
                      <Text style={styles.infoLine}>
                        {selectedAddress.name} · {selectedAddress.phone}
                      </Text>
                      <Text style={styles.infoAddr}>{selectedAddress.fullAddress}</Text>
                    </View>
                  )}

                  {cartOrderCancelled && placedOrderId ? (
                    <Pressable
                      onPress={() => navigation.replace('OrderDetail', { id: placedOrderId })}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.primaryBtnFull, pressed && styles.pressed]}
                    >
                      <Text style={styles.primaryBtnText}>View order</Text>
                      <ArrowRight size={16} color={C.surface} strokeWidth={1.9} />
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={handlePlaceOrder}
                      disabled={payDisabled}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: payDisabled, busy: placing || redirecting }}
                      style={({ pressed }) => [
                        styles.primaryBtnFull,
                        payDisabled && styles.btnDisabled,
                        pressed && !payDisabled && styles.pressed,
                      ]}
                    >
                      {placing || redirecting ? (
                        <ActivityIndicator size="small" color={C.faint} />
                      ) : (
                        <CheckCircle
                          size={16}
                          color={payDisabled ? C.faint : C.surface}
                          strokeWidth={1.9}
                        />
                      )}
                      <Text style={[styles.primaryBtnText, payDisabled && styles.btnTextDisabled]}>
                        {redirecting
                          ? 'Redirecting to order…'
                          : placing
                            ? 'Opening payment…'
                            : 'Pay now'}
                      </Text>
                    </Pressable>
                  )}

                  <Text style={styles.termsNote}>
                    By paying, you agree to our{' '}
                    <Text
                      onPress={() => navigation.navigate('Legal', { tab: 'terms' })}
                      style={styles.termsLink}
                    >
                      Terms of Service
                    </Text>{' '}
                    and{' '}
                    <Text
                      onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}
                      style={styles.termsLink}
                    >
                      Privacy Policy
                    </Text>
                    .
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
  page: { flex: 1, backgroundColor: C.background },
  centerBox: { alignItems: 'center', justifyContent: 'center', padding: 16 },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, padding: 16, paddingBottom: 24, gap: 16 },

  /* Header */
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  title: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 12, color: C.muted, marginTop: 1 },
  buyNowTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: C.primarySoft,
  },
  buyNowTagText: { fontSize: 11, fontWeight: '700', color: C.primary },

  /* Error */
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.dangerSoft,
  },
  errorText: { flex: 1, fontSize: 13, color: C.error },

  /* Section cards */
  card: {
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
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
  sectionBody: { padding: 16, gap: 12 },
  iconBoxSm: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
  },
  iconBoxMd: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
  },

  /* Selectable tiles */
  tile: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
  },
  tileSelected: { backgroundColor: C.primarySoft, borderColor: C.primary },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  radioOuterOn: { borderColor: C.primary, backgroundColor: C.primary },
  radioInner: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.surface },

  addrNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  addrName: { fontSize: 14, fontWeight: '700', color: C.textStrong },
  defaultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: C.surface,
  },
  defaultPillText: { fontSize: 10, fontWeight: '700', color: C.primary },
  addrFull: { fontSize: 13, color: C.muted, marginTop: 3, lineHeight: 18 },
  addrPhoneRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  addrPhone: { fontSize: 12, color: C.faint },

  ghostRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
  },
  ghostRowText: { fontSize: 14, fontWeight: '500', color: C.textSecondary },

  /* Form */
  formGap: { gap: 10 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  linkText: { fontSize: 13, fontWeight: '700', color: C.textSecondary },
  helper: { fontSize: 12, color: C.muted },
  input: {
    minHeight: 44,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: C.textStrong,
  },
  inputError: { borderColor: C.error, backgroundColor: C.dangerSoft },
  textArea: { minHeight: 72 },
  phoneHint: { fontSize: 12, marginTop: 4, marginLeft: 4 },

  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: C.primary, borderColor: C.primary },
  checkboxLabel: { fontSize: 13, fontWeight: '500', color: C.textSecondary },

  /* Payment */
  payTitle: { fontSize: 14, fontWeight: '700', color: C.textStrong },
  paySub: { fontSize: 12, color: C.muted, marginTop: 2 },

  /* Summary */
  summaryItems: { gap: 10 },
  summaryItemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: C.fill,
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summaryItemName: { fontSize: 13, fontWeight: '600', color: C.textStrong },
  summaryItemMeta: { fontSize: 11, color: C.faint, marginTop: 2 },
  summaryItemPrice: { fontSize: 13, fontWeight: '700', color: C.text },

  totalsBlock: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between' },
  totalLineLabel: { fontSize: 13, color: C.muted },
  totalLineVal: { fontSize: 13, fontWeight: '600', color: C.textSecondary },
  freeText: { fontSize: 13, fontWeight: '700', color: C.success },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  grandTotalLabel: { fontSize: 14, fontWeight: '700', color: C.textSecondary },
  grandTotalVal: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3 },

  infoTile: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.background,
    borderWidth: 1,
    borderColor: C.border,
    gap: 2,
  },
  infoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  infoTitle: { fontSize: 12, fontWeight: '700', color: C.textSecondary },
  infoLine: { fontSize: 12, color: C.textSecondary },
  infoAddr: { fontSize: 12, color: C.muted, lineHeight: 17 },

  /* Buttons */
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
  btnDisabled: { backgroundColor: C.disabledFill },
  btnTextDisabled: { color: C.faint },
  termsNote: { fontSize: 11, textAlign: 'center', color: C.faint, lineHeight: 16 },
  termsLink: { color: C.primary, fontWeight: '600' },

  /* Success */
  successCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 10,
    padding: 28,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  successIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.successSoft,
    marginBottom: 4,
  },
  successTitle: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  successSub: { fontSize: 13, color: C.muted, textAlign: 'center', marginBottom: 8 },

  /* States */
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  linkPressed: { opacity: 0.6 },
});