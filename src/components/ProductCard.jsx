// src/components/ProductCard.jsx
import React, { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ArrowRight, Layers, ShoppingBag } from 'lucide-react-native';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';
import { getMinPrice, isProductOutOfStock, isSetProduct } from '@/utils/product';

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';

function ProductCard({ product, index, width, showSetBadge = false, FallbackIcon = ShoppingBag }) {
  const navigation = useNavigation();
  const [loaded, setLoaded] = useState(false);

  const minPrice = getMinPrice(product);
  const outOfStock = isProductOutOfStock(product);
  const isSet = showSetBadge && isSetProduct(product);
  const sizeCount = product.sizes?.length ?? 0;
  const image = product.images?.[0];

  const open = () => navigation.navigate('ProductDetail', { id: product._id });

  return (
    <Reveal delay={Math.min(index, 11) * 70}>
      <View style={{ width }}>
        <Pressable
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={`${product.name}${outOfStock ? ', out of stock' : ''}`}
          style={({ pressed }) => [
            styles.card,
            outOfStock && styles.cardOut,
            pressed && styles.cardPressed,
          ]}
        >
          {/* Image */}
          <View style={styles.imageWrap}>
            {image ? (
              <>
                {!loaded && (
                  <View style={styles.fill}>
                    <Pulse style={{ flex: 1 }} />
                  </View>
                )}
                <Image
                  source={{ uri: image }}
                  style={[styles.fill, { opacity: loaded ? 1 : 0 }]}
                  resizeMode="cover"
                  onLoad={() => setLoaded(true)}
                  onError={() => setLoaded(true)}
                  accessibilityLabel={product.name}
                />
              </>
            ) : (
              <View style={styles.center}>
                <FallbackIcon size={34} color="#BFDBFE" />
              </View>
            )}

            {isSet && (
              <View style={styles.setBadge}>
                <Layers size={11} color="#fff" />
                <Text style={styles.setBadgeText}>Set</Text>
              </View>
            )}

            {!outOfStock && sizeCount > 0 && (
              <View style={styles.sizeBadge}>
                <Text style={styles.sizeBadgeText}>
                  {sizeCount} size{sizeCount > 1 ? 's' : ''}
                </Text>
              </View>
            )}

            {outOfStock && (
              <View style={styles.oosOverlay} pointerEvents="none">
                <View style={styles.oosPill}>
                  <Text style={styles.oosText}>Out of stock</Text>
                </View>
              </View>
            )}
          </View>

          {/* Info */}
          <View style={styles.info}>
            <Text style={styles.name} numberOfLines={2}>
              {product.name}
            </Text>

            <View style={styles.priceRow}>
              {sizeCount > 1 && minPrice !== null && <Text style={styles.from}>From</Text>}
              <Text style={styles.price}>{minPrice !== null ? `₹${minPrice}` : '—'}</Text>
            </View>

            <View style={[styles.btn, outOfStock && styles.btnOut]}>
              <Text style={[styles.btnText, outOfStock && styles.btnTextOut]}>
                {outOfStock ? 'View details' : 'View product'}
              </Text>
              <ArrowRight size={14} color={outOfStock ? '#6B7280' : '#fff'} />
            </View>
          </View>
        </Pressable>
      </View>
    </Reveal>
  );
}

export default memo(ProductCard);

export const SkeletonCard = ({ width }) => (
  <View style={{ width }}>
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        <View style={styles.fill}>
          <Pulse style={{ flex: 1 }} />
        </View>
      </View>
      <View style={styles.info}>
        <View style={[styles.skelLine, { width: '75%' }]}>
          <Pulse style={{ flex: 1 }} />
        </View>
        <View style={[styles.skelLine, { width: '35%' }]}>
          <Pulse style={{ flex: 1 }} />
        </View>
        <View style={styles.skelBtn}>
          <Pulse style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5EDFB',
    overflow: 'hidden',
    shadowColor: BLUE,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  cardOut: { opacity: 0.8 },
  cardPressed: { transform: [{ scale: 0.98 }] },

  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  imageWrap: {
    aspectRatio: 1,
    margin: 6,
    borderRadius: 17,
    overflow: 'hidden',
    backgroundColor: '#EFF6FF',
  },

  oosOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  oosPill: {
    backgroundColor: 'rgba(17,24,39,0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  oosText: { color: '#fff', fontSize: 12, fontWeight: '700' },

  setBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: BLUE_DARK,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  setBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  sizeBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  sizeBadgeText: { color: '#374151', fontSize: 11, fontWeight: '600' },

  info: { paddingHorizontal: 12, paddingBottom: 12, paddingTop: 4, gap: 8 },
  name: { fontSize: 14, fontWeight: '700', color: '#111827', lineHeight: 19, minHeight: 38 },

  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  from: { fontSize: 12, color: '#9CA3AF', fontWeight: '500' },
  price: { fontSize: 19, fontWeight: '900', color: BLUE_DARK },

  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: BLUE,
  },
  btnOut: { backgroundColor: '#F3F4F6' },
  btnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  btnTextOut: { color: '#6B7280' },

  skelLine: { height: 14, borderRadius: 999, overflow: 'hidden' },
  skelBtn: { height: 38, borderRadius: 14, marginTop: 4, overflow: 'hidden' },
});
