// src/components/ProductCard.jsx
import React, { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ArrowUpRight, ShoppingBag } from 'lucide-react-native';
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

          {sizeCount > 0 && !outOfStock && (
            <View style={styles.sizePill}>
              <Text style={styles.sizeText}>
                {sizeCount} size{sizeCount > 1 ? 's' : ''}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={2}>
            {product.name}
          </Text>
          <View style={styles.priceRow}>
            <View style={styles.priceBox}>
              <Text style={styles.from}>{sizeCount > 1 && minPrice !== null ? 'From' : 'Price'}</Text>
              <Text style={[styles.price, outOfStock && styles.priceOut]} numberOfLines={1}>
                {minPrice !== null ? `₹${minPrice}` : '—'}
              </Text>
            </View>
            <View style={[styles.arrow, outOfStock && styles.arrowOut]}>
              <ArrowUpRight size={17} color={outOfStock ? '#9CA3AF' : '#FFFFFF'} />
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
    padding: 6,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  imageWrap: { aspectRatio: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: '#F1F5F9' },
  dim: { backgroundColor: 'rgba(255,255,255,0.55)' },

  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#2563EB',
  },
  badgeOut: { backgroundColor: '#111827' },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  sizePill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  sizeText: { color: '#374151', fontSize: 10, fontWeight: '600' },

  info: { paddingHorizontal: 6, paddingTop: 10, paddingBottom: 4, gap: 8 },
  name: { minHeight: 36, fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#1F2937' },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 },
  priceBox: { flex: 1 },
  from: { fontSize: 10, fontWeight: '500', color: '#9CA3AF' },
  price: { fontSize: 17, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  priceOut: { color: '#9CA3AF' },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
  },
  arrowOut: { backgroundColor: '#F3F4F6' },
  skelLine: { height: 12, borderRadius: 999, overflow: 'hidden', marginVertical: 4 },
});