// src/screens/CartScreen.jsx  (restyled to the Skool Box mobile UI style guide)
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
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
  danger: '#B91C1C',
  dangerSoft: '#FEF2F2',
  error: '#DC2626',
};

export default function CartScreen() {
  const { user, loading: authLoading } = useAuth();
  const navigation = useNavigation();
  const scrollRef = useRef(null);

  const { cart, total, loading, error, updateItem, removeItem, clearCart } = useCart();

  const [updatingItem, setUpdatingItem] = useState(null);
  const [removingItem, setRemovingItem] = useState(null);
  const [clearingCart, setClearingCart] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) navigation.navigate('Login');
  }, [user, authLoading, navigation]);

  const handleUpdateQuantity = async (productId, size, quantity) => {
    const key = `${productId}-${size}`;
    setUpdatingItem(key);
    setActionError('');
    const result = await updateItem(productId, size, quantity);
    if (!result.success) setActionError(result.message || 'Failed to update item');
    setUpdatingItem(null);
  };

  const handleRemoveItem = async (productId, size) => {
    const key = `${productId}-${size}`;
    setRemovingItem(key);
    setActionError('');
    const result = await removeItem(productId, size);
    if (!result.success) setActionError(result.message || 'Failed to remove item');
    setRemovingItem(null);
  };

  const handleClearCart = async () => {
    setClearingCart(true);
    setActionError('');
    const result = await clearCart();
    if (!result.success) setActionError(result.message || 'Failed to clear cart');
    setClearingCart(false);
  };

  const isEmpty = !cart || (cart.items?.length ?? 0) === 0;
  const itemCount = cart?.items?.length ?? 0;

  /* ---------- Logged out ---------- */
  if (!authLoading && !user) {
    return (
      <View style={[styles.page, styles.centerBox]}>
        <View style={styles.emptyCard}>
          <View style={styles.iconBox}>
            <ShoppingCart size={22} color={C.primary} strokeWidth={1.9} />
          </View>
          <Text style={styles.emptyTitle}>Log in to view your cart</Text>
          <Pressable
            onPress={() => navigation.navigate('Login')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Go to login</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  /* ---------- Loading: skeletons shaped like the final cards ---------- */
  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.scrollContent}>
          <View style={styles.header}>
            <Pulse style={{ height: 40, width: 40, borderRadius: 12 }} />
            <Pulse style={{ height: 36, width: 120, borderRadius: 12 }} />
          </View>
          {[1, 2, 3].map(i => (
            <Pulse key={i} style={{ height: 112, borderRadius: 20 }} />
          ))}
          <Pulse style={{ height: 200, borderRadius: 20 }} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollOuter}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scrollContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Pressable
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                hitSlop={2}
                style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              >
                <ArrowLeft size={18} color={C.textSecondary} strokeWidth={1.9} />
              </Pressable>
              <View>
                <Text style={styles.title}>My cart</Text>
                {!isEmpty && (
                  <Text style={styles.subtitle} numberOfLines={1}>
                    {itemCount} item{itemCount > 1 ? 's' : ''}
                  </Text>
                )}
              </View>
            </View>

            {!isEmpty && (
              <Pressable
                onPress={handleClearCart}
                disabled={clearingCart}
                accessibilityRole="button"
                hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                style={({ pressed }) => [
                  styles.clearBtn,
                  clearingCart && styles.dim,
                  pressed && styles.linkPressed,
                ]}
              >
                <Trash2 size={14} color={C.danger} strokeWidth={1.9} />
                <Text style={styles.clearBtnText}>
                  {clearingCart ? 'Clearing…' : 'Clear cart'}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Error */}
          {!!(error || actionError) && (
            <View style={styles.errorBox} accessibilityRole="alert">
              <AlertCircle size={16} color={C.error} strokeWidth={1.9} />
              <Text style={styles.errorText}>{actionError || error}</Text>
            </View>
          )}

          {/* Empty cart */}
          {isEmpty ? (
            <Reveal>
              <View style={styles.emptyCard}>
                <View style={styles.iconBox}>
                  <ShoppingCart size={22} color={C.primary} strokeWidth={1.9} />
                </View>
                <Text style={styles.emptyTitle}>Your cart is empty</Text>
                <Text style={styles.emptySub}>Add a product to get started.</Text>
                <Pressable
                  onPress={() => navigation.navigate('Home')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                >
                  <ShoppingBag size={16} color={C.surface} strokeWidth={1.9} />
                  <Text style={styles.primaryBtnText}>Start shopping</Text>
                </Pressable>
              </View>
            </Reveal>
          ) : (
            <View style={styles.bodyGap}>
              {/* Items */}
              <View style={styles.itemsList}>
                {cart.items.map((item, idx) => {
                  const productId = item.product?._id || item.product;
                  const key = `${productId}-${item.size}`;
                  const isUpdating = updatingItem === key;
                  const isRemoving = removingItem === key;
                  const productName = item.product?.name || 'Product';
                  const productImage = item.product?.images?.[0] || null;
                  const isPopulated = typeof item.product === 'object' && item.product !== null;
                  const sizeEntry = isPopulated
                    ? item.product.sizes?.find(s => s.size === item.size)
                    : undefined;
                  const maxStock = !isPopulated
                    ? 99
                    : sizeEntry !== undefined
                      ? Math.max(0, Number(sizeEntry.stock ?? 0))
                      : 0;
                  const minusOff = isUpdating || item.quantity <= 1;
                  const plusOff = isUpdating || item.quantity >= maxStock;

                  return (
                    <Reveal key={key} delay={Math.min(idx, 8) * 70}>
                      <View style={[styles.itemCard, isRemoving && styles.itemRemoving]}>
                        {/* Image */}
                        <Pressable
                          onPress={() => navigation.navigate('ProductDetail', { id: productId })}
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${productName}`}
                          style={styles.thumbBox}
                        >
                          {productImage ? (
                            <Image
                              source={{ uri: productImage }}
                              style={styles.thumbImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.thumbFallback}>
                              <ShoppingBag size={22} color={C.faint} strokeWidth={1.9} />
                            </View>
                          )}
                        </Pressable>

                        {/* Details */}
                        <View style={styles.itemDetails}>
                          <View style={styles.itemTopRow}>
                            <View style={styles.flex1}>
                              <Pressable
                                onPress={() =>
                                  navigation.navigate('ProductDetail', { id: productId })
                                }
                                accessibilityRole="link"
                              >
                                <Text style={styles.itemName} numberOfLines={2}>
                                  {productName}
                                </Text>
                              </Pressable>
                              <View style={styles.sizePill}>
                                <Text style={styles.sizePillText}>Size {item.size}</Text>
                              </View>
                            </View>

                            <Pressable
                              onPress={() => handleRemoveItem(productId, item.size)}
                              disabled={isRemoving}
                              hitSlop={6}
                              accessibilityRole="button"
                              accessibilityLabel={`Remove ${productName}`}
                              style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}
                            >
                              <Trash2 size={15} color={C.faint} strokeWidth={1.9} />
                            </Pressable>
                          </View>

                          <View style={styles.itemBottomRow}>
                            <View style={styles.priceBlock}>
                              <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                              {item.quantity > 1 && (
                                <Text style={styles.unitPrice}>
                                  ₹{item.price} × {item.quantity}
                                </Text>
                              )}
                            </View>

                            {/* Stepper */}
                            <View style={styles.qtyTrack}>
                              <Pressable
                                onPress={() =>
                                  handleUpdateQuantity(productId, item.size, item.quantity - 1)
                                }
                                disabled={minusOff}
                                hitSlop={6}
                                accessibilityRole="button"
                                accessibilityLabel="Decrease quantity"
                                style={({ pressed }) => [
                                  styles.qtyBtn,
                                  minusOff && styles.qtyBtnOff,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Minus
                                  size={14}
                                  color={minusOff ? C.faint : C.primary}
                                  strokeWidth={1.9}
                                />
                              </Pressable>
                              <View style={styles.qtyValBox}>
                                {isUpdating ? (
                                  <ActivityIndicator size="small" color={C.primary} />
                                ) : (
                                  <Text style={styles.qtyText}>{item.quantity}</Text>
                                )}
                              </View>
                              <Pressable
                                onPress={() =>
                                  handleUpdateQuantity(productId, item.size, item.quantity + 1)
                                }
                                disabled={plusOff}
                                hitSlop={6}
                                accessibilityRole="button"
                                accessibilityLabel="Increase quantity"
                                style={({ pressed }) => [
                                  styles.qtyBtn,
                                  plusOff && styles.qtyBtnOff,
                                  pressed && styles.pressed,
                                ]}
                              >
                                <Plus
                                  size={14}
                                  color={plusOff ? C.faint : C.primary}
                                  strokeWidth={1.9}
                                />
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      </View>
                    </Reveal>
                  );
                })}
              </View>

              {/* Order summary */}
              <Reveal delay={120}>
                <View style={styles.summaryCard}>
                  <Text style={styles.title}>Order summary</Text>

                  <View style={styles.summaryLines}>
                    {cart.items.map(item => {
                      const productId = item.product?._id || item.product;
                      const productName = item.product?.name || 'Product';
                      return (
                        <View key={`${productId}-${item.size}`} style={styles.summaryRow}>
                          <Text style={styles.summaryLabel} numberOfLines={1}>
                            {productName} ({item.size}) × {item.quantity}
                          </Text>
                          <Text style={styles.summaryVal}>₹{item.price * item.quantity}</Text>
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total</Text>
                    <Text style={styles.totalVal}>₹{total}</Text>
                  </View>

                  <Pressable
                    onPress={() => navigation.navigate('Checkout')}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.primaryBtnFull, pressed && styles.pressed]}
                  >
                    <Text style={styles.primaryBtnText}>Proceed to checkout</Text>
                    <ArrowRight size={16} color={C.surface} strokeWidth={1.9} />
                  </Pressable>

                  <Pressable
                    onPress={() => navigation.navigate('Home')}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.secondaryBtnFull, pressed && styles.pressed]}
                  >
                    <Text style={styles.secondaryBtnText}>Continue shopping</Text>
                  </Pressable>
                </View>
              </Reveal>
            </View>
          )}
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 12, color: C.muted, marginTop: 1 },

  clearBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  clearBtnText: { fontSize: 13, fontWeight: '700', color: C.danger },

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

  /* Empty */
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
    gap: 8,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: C.text, textAlign: 'center' },
  emptySub: { fontSize: 13, color: C.muted, textAlign: 'center', marginBottom: 8 },

  /* Items */
  bodyGap: { gap: 16 },
  itemsList: { gap: 12 },
  itemCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 10,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  itemRemoving: { opacity: 0.5 },
  thumbBox: {
    width: 88,
    height: 88,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: C.fill,
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  itemDetails: { flex: 1, justifyContent: 'space-between', gap: 8, paddingVertical: 2 },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemName: { fontSize: 13, fontWeight: '600', color: C.textStrong, lineHeight: 18 },
  sizePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: C.fill,
  },
  sizePillText: { fontSize: 11, fontWeight: '600', color: C.textSecondary },
  removeBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: C.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  priceBlock: { flex: 1 },
  itemPrice: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  unitPrice: { fontSize: 11, color: C.faint, marginTop: 1 },

  /* Stepper */
  qtyTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 999,
    backgroundColor: C.border,
  },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnOff: { backgroundColor: 'transparent' },
  qtyValBox: { minWidth: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 14, fontWeight: '700', color: C.text },

  /* Summary */
  summaryCard: {
    padding: 16,
    gap: 14,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  summaryLines: { gap: 8 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  summaryLabel: { flex: 1, fontSize: 13, color: C.muted },
  summaryVal: { fontSize: 13, fontWeight: '600', color: C.textSecondary },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: C.textSecondary },
  totalVal: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3 },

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
  secondaryBtnFull: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: C.fill,
  },
  secondaryBtnText: { color: C.textSecondary, fontSize: 14, fontWeight: '700' },

  /* States */
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  linkPressed: { opacity: 0.6 },
  dim: { opacity: 0.5 },
});