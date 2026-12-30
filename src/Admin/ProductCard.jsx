// src/admin/ProductCard.jsx
import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Boxes, Eye, EyeOff, Package } from 'lucide-react-native';
import { COLORS, formatPriceRange, getSizeColor, getStockStatus } from './productUtils';

const MAX_CHIPS = 4;

const chipBackground = stock =>
  stock <= 0 ? COLORS.dangerSoft : getSizeColor(stock) === COLORS.warn ? COLORS.warnSoft : COLORS.chip;

function ProductCard({ product, busy, onOpen, onStock, onToggle, style }) {
  const status = getStockStatus(product);
  const visible = status.sizes.slice(0, MAX_CHIPS);
  const rest = status.sizes.slice(MAX_CHIPS);
  // The "+N" chip takes the colour of the worst size it hides.
  const restWorst = rest.length ? Math.min(...rest.map(s => s.stockNum)) : 0;

  const badge = status.outOfStock
    ? { label: 'Out of stock', color: COLORS.danger, bg: COLORS.dangerSoft }
    : status.lowStock
      ? { label: `Low · ${status.total}`, color: COLORS.warn, bg: COLORS.warnSoft }
      : { label: `${status.total} in stock`, color: COLORS.ok, bg: COLORS.okSoft };

  return (
    <View style={[styles.card, style]}>
      <Pressable
        onPress={() => onOpen(product)}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, ${formatPriceRange(product)}, ${badge.label}${product.isAvailable ? '' : ', hidden'}`}
      >
        <View style={styles.thumb}>
          {product.images?.[0] ? (
            <Image source={{ uri: product.images[0] }} style={styles.image} resizeMode="cover" />
          ) : (
            <Package size={22} color={COLORS.faint} />
          )}
          {!product.isAvailable && (
            <View style={styles.hiddenOverlay}>
              <Text style={styles.hiddenText}>Hidden</Text>
            </View>
          )}
        </View>

        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={1}>{product.name}</Text>
          <View style={styles.row}>
            <Text style={styles.price}>{formatPriceRange(product)}</Text>
            <Text style={[styles.badge, { color: badge.color, backgroundColor: badge.bg }]}>
              {badge.label}
            </Text>
          </View>
          <View style={styles.row}>
            {visible.map((s, i) => (
              <Text
                key={`${s.size}-${i}`}
                style={[styles.chip, { color: getSizeColor(s.stockNum), backgroundColor: chipBackground(s.stockNum) }]}
              >
                {s.size}: {s.stockNum}
              </Text>
            ))}
            {rest.length > 0 && (
              <Text style={[styles.chip, { color: getSizeColor(restWorst), backgroundColor: chipBackground(restWorst) }]}>
                +{rest.length}
              </Text>
            )}
          </View>
        </View>
      </Pressable>

      <View style={styles.actions}>
        <Pressable
          onPress={() => onStock(product)}
          style={[styles.actionBtn, styles.stockBtn]}
          hitSlop={3}
          accessibilityRole="button"
          accessibilityLabel={`Update stock for ${product.name}`}
        >
          <Boxes size={17} color={COLORS.primary} />
        </Pressable>
        <Pressable
          onPress={() => onToggle(product)}
          disabled={busy}
          style={styles.actionBtn}
          hitSlop={3}
          accessibilityRole="button"
          accessibilityLabel={`${product.isAvailable ? 'Hide' : 'Show'} ${product.name}`}
        >
          {busy ? (
            <ActivityIndicator size="small" color={COLORS.muted} />
          ) : product.isAvailable ? (
            <Eye size={17} color={COLORS.body} />
          ) : (
            <EyeOff size={17} color={COLORS.faint} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

export default React.memo(ProductCard);

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.7 },
  thumb: { width: 68, height: 68, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.chip },
  image: { width: '100%', height: '100%' },
  hiddenOverlay: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 2, backgroundColor: 'rgba(15,23,42,0.75)' },
  hiddenText: { textAlign: 'center', fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
  info: { flex: 1, gap: 5 },
  name: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  price: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginRight: 2 },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  chip: { fontSize: 11, fontWeight: '600', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  actions: { gap: 6 },
  actionBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.chip },
  stockBtn: { backgroundColor: COLORS.primarySoft },
});