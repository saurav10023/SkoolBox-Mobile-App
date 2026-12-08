// src/components/CategorySection.jsx
// Shared layout for the Bag / Socks / Uniform home sections.
import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { AlertCircle, ChevronRight, ShoppingBag } from 'lucide-react-native';
import Reveal from '@/components/Reveal';
import ProductCard, { SkeletonCard } from '@/components/ProductCard';

const H_PADDING = 16;
const GAP = 12;

export default function CategorySection({
  title,
  subtitle,
  category,
  viewAllLabel,
  emptyText,
  EmptyIcon = ShoppingBag,
  products,
  hasAny,
  loading,
  error,
  onRetry,
  showSetBadge,
  tabs,
}) {
  const navigation = useNavigation();
  const { width: screenW } = useWindowDimensions();

  const cols = screenW >= 1024 ? 4 : screenW >= 700 ? 3 : 2;
  const cardW = (screenW - H_PADDING * 2 - GAP * (cols - 1)) / cols;

  const viewAll = () => navigation.navigate('Catalog', { category });

  return (
    <View style={styles.root}>
      <Reveal>
        <View style={styles.pill}>
          <View style={styles.dot} />
          <Text style={styles.pillText}>Collection</Text>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </Reveal>

      {tabs}

      {!!error && (
        <View style={styles.errorBox}>
          <AlertCircle size={16} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
          {onRetry && !loading && (
            <Pressable onPress={onRetry} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={styles.grid}>
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} width={cardW} />)
        ) : products.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyChip}>
              <EmptyIcon size={28} color="#60A5FA" />
            </View>
            <Text style={styles.emptyText}>{emptyText}</Text>
          </View>
        ) : (
          products.map((p, i) => (
            <ProductCard
              key={p._id}
              product={p}
              index={i}
              width={cardW}
              showSetBadge={showSetBadge}
              FallbackIcon={EmptyIcon}
            />
          ))
        )}
      </View>

      {!loading && hasAny && (
        <Pressable onPress={viewAll} style={styles.viewAll}>
          <Text style={styles.viewAllText}>{viewAllLabel}</Text>
          <ChevronRight size={16} color="#2563EB" />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: H_PADDING, paddingVertical: 32 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#2563EB' },
  pillText: { color: '#1D4ED8', fontSize: 12, fontWeight: '600' },
  title: { marginTop: 8, fontSize: 30, fontWeight: '900', color: '#111827', letterSpacing: -0.5 },
  subtitle: { marginTop: 4, marginBottom: 20, fontSize: 14, color: '#6B7280' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(254,242,242,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(254,202,202,0.8)',
  },
  errorText: { color: '#DC2626', fontSize: 14, flex: 1 },
  retryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  retryText: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  empty: { width: '100%', alignItems: 'center', paddingVertical: 56, gap: 12 },
  emptyChip: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.1)',
  },
  emptyText: { color: '#6B7280', fontSize: 14, fontWeight: '500', textAlign: 'center' },
  viewAll: {
    alignSelf: 'center',
    marginTop: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  viewAllText: { color: '#2563EB', fontSize: 14, fontWeight: '600' },
});
