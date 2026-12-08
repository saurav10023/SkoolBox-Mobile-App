// src/components/ProductCard.jsx
import React, { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight, ShoppingBag } from 'lucide-react-native';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';
import { getMinPrice, isProductOutOfStock, isSetProduct } from '@/utils/product';

function ProductCard({ product, index, width, showSetBadge = false, FallbackIcon = ShoppingBag }) {
  const navigation = useNavigation();
  const [loaded, setLoaded] = useState(false);

  const minPrice = getMinPrice(product);
  const outOfStock = isProductOutOfStock(product);
  const isSet = showSetBadge && isSetProduct(product);
  const sizeCount = product.sizes?.length ?? 0;
  const image = product.images?.[0];
  const totalStock = (product.sizes ?? []).reduce((sum, v) => sum + Number(v.stock || 0), 0);
  const lowStock = !outOfStock && totalStock > 0 && totalStock <= 5;

  const open = () => navigation.navigate('ProductDetail', { id: product._id });

  return (
    <Reveal delay={Math.min(index, 5) * 60}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}${outOfStock ? ', out of stock' : ''}`}
        style={({ pressed }) => [styles.card, { width }, pressed && styles.pressed]}
      >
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
              />
            </>
          ) : (
            <View style={styles.center}>
              <FallbackIcon size={32} color="#93C5FD" />
            </View>
          )}

          {outOfStock && <View style={[styles.fill, styles.dim]} />}

          {(outOfStock || isSet) && (
            <View style={[styles.badge, outOfStock && styles.badgeOut]}>
              <Text style={styles.badgeText}>{outOfStock ? 'Sold out' : 'Set'}</Text>
            </View>
          )}


          {lowStock && (
            <View style={styles.lowBadge}>
              <Text style={styles.badgeText}>Only {totalStock} left</Text>
            </View>
          )}
        </View>

        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={styles.meta}>
            {sizeCount > 0 ? `${sizeCount} size${sizeCount > 1 ? 's' : ''}` : ' '}
          </Text>
          <View style={styles.priceRow}>
            <Text style={[styles.price, outOfStock && styles.priceOut]} numberOfLines={1}>
              {sizeCount > 1 && minPrice !== null && <Text style={styles.from}>From </Text>}
              {minPrice !== null ? `₹${minPrice}` : '—'}
            </Text>
            <View style={[styles.arrow, outOfStock && styles.arrowOut]}>
              <ChevronRight size={16} color={outOfStock ? '#9CA3AF' : '#2563EB'} />
            </View>
          </View>
        </View>
      </Pressable>
    </Reveal>
  );
}

export default memo(ProductCard);

export const SkeletonCard = ({ width }) => (
  <View style={[styles.card, { width }]}>
    <View style={styles.imageWrap}>
      <Pulse style={{ flex: 1 }} />
    </View>
    <View style={styles.info}>
      <View style={[styles.skelLine, { width: '80%' }]}>
        <Pulse style={{ flex: 1 }} />
      </View>
      <View style={[styles.skelLine, { width: '40%' }]}>
        <Pulse style={{ flex: 1 }} />
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEF2F7',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  imageWrap: { aspectRatio: 1, backgroundColor: '#F1F5F9' },
  dim: { backgroundColor: 'rgba(255,255,255,0.55)' },

  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#2563EB',
  },
  lowBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#B45309',
  },
  badgeOut: { backgroundColor: '#111827' },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },

  info: { padding: 10 },
  name: { minHeight: 36, fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#1F2937' },
  meta: { marginTop: 2, fontSize: 11, color: '#6B7280' },
  priceRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  price: { flexShrink: 1, fontSize: 16, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  priceOut: { color: '#9CA3AF' },
  from: { fontSize: 11, fontWeight: '500', color: '#6B7280' },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
  },
  arrowOut: { backgroundColor: '#F3F4F6' },
  skelLine: { height: 12, borderRadius: 999, overflow: 'hidden', marginVertical: 4 },
});