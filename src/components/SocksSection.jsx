// src/components/SocksSection.jsx  (port of Socks.jsx)
import React, { forwardRef, memo, useImperativeHandle } from 'react';
import { Footprints } from 'lucide-react-native';
import CategorySection from '@/components/CategorySection';
import useCategoryProducts from '@/hooks/UseCategoryProducts';

const SocksSection = forwardRef(function SocksSection(_, ref) {
  const { products, loading, error, refetch } = useCategoryProducts('socks', 'Failed to load socks');

  useImperativeHandle(ref, () => ({ refetch }), [refetch]);

  return (
    <CategorySection
      title="Socks"
      subtitle="School socks in all sizes and colors"
      category="socks"
      viewAllLabel="View All Socks"
      emptyText="No socks available right now"
      EmptyIcon={Footprints}
      products={products}
      hasAny={products.length > 0}
      loading={loading}
      error={error}
      onRetry={refetch}
    />
  );
});

export default memo(SocksSection);
