// src/screens/CartScreen.jsx  (port of web Cart.jsx)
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
  ChevronRight,
  Minus,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';

export default function CartScreen() {
  const { user, loading: authLoading } = useAuth();
  const navigation = useNavigation();
  const scrollRef = useRef(null);

  const {
    cart,
    total,
    loading,
    error,
    updateItem,
    removeItem,
    clearCart,
  } = useCart();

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

  if (!authLoading && !user) {
    return (
      <View style={[styles.page, styles.centerBox]}>
        <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
        <View style={[styles.blob, styles.blob2]} pointerEvents="none" />
        <View style={styles.emptyCard}>
          <View style={styles.iconChipLg}>
            <ShoppingCart size={28} color={BLUE} />
          </View>
          <Text style={styles.emptyTitle}>Please log in to view your cart</Text>
          <Pressable
            onPress={() => navigation.navigate('Login')}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Go to Login</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.scrollContent}>
          <Pulse style={{ height: 36, width: 140, borderRadius: 12 }} />
          {[1, 2, 3].map(i => (
            <Pulse key={i} style={{ height: 112, borderRadius: 20 }} />
          ))}
          <Pulse style={{ height: 220, borderRadius: 20 }} />
        </View>
      </View>
    );
  }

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
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
              accessibilityLabel="Go back"
            >
              <ArrowLeft size={18} color={BLUE_DARK} />
            </Pressable>
            <View>
              <View style={styles.pill}>
                <View style={styles.pillDot} />
                <Text style={styles.pillText}>My Cart</Text>
              </View>
              {!isEmpty && (
                <Text style={styles.itemCount}>
                  {cart.items.length} item{cart.items.length > 1 ? 's' : ''}
                </Text>
              )}
            </View>
          </View>

          {!isEmpty && (
            <Pressable
              onPress={handleClearCart}
              disabled={clearingCart}
              style={({ pressed }) => [
                styles.clearBtn,
                clearingCart && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <Trash2 size={13} color="#EF4444" />
              <Text style={styles.clearBtnText}>
                {clearingCart ? 'Clearing...' : 'Clear Cart'}
              </Text>
            </Pressable>
          )}
        </View>

        {/* Error */}
        {!!(error || actionError) && (
          <View style={styles.errorBanner}>
            <AlertCircle size={15} color="#DC2626" />
            <Text style={styles.errorBannerText}>{actionError || error}</Text>
          </View>
        )}

        {/* Empty Cart */}
        {isEmpty ? (
          <Reveal>
            <View style={styles.emptyCard}>
              <View style={styles.iconChipLg}>
                <ShoppingCart size={28} color={BLUE} />
              </View>
              <Text style={styles.emptyTitle}>Your cart is empty</Text>
              <Text style={styles.emptySub}>Add some products to get started</Text>
              <Pressable
                onPress={() => navigation.navigate('Home')}
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
              >
                <ShoppingBag size={15} color="#fff" />
                <Text style={styles.primaryBtnText}>Start Shopping</Text>
              </Pressable>
            </View>
          </Reveal>
        ) : (
          <View style={styles.bodyGap}>
            {/* Cart Items */}
            <View style={styles.itemsList}>
              {cart.items.map((item, idx) => {
                const productId = item.product?._id || item.product;
                const key = `${productId}-${item.size}`;
                const isUpdating = updatingItem === key;
                const isRemoving = removingItem === key;
                const productName = item.product?.name || 'Product';
                const productImage = item.product?.images?.[0] || null;
                const maxStock =
                  item.product?.sizes?.find(s => s.size === item.size)?.stock || 99;

                return (
                  <Reveal key={key} delay={Math.min(idx, 8) * 70}>
                    <View style={[styles.itemCard, isRemoving && styles.itemRemoving]}>
                      {/* Image */}
                      <Pressable
                        onPress={() => navigation.navigate('ProductDetail', { id: productId })}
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
                            <ShoppingBag size={20} color="#93C5FD" />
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
                            >
                              <Text style={styles.itemName} numberOfLines={2}>
                                {productName}
                              </Text>
                            </Pressable>
                            <View style={styles.sizePill}>
                              <Text style={styles.sizePillText}>Size: {item.size}</Text>
                            </View>
                          </View>

                          <Pressable
                            onPress={() => handleRemoveItem(productId, item.size)}
                            disabled={isRemoving}
                            hitSlop={8}
                            style={styles.removeBtn}
                            accessibilityLabel="Remove item"
                          >
                            <Trash2 size={15} color="#9CA3AF" />
                          </Pressable>
                        </View>

                        <View style={styles.itemBottomRow}>
                          <View style={styles.priceBlock}>
                            <Tag size={12} color={BLUE_DARK} />
                            <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                            {item.quantity > 1 && (
                              <Text style={styles.unitPrice}>
                                (₹{item.price} × {item.quantity})
                              </Text>
                            )}
                          </View>

                          <View style={styles.qtyBox}>
                            <Pressable
                              onPress={() =>
                                handleUpdateQuantity(productId, item.size, item.quantity - 1)
                              }
                              disabled={isUpdating || item.quantity <= 1}
                              style={[
                                styles.qtyBtn,
                                (isUpdating || item.quantity <= 1) && styles.dim,
                              ]}
                            >
                              <Minus size={13} color={BLUE_DARK} />
                            </Pressable>
                            <View style={styles.qtyValBox}>
                              {isUpdating ? (
                                <ActivityIndicator size="small" color={BLUE} />
                              ) : (
                                <Text style={styles.qtyText}>{item.quantity}</Text>
                              )}
                            </View>
                            <Pressable
                              onPress={() =>
                                handleUpdateQuantity(productId, item.size, item.quantity + 1)
                              }
                              disabled={isUpdating || item.quantity >= maxStock}
                              style={[
                                styles.qtyBtn,
                                (isUpdating || item.quantity >= maxStock) && styles.dim,
                              ]}
                            >
                              <Plus size={13} color={BLUE_DARK} />
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    </View>
                  </Reveal>
                );
              })}
            </View>

            {/* Order Summary */}
            <Reveal delay={120}>
              <View style={styles.summaryCard}>
                <View style={styles.pill}>
                  <View style={styles.pillDot} />
                  <Text style={styles.pillText}>Order Summary</Text>
                </View>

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
                  style={({ pressed }) => [styles.primaryBtnFull, pressed && styles.pressed]}
                >
                  <Text style={styles.primaryBtnText}>Proceed to Checkout</Text>
                  <ChevronRight size={16} color="#fff" />
                </Pressable>

                <Pressable
                  onPress={() => navigation.navigate('Home')}
                  style={({ pressed }) => [styles.secondaryBtnFull, pressed && styles.pressed]}
                >
                  <ArrowLeft size={14} color={BLUE_DARK} />
                  <Text style={styles.secondaryBtnText}>Continue Shopping</Text>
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
  page: { flex: 1, backgroundColor: '#EFF6FF' },
  centerBox: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  blob: { position: 'absolute', borderRadius: 999 },
  blob1: {
    width: 300,
    height: 300,
    top: -110,
    left: -100,
    backgroundColor: 'rgba(59,130,246,0.14)',
  },
  blob2: {
    width: 280,
    height: 280,
    bottom: -90,
    right: -90,
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, padding: 16, paddingBottom: 24, gap: 16 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
  pillText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },
  itemCount: { fontSize: 12, color: '#9CA3AF', marginTop: 4, marginLeft: 4 },

  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  clearBtnText: { fontSize: 12, fontWeight: '700', color: '#EF4444' },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorBannerText: { fontSize: 13, color: '#DC2626', flex: 1 },

  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 10,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    shadowColor: BLUE,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  iconChipLg: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#1F2937', textAlign: 'center' },
  emptySub: { fontSize: 13, color: '#9CA3AF', marginBottom: 6 },

  bodyGap: { gap: 16 },
  itemsList: { gap: 12 },
  itemCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: BLUE,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  itemRemoving: { opacity: 0.5 },
  thumbBox: {
    width: 84,
    height: 84,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#EFF6FF',
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  itemDetails: { flex: 1, justifyContent: 'space-between', gap: 10 },
  itemTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  itemName: { fontSize: 14, fontWeight: '700', color: '#1F2937', lineHeight: 19 },
  sizePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  sizePillText: { fontSize: 11, fontWeight: '700', color: BLUE_DARK },
  removeBtn: { padding: 4 },

  itemBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  priceBlock: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap', flex: 1 },
  itemPrice: { fontSize: 15, fontWeight: '900', color: BLUE_DARK },
  unitPrice: { fontSize: 11, color: '#9CA3AF' },

  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  qtyBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  qtyValBox: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  qtyText: { fontSize: 13, fontWeight: '900', color: '#111827' },
  dim: { opacity: 0.35 },

  summaryCard: {
    padding: 18,
    gap: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    shadowColor: BLUE,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  summaryLines: { gap: 8, paddingTop: 2 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  summaryLabel: { flex: 1, fontSize: 13, color: '#6B7280' },
  summaryVal: { fontSize: 13, fontWeight: '700', color: '#374151' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5EDFB',
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: '#374151' },
  totalVal: { fontSize: 20, fontWeight: '900', color: BLUE_DARK },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: BLUE,
  },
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
  secondaryBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  secondaryBtnText: { color: BLUE_DARK, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
});
