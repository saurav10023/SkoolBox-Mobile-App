// src/components/UniformSection.jsx  (port of Uniform.jsx)
import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { ShoppingBag } from 'lucide-react-native';
import CategorySection from '@/components/CategorySection';
import useCategoryProducts from '@/hooks/UseCategoryProducts';
import { isSetProduct } from '@/utils/product';

const PAD = 4; // inner padding of the track

const UniformSection = forwardRef(function UniformSection(_, ref) {
  const { products, loading, error, refetch } = useCategoryProducts('uniform', 'Failed to load uniforms');
  const [activeTab, setActiveTab] = useState('all');

  useImperativeHandle(ref, () => ({ refetch }), [refetch]);

  const { sets, individual, filtered } = useMemo(() => {
    const setsList = products.filter(isSetProduct);
    const individualList = products.filter(p => !isSetProduct(p));
    const filteredList =
      activeTab === 'sets' ? setsList : activeTab === 'individual' ? individualList : products;
    return { sets: setsList, individual: individualList, filtered: filteredList };
  }, [products, activeTab]);

  const tabs = [
    { key: 'all', label: 'All', count: products.length },
    { key: 'sets', label: 'Sets', count: sets.length },
    { key: 'individual', label: 'Individual', count: individual.length },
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
        {tabs.map(({ key, label, count }) => {
          const active = key === activeTab;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveTab(key)}
              style={styles.tab}
            >
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {label} ({count})
              </Text>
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
      paged
      pagerKey={activeTab}
    />
  );
});

export default UniformSection;

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PAD,
    marginBottom: 12,
    borderRadius: 999,
    backgroundColor: '#EEF2F7',
  },
  indicator: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, elevation: 2 },
  tabLabel: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  tabLabelActive: { color: '#2563EB', fontWeight: '700' },
});