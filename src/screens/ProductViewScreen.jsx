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
  Plus,
  ShoppingBag,
  ShoppingCart,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import WhatsAppIcon from '@/components/WhatsappIcon';
import { isProductOutOfStock } from '@/utils/product';

// FULL international format, country code included, no "+", spaces or dashes.
const WHATSAPP_NUMBER = '917004335880';

const BLUE = '#2563EB';

export default function ProductViewScreen() {
  const id = useRoute().params?.id;
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const scrollRef = useRef(null);
  const galleryRef = useRef(null);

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
    setError('');
    setSelectedSize(null);
    setQuantity(1);
    setSelectedImage(0);
    setCartError('');
    setCartSuccess('');

    if (!id) {
      setProduct(null);
      setLoading(false);
      setError('Product not found');
      return undefined;
    }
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
      <ScrollView style={styles.page} showsVerticalScrollIndicator={false}>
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
      </ScrollView>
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
  const images = product.images ?? [];
  const priceText = selectedSizeData
    ? `₹${selectedSizeData.price}`
    : sizes.length
      ? `₹${Math.min(...sizes.map(s => Number(s.price)))}`
      : '—';

  const barHeight = 64 + insets.bottom;

  const selectImage = index => {
    setSelectedImage(index);
    galleryRef.current?.scrollTo({ x: index * screenW, animated: true });
  };

  return (
    <View style={styles.page}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scrollInner}>
          <View style={styles.card}>
            {/* Images */}
            <View style={styles.imageBox}>
              {images.length > 0 ? (
                <ScrollView
                  ref={galleryRef}
                  horizontal
                  pagingEnabled
                  nestedScrollEnabled
                  directionalLockEnabled
                  decelerationRate="fast"
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={e => {
                    if (screenW <= 0) return;
                    const next = Math.round(e.nativeEvent.contentOffset.x / screenW);
                    setSelectedImage(Math.max(0, Math.min(next, images.length - 1)));
                  }}
                >
                  {images.map((img, i) => (
                    <Image
                      key={`${img}-${i}`}
                      source={{ uri: img }}
                      style={[styles.mainImage, { width: screenW }]}
                      resizeMode="cover"
                      fadeDuration={150}
                      accessibilityLabel={`${product.name} image ${i + 1}`}
                    />
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.centerFill}>
                  <ShoppingBag size={40} color="#93C5FD" />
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
              {images.length > 1 && (
                <View style={styles.imageDots} pointerEvents="none">
                  {images.map((_, i) => (
                    <View key={i} style={[styles.imageDot, selectedImage === i && styles.imageDotActive]} />
                  ))}
                </View>
              )}
            </View>

            {images.length > 1 && (
              <ScrollView
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbs}
              >
                {images.map((img, i) => (
                  <Pressable
                    key={i}
                    onPress={() => selectImage(i)}
                    style={({ pressed }) => [
                      styles.thumb,
                      selectedImage === i && styles.thumbActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {/* Info */}
            <View style={styles.info}>
              <Text style={styles.category}>{product.category}</Text>
              <Text style={styles.name}>{product.name}</Text>

              <View style={styles.priceRow}>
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
                            setCartSuccess('');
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
                        <Minus size={14} color={BLUE} />
                      </Pressable>
                      <Text style={styles.qtyText}>{quantity}</Text>
                      <Pressable
                        onPress={() => changeQuantity(quantity + 1)}
                        disabled={quantity >= maxQuantity}
                        style={[styles.qtyBtn, quantity >= maxQuantity && styles.dim]}
                      >
                        <Plus size={14} color={BLUE} />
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

            </View>
          </View>
        </View>

        <Footer
          variant="compact"
          extraBottom={barHeight}
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>

      {/* Sticky action bar */}
      <View style={[styles.bar, { paddingBottom: 10 + insets.bottom }]}>
        <Pressable
          onPress={() => navigation.navigate('Cart')}
          style={({ pressed }) => [styles.cartBtn, pressed && styles.pressed]}
          accessibilityLabel="View cart"
        >
          <ShoppingCart size={19} color="#374151" />
        </Pressable>

        <Pressable
          onPress={handleAddToCart}
          disabled={cartLoading}
          style={({ pressed }) => [styles.secondaryBtn, cartLoading && styles.dim, pressed && !cartLoading && styles.pressed]}
        >
          {cartLoading ? (
            <ActivityIndicator size="small" color={BLUE} />
          ) : (
            <ShoppingBag size={15} color={canTransact ? BLUE : '#9CA3AF'} />
          )}
          <Text style={[styles.secondaryText, !canTransact && { color: '#9CA3AF' }]}>
            {cartLoading ? 'Adding...' : 'Add to Cart'}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleBuyNow}
          style={({ pressed }) => [styles.primaryBtn, !canTransact && styles.primaryBtnOff, pressed && styles.pressed]}
        >
          <Text style={styles.primaryBtnText}>{!canTransact ? 'Out of Stock' : 'Buy Now'}</Text>
        </Pressable>
      </View>

      {/* WhatsApp availability popup (lazy-mounted) */}
      {showWhatsApp && (
        <Modal
          visible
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
      )}
    </View>
  );
}

const row = { flexDirection: 'row', alignItems: 'center' };
const center = { alignItems: 'center', justifyContent: 'center' };
const button = { ...row, justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 20, borderRadius: 999 };

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  pad: { padding: 16 },
  scrollInner: { flex: 1 },
  errorPage: { ...center, gap: 16, padding: 24 },
  errorChip: { ...center, width: 56, height: 56, borderRadius: 16, backgroundColor: '#FEF2F2' },
  errorMsg: { fontSize: 14, color: '#6B7280', textAlign: 'center' },
  dim: { opacity: 0.4 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  card: { backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  imageBox: { aspectRatio: 1, backgroundColor: '#F1F5F9' },
  mainImage: { height: '100%' },
  imageDots: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  imageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  imageDotActive: {
    width: 16,
    backgroundColor: '#2563EB',
  },
  centerFill: { ...center, flex: 1 },
  badgeRow: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#FFFFFF' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  thumbs: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  thumb: { width: 56, height: 56, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbActive: { borderColor: BLUE },

  info: { padding: 16, gap: 14 },
  category: { marginBottom: -8, fontSize: 12, fontWeight: '600', color: '#6B7280', textTransform: 'capitalize' },
  name: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: -6 },
  price: { fontSize: 24, fontWeight: '800', color: '#111827' },
  onwards: { fontSize: 12, color: '#6B7280' },
  desc: { fontSize: 13, lineHeight: 20, color: '#6B7280' },
  label: { fontSize: 13, fontWeight: '700', color: '#111827' },
  hint: { fontSize: 12, color: '#6B7280' },

  sizeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sizeChip: { ...center, minWidth: 48, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB' },
  sizeChipActive: { backgroundColor: BLUE, borderColor: BLUE },
  sizeChipOos: { backgroundColor: '#F8FAFC', borderStyle: 'dashed' },
  sizeText: { fontSize: 13, fontWeight: '700', color: '#374151' },

  qtyRow: { ...row, gap: 12 },
  qtyBox: { ...row, borderRadius: 999, backgroundColor: '#F1F5F9' },
  qtyBtn: { ...center, width: 44, height: 44 },
  qtyText: { width: 32, textAlign: 'center', fontSize: 15, fontWeight: '800', color: '#111827' },
  inStock: { fontSize: 12, fontWeight: '700', color: '#15803D' },

  feedback: { ...row, gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#F8FAFC' },
  feedbackText: { flex: 1, fontSize: 13 },

  waBtn: { ...button, backgroundColor: '#16A34A' },
  waBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  bar: {
    ...row,
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
  },
  cartBtn: { ...center, width: 44, height: 44, borderRadius: 22, backgroundColor: '#F1F5F9' },
  secondaryBtn: { ...button, flex: 1, minHeight: 44, paddingHorizontal: 8, backgroundColor: '#EFF6FF' },
  secondaryText: { color: BLUE, fontSize: 14, fontWeight: '700' },
  primaryBtn: { ...button, flex: 1, minHeight: 44, paddingHorizontal: 8, backgroundColor: BLUE },
  primaryBtnOff: { backgroundColor: '#9CA3AF' },
  primaryBtnSolid: { ...button, backgroundColor: BLUE },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 16, backgroundColor: 'rgba(15,23,42,0.4)' },
  modal: { width: '100%', padding: 20, gap: 12, borderRadius: 22, backgroundColor: '#FFFFFF' },
  modalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  waChip: { ...center, width: 48, height: 48, borderRadius: 16, backgroundColor: '#F0FDF4' },
  modalTitleRow: { ...row, gap: 6 },
  modalTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: '#111827' },
  modalBody: { fontSize: 13, lineHeight: 20, color: '#6B7280' },
  later: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
});