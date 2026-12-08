// src/screens/ProductViewScreen.jsx  (port of ProductView.jsx)
// Route: 'Product' with params { id }.
// The web "Back" button is dropped: the native stack header already has one.
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  CheckCircle,
  MessageCircleQuestion,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Tag,
  X,
  Zap,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';
import WhatsAppIcon from '@/components/WhatsappIcon';
import { isProductOutOfStock } from '@/utils/product';

// FULL international format, country code included, no "+", spaces or dashes.
const WHATSAPP_NUMBER = '917004335880';

const BLUE = '#2563EB';
const GREEN = '#25D366';

export default function ProductViewScreen() {
  const { id } = useRoute().params;
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const scrollRef = useRef(null);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedSize, setSelectedSize] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);

  const [cartLoading, setCartLoading] = useState(false);
  const [cartSuccess, setCartSuccess] = useState('');
  const [cartError, setCartError] = useState('');
  const [showWhatsApp, setShowWhatsApp] = useState(false);

  const successTimer = useRef(null);
  useEffect(() => () => {
    if (successTimer.current) clearTimeout(successTimer.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await API.get(`/api/v1/products/${id}`);
        if (!cancelled) setProduct(res.data.data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Failed to load product'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  /* ───────── derived state (computed before early returns) ───────── */
  const selectedSizeData = product?.sizes?.find(s => s.size === selectedSize);
  const maxQuantity = Number(selectedSizeData?.stock) > 0 ? Number(selectedSizeData?.stock) : 0;
  const selectedSizeOutOfStock = !!selectedSize && maxQuantity === 0;
  const outOfStock = product ? isProductOutOfStock(product) : false;
  // only block when the API explicitly says false
  const isAvailable = product?.isAvailable !== false;
  const canTransact = isAvailable && !outOfStock && !selectedSizeOutOfStock;

  /* ───────── WhatsApp ───────── */
  const getWhatsAppMessage = () => {
    if (!product) return '';
    const sizeText = selectedSize ? ` (Size: ${selectedSize})` : '';
    const reason = !isAvailable
      ? 'unavailable'
      : selectedSizeOutOfStock
        ? `out of stock in size ${selectedSize}`
        : 'out of stock';
    return (
      `Hi! I'm interested in *${product.name}*${sizeText}, but it currently shows as ${reason} in the app.\n\n` +
      `Could you let me know if/when it'll be back in stock, or if it's available another way?`
    );
  };

  const openWhatsApp = async () => {
    const number = WHATSAPP_NUMBER.replace(/[^0-9]/g, '');
    const url = `https://wa.me/${number}?text=${encodeURIComponent(getWhatsAppMessage())}`;
    setShowWhatsApp(false);
    try {
      await Linking.openURL(url);
    } catch {
      setCartError('Could not open WhatsApp.');
    }
  };

  /* ───────── actions ───────── */
  const changeQuantity = val => {
    if (val < 1 || val > maxQuantity) return;
    setQuantity(val);
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (!canTransact) return setShowWhatsApp(true);
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (!selectedSize || !selectedSizeData) return setCartError('Please select a size first');

    navigation.navigate('Checkout', {
      buyNow: true,
      product: {
        _id: product._id,
        name: product.name,
        image: product.images?.[0],
        size: selectedSize,
        quantity,
        price: selectedSizeData.price,
      },
    });
  };

  const handleAddToCart = async () => {
    if (!product) return;
    if (!canTransact) return setShowWhatsApp(true);
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (!selectedSize) return setCartError('Please select a size first');

    setCartLoading(true);
    setCartError('');
    setCartSuccess('');

    const result = await addToCart(product._id, selectedSize, quantity);
    if (result.success) {
      setCartSuccess('Added to cart successfully!');
      if (successTimer.current) clearTimeout(successTimer.current);
      successTimer.current = setTimeout(() => setCartSuccess(''), 3000);
    } else {
      setCartError(result.message ?? 'Failed to add to cart');
    }
    setCartLoading(false);
  };

  /* ───────── loading / error ───────── */
  if (loading) {
    return (
      <View style={styles.page}>
        <View style={styles.pad}>
          <Pulse style={{ height: 300, borderRadius: 20 }} />
          <Pulse style={{ height: 14, width: '25%', borderRadius: 6, marginTop: 16 }} />
          <Pulse style={{ height: 24, width: '75%', borderRadius: 6, marginTop: 10 }} />
          <Pulse style={{ height: 24, width: '33%', borderRadius: 6, marginTop: 10 }} />
          <Pulse style={{ height: 48, borderRadius: 10, marginTop: 14 }} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {[1, 2, 3].map(i => (
              <Pulse key={i} style={{ height: 36, width: 56, borderRadius: 12 }} />
            ))}
          </View>
        </View>
      </View>
    );
  }

  if (error || !product) {
    return (
      <View style={[styles.page, styles.errorPage]}>
        <View style={styles.errorChip}>
          <AlertCircle size={28} color="#EF4444" />
        </View>
        <Text style={styles.errorMsg}>{error || 'Product not found'}</Text>
        <Pressable onPress={() => navigation.goBack()} style={styles.primaryBtnSolid}>
          <Text style={styles.primaryBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const sizes = product.sizes ?? [];
  const mainImage = product.images?.[selectedImage];
  const priceText = selectedSizeData
    ? `₹${selectedSizeData.price}`
    : sizes.length
      ? `₹${Math.min(...sizes.map(s => Number(s.price)))}`
      : '—';

  const barHeight = 64 + insets.bottom;

  return (
    <View style={styles.page}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.pad, styles.scrollInner]}>
        <Reveal>
          <View style={styles.card}>
            {/* Images */}
            <View style={styles.imageBox}>
              {mainImage ? (
                <Image source={{ uri: mainImage }} style={styles.mainImage} resizeMode="cover" accessibilityLabel={product.name} />
              ) : (
                <View style={styles.centerFill}>
                  <ShoppingBag size={40} color="#BFDBFE" />
                </View>
              )}
              <View style={styles.badgeRow} pointerEvents="none">
                {!isAvailable ? (
                  <View style={styles.badge}>
                    <Text style={[styles.badgeText, { color: '#DC2626' }]}>Unavailable</Text>
                  </View>
                ) : (
                  <View />
                )}
                {outOfStock && (
                  <View style={styles.badge}>
                    <Text style={[styles.badgeText, { color: '#111827' }]}>Out of Stock</Text>
                  </View>
                )}
              </View>
            </View>

            {(product.images?.length ?? 0) > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
                {product.images.map((img, i) => (
                  <Pressable
                    key={i}
                    onPress={() => setSelectedImage(i)}
                    style={[styles.thumb, selectedImage === i && styles.thumbActive]}
                  >
                    <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {/* Info */}
            <View style={styles.info}>
              <View style={styles.catPill}>
                <View style={styles.dot} />
                <Text style={styles.catText}>{product.category}</Text>
              </View>
              <Text style={styles.name}>{product.name}</Text>

              <View style={styles.priceRow}>
                <Tag size={14} color={BLUE} />
                <Text style={styles.price}>{priceText}</Text>
                {!selectedSizeData && sizes.length > 1 && <Text style={styles.onwards}>onwards</Text>}
              </View>

              {!!product.description && <Text style={styles.desc}>{product.description}</Text>}

              {/* Sizes */}
              {sizes.length > 0 && (
                <View style={{ gap: 6 }}>
                  <Text style={styles.label}>
                    Select Size
                    {selectedSize ? (
                      <Text style={{ color: maxQuantity > 0 ? '#16A34A' : '#DC2626', fontSize: 12 }}>
                        {'  '}
                        {maxQuantity > 0 ? 'Available' : 'Out of Stock'}
                      </Text>
                    ) : null}
                  </Text>
                  <View style={styles.sizeRow}>
                    {sizes.map(s => {
                      const oos = Number(s.stock) <= 0;
                      const selected = selectedSize === s.size;
                      return (
                        <Pressable
                          key={s.size}
                          onPress={() => {
                            setSelectedSize(s.size);
                            setQuantity(1);
                            setCartError('');
                          }}
                          style={[
                            styles.sizeChip,
                            oos && styles.sizeChipOos,
                            selected && !oos && styles.sizeChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.sizeText,
                              oos && { color: selected ? '#EF4444' : '#FCA5A5', textDecorationLine: 'line-through' },
                              selected && !oos && { color: '#fff' },
                            ]}
                          >
                            {s.size}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {!selectedSize && <Text style={styles.hint}>Please select a size to continue</Text>}
                </View>
              )}

              {/* Quantity */}
              {!!selectedSize && maxQuantity > 0 && (
                <View style={{ gap: 6 }}>
                  <Text style={styles.label}>Quantity</Text>
                  <View style={styles.qtyRow}>
                    <View style={styles.qtyBox}>
                      <Pressable
                        onPress={() => changeQuantity(quantity - 1)}
                        disabled={quantity <= 1}
                        style={[styles.qtyBtn, quantity <= 1 && styles.dim]}
                      >
                        <Minus size={14} color="#1D4ED8" />
                      </Pressable>
                      <Text style={styles.qtyText}>{quantity}</Text>
                      <Pressable
                        onPress={() => changeQuantity(quantity + 1)}
                        disabled={quantity >= maxQuantity}
                        style={[styles.qtyBtn, quantity >= maxQuantity && styles.dim]}
                      >
                        <Plus size={14} color="#1D4ED8" />
                      </Pressable>
                    </View>
                    <Text style={styles.inStock}>In Stock</Text>
                  </View>
                </View>
              )}

              {/* Feedback */}
              {!!cartError && (
                <View style={styles.feedback}>
                  <AlertCircle size={14} color="#DC2626" />
                  <Text style={[styles.feedbackText, { color: '#DC2626' }]}>{cartError}</Text>
                </View>
              )}
              {!!cartSuccess && (
                <View style={styles.feedback}>
                  <CheckCircle size={14} color="#15803D" />
                  <Text style={[styles.feedbackText, { color: '#15803D' }]}>{cartSuccess}</Text>
                </View>
              )}

              {/* Inline WhatsApp enquiry when unavailable */}
              {!canTransact && (
                <Pressable onPress={openWhatsApp} style={styles.waBtn}>
                  <WhatsAppIcon size={16} />
                  <Text style={styles.waBtnText}>Check Availability on WhatsApp</Text>
                </Pressable>
              )}

              <View style={styles.stockRow}>
                <Package size={13} color="#9CA3AF" />
                <Text style={[styles.stockText, { color: outOfStock ? '#DC2626' : '#16A34A' }]}>
                  {outOfStock ? 'Out of Stock' : 'Available'}
                </Text>
              </View>
            </View>
          </View>
        </Reveal>
        </View>

        <Footer
          variant="compact"
          extraBottom={barHeight}
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>

      {/* Sticky action bar */}
      <View style={[styles.bar, { paddingBottom: 10 + insets.bottom }]}>
        <Pressable onPress={() => navigation.navigate('Cart')} style={styles.cartBtn} accessibilityLabel="View cart">
          <ShoppingCart size={17} color="#1D4ED8" />
        </Pressable>

        <Pressable onPress={handleAddToCart} disabled={cartLoading} style={[styles.secondaryBtn, cartLoading && styles.dim]}>
          {cartLoading ? (
            <ActivityIndicator size="small" color={BLUE} />
          ) : (
            <ShoppingBag size={15} color={canTransact ? '#1D4ED8' : '#9CA3AF'} />
          )}
          <Text style={[styles.secondaryText, !canTransact && { color: '#9CA3AF' }]}>
            {cartLoading ? 'Adding...' : 'Add to Cart'}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleBuyNow}
          style={[styles.primaryBtn, !canTransact && styles.primaryBtnOff]}
        >
          <Zap size={15} color="#fff" fill="#fff" />
          <Text style={styles.primaryBtnText}>{!canTransact ? 'Out of Stock' : 'Buy Now'}</Text>
        </Pressable>
      </View>

      {/* WhatsApp availability popup */}
      <Modal
        visible={showWhatsApp}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowWhatsApp(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setShowWhatsApp(false)}>
          <Pressable style={[styles.modal, { marginBottom: 16 + insets.bottom, maxWidth: Math.min(screenW - 32, 420) }]} onPress={() => {}}>
            <View style={styles.modalTop}>
              <View style={styles.waChip}>
                <WhatsAppIcon size={24} color="#16A34A" />
              </View>
              <Pressable onPress={() => setShowWhatsApp(false)} hitSlop={10} accessibilityLabel="Close">
                <X size={18} color="#9CA3AF" />
              </Pressable>
            </View>

            <View style={styles.modalTitleRow}>
              <MessageCircleQuestion size={16} color="#9CA3AF" />
              <Text style={styles.modalTitle}>
                {!isAvailable
                  ? 'This item is currently unavailable'
                  : selectedSizeOutOfStock
                    ? `Size ${selectedSize} is out of stock`
                    : 'This item is out of stock'}
              </Text>
            </View>
            <Text style={styles.modalBody}>
              We're sorry — <Text style={{ fontWeight: '600', color: '#374151' }}>{product.name}</Text>
              {selectedSize ? ` (Size ${selectedSize})` : ''} isn't ready to ship right now. Message us on
              WhatsApp and we'll check availability or notify you when it's back.
            </Text>

            <Pressable onPress={openWhatsApp} style={[styles.waBtn, { paddingVertical: 13 }]}>
              <WhatsAppIcon size={16} />
              <Text style={styles.waBtnText}>Ask on WhatsApp</Text>
            </Pressable>
            <Pressable onPress={() => setShowWhatsApp(false)} style={{ alignItems: 'center', paddingVertical: 4 }}>
              <Text style={styles.later}>Maybe later</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F1F5FF' },
  pad: { padding: 12 },
  scrollInner: { flex: 1, paddingBottom: 20 },
  errorPage: { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  errorChip: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.1)',
  },
  errorMsg: { color: '#6B7280', fontSize: 16, textAlign: 'center' },
  dim: { opacity: 0.4 },

  card: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    overflow: 'hidden',
    shadowColor: BLUE,
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  imageBox: {
    margin: 12,
    aspectRatio: 1,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  mainImage: { width: '100%', height: '100%' },
  centerFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badgeRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  thumbs: { paddingHorizontal: 12, gap: 6, paddingBottom: 4 },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  thumbActive: { borderColor: BLUE },

  info: { padding: 16, gap: 12 },
  catPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(219,234,254,1)',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
  catText: { color: '#1D4ED8', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  name: { fontSize: 20, fontWeight: '900', color: '#111827', lineHeight: 25 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  price: { fontSize: 24, fontWeight: '900', color: '#111827' },
  onwards: { fontSize: 12, color: '#9CA3AF', fontWeight: '500' },
  desc: { fontSize: 13, color: '#6B7280', lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '700', color: '#374151' },
  hint: { fontSize: 12, color: '#9CA3AF' },

  sizeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sizeChip: {
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(209,213,219,0.9)',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  sizeChipActive: { backgroundColor: BLUE, borderColor: BLUE },
  sizeChipOos: { backgroundColor: 'rgba(254,242,242,0.7)', borderColor: 'rgba(252,165,165,0.6)' },
  sizeText: { fontSize: 13, fontWeight: '700', color: '#374151' },

  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qtyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(219,234,254,1)',
  },
  qtyBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  qtyText: { width: 36, textAlign: 'center', fontSize: 14, fontWeight: '900', color: '#111827' },
  inStock: { fontSize: 12, fontWeight: '700', color: '#16A34A' },

  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(229,231,235,1)',
  },
  feedbackText: { fontSize: 13, flex: 1 },

  waBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: GREEN,
  },
  waBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stockText: { fontSize: 12, fontWeight: '700' },

  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(229,231,235,0.9)',
  },
  cartBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(219,234,254,1)',
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1.5,
    borderColor: 'rgba(37,99,235,0.45)',
  },
  secondaryText: { color: '#1D4ED8', fontSize: 13, fontWeight: '700' },
  primaryBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: BLUE,
  },
  primaryBtnOff: { backgroundColor: 'rgba(100,116,139,0.6)' },
  primaryBtnSolid: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: BLUE },
  primaryBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },

  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 16 },
  modal: {
    width: '100%',
    padding: 20,
    gap: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.98)',
  },
  modalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  waChip: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,197,94,0.14)',
  },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  modalTitle: { fontSize: 16, fontWeight: '900', color: '#111827', flex: 1 },
  modalBody: { fontSize: 14, color: '#6B7280', lineHeight: 21 },
  later: { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
});
