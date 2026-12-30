// src/components/CategorySection.jsx
// Shared layout for the Bag / Socks / Uniform home sections.
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { AlertCircle, ChevronRight, RefreshCw, ShoppingBag } from 'lucide-react-native';
import Reveal from '@/components/Reveal';
import ProductCard, { SkeletonCard } from '@/components/ProductCard';

const H_PADDING = 16;
const GAP = 12;

// Swipeable pages, each a grid of two rows (2 x 2 on a phone).
const GridPager = memo(function GridPager({ items, pageSize, pageWidth, pagerKey, renderItem }) {
  const [page, setPage] = useState(0);
  const pagerRef = useRef(null);

  const pages = useMemo(() => {
    const out = [];
    for (let i = 0; i < items.length; i += pageSize) out.push(items.slice(i, i + pageSize));
    return out;
  }, [items, pageSize]);

  useEffect(() => {
    setPage(0);
    pagerRef.current?.scrollTo({ x: 0, animated: false });
  }, [pagerKey, pageWidth]);

  const handleMomentumEnd = useCallback(
    e => {
      if (pageWidth <= 0) return;
      const next = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
      setPage(Math.max(0, Math.min(next, Math.max(0, pages.length - 1))));
    },
    [pageWidth, pages.length],
  );

  return (
    <View style={styles.pager}>
      <ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        directionalLockEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
      >
        {pages.map((group, n) => (
          <View key={n} style={[styles.grid, styles.page, { width: pageWidth }]}>
            {group.map(renderItem)}
          </View>
        ))}
      </ScrollView>

      {pages.length > 1 && (
        <View style={styles.dots}>
          {pages.map((_, n) => (
            <View key={n} style={[styles.dot, n === page && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
});

function CategorySection({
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
  paged = false,
  pagerKey,
}) {
  const navigation = useNavigation();
  const { width: screenW } = useWindowDimensions();

  const cols = screenW >= 1024 ? 4 : screenW >= 700 ? 3 : 2;
  const cardW = Math.floor((screenW - H_PADDING * 2 - GAP * (cols - 1)) / cols);
  const limit = cols === 3 ? 6 : 4; // home shows a preview; the rest is in Catalog

  const viewAll = useCallback(
    () => navigation.navigate('Catalog', { category }),
    [navigation, category],
  );

  const renderCard = useCallback(
    p => (
      <ProductCard
        key={p._id}
        product={p}
        width={cardW}
        showSetBadge={showSetBadge}
        FallbackIcon={EmptyIcon}
      />
    ),
    [cardW, showSetBadge, EmptyIcon],
  );

  return (
    <View style={styles.root}>
      <Reveal>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          {!loading && hasAny && (
            <Pressable
              onPress={viewAll}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={viewAllLabel}
              style={styles.seeAll}
            >
              <Text style={styles.seeAllText}>See all</Text>
              <ChevronRight size={16} color="#2563EB" />
            </Pressable>
          )}
        </View>
      </Reveal>

      {tabs}

      {!!error && (
        <View style={styles.errorBox} accessibilityRole="alert">
          <AlertCircle size={16} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
          {onRetry && !loading && (
            <Pressable
              onPress={onRetry}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Retry loading ${title}`}
              style={({ pressed }) => [styles.retryPill, pressed && styles.pressed]}
            >
              <RefreshCw size={12} color="#DC2626" strokeWidth={2.2} />
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          )}
        </View>
      )}

      {paged && !loading && products.length > 0 ? (
        <GridPager
          key={screenW}
          pagerKey={pagerKey}
          items={products}
          pageSize={cols * 2}
          pageWidth={screenW}
          renderItem={renderCard}
        />
      ) : (
        <View style={styles.grid}>
          {loading ? (
            Array.from({ length: limit }).map((_, i) => <SkeletonCard key={i} width={cardW} />)
          ) : products.length === 0 && !error ? (
            <View style={styles.empty}>
              <EmptyIcon size={28} color="#9CA3AF" />
              <Text style={styles.emptyText}>{emptyText}</Text>
            </View>
          ) : (
            products.slice(0, limit).map(renderCard)
          )}
        </View>
      )}
    </View>
  );
}

export default memo(CategorySection);

const styles = StyleSheet.create({
  root: { paddingHorizontal: H_PADDING, paddingVertical: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  heading: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  subtitle: { marginTop: 2, fontSize: 12, color: '#6B7280' },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: '#2563EB', fontSize: 13, fontWeight: '700' },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
  },
  errorText: { color: '#DC2626', fontSize: 13, flex: 1 },
  retryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  retryText: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  pager: { marginHorizontal: -H_PADDING },
  page: { paddingHorizontal: H_PADDING, alignContent: 'flex-start' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D1D5DB' },
  dotActive: { width: 18, backgroundColor: '#2563EB' },
  empty: { width: '100%', alignItems: 'center', paddingVertical: 32, gap: 8 },
  emptyText: { color: '#6B7280', fontSize: 13, textAlign: 'center' },
});
