// src/components/UniformSection.jsx  (port of Uniform.jsx)
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Layers, Shirt, ShoppingBag } from 'lucide-react-native';
import CategorySection from '@/components/CategorySection';
import useCategoryProducts from '@/hooks/UseCategoryProducts';
import { isSetProduct } from '@/utils/product';

const PAD = 6; // inner padding of the track

export default function UniformSection() {
  const { products, loading, error, refetch } = useCategoryProducts('uniform', 'Failed to load uniforms');
  const [activeTab, setActiveTab] = useState('all');

  const { sets, individual, filtered } = useMemo(() => {
    const setsList = products.filter(isSetProduct);
    const individualList = products.filter(p => !isSetProduct(p));
    const filteredList =
      activeTab === 'sets' ? setsList : activeTab === 'individual' ? individualList : products;
    return { sets: setsList, individual: individualList, filtered: filteredList };
  }, [products, activeTab]);

  const tabs = [
    { key: 'all', label: 'All', Icon: ShoppingBag, count: products.length },
    { key: 'sets', label: 'Sets', Icon: Layers, count: sets.length },
    { key: 'individual', label: 'Individual', Icon: Shirt, count: individual.length },
  ];
  const activeIndex = Math.max(0, tabs.findIndex(t => t.key === activeTab));

  // sliding indicator
  const [trackW, setTrackW] = useState(0);
  const tabW = trackW > 0 ? (trackW - PAD * 2) / 3 : 0;
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(slide, {
      toValue: activeIndex * tabW,
      useNativeDriver: true,
      friction: 8,
      tension: 80,
    }).start();
  }, [activeIndex, tabW, slide]);

  const emptyText =
    activeTab === 'sets'
      ? 'No uniform sets available right now'
      : activeTab === 'individual'
        ? 'No individual uniforms available right now'
        : 'No uniforms available right now';

  const tabBar =
    !loading && products.length > 0 ? (
      <View style={styles.track} onLayout={e => setTrackW(e.nativeEvent.layout.width)}>
        {tabW > 0 && (
          <Animated.View
            style={[styles.indicator, { width: tabW, transform: [{ translateX: slide }] }]}
          />
        )}
        {tabs.map(({ key, label, Icon, count }) => {
          const active = key === activeTab;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveTab(key)}
              style={styles.tab}
            >
              <Icon size={14} color={active ? '#fff' : '#4B5563'} />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
              <View style={[styles.count, active && styles.countActive]}>
                <Text style={[styles.countText, active && styles.countTextActive]}>{count}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    ) : null;

  return (
    <CategorySection
      title="School Uniforms"
      subtitle="Official uniforms for all classes and seasons"
      category="uniform"
      viewAllLabel="View All Uniforms"
      emptyText={emptyText}
      EmptyIcon={ShoppingBag}
      products={filtered}
      hasAny={products.length > 0}
      loading={loading}
      error={error}
      onRetry={refetch}
      showSetBadge
      tabs={tabBar}
    />
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PAD,
    marginBottom: 24,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  indicator: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 12,
    backgroundColor: '#2563EB',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
  },
  tabLabel: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  tabLabelActive: { color: '#fff' },
  count: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.7)' },
  countActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  countText: { fontSize: 11, color: '#6B7280' },
  countTextActive: { color: '#fff' },
});
