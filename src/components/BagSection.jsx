// src/components/BagSection.jsx  (port of Bag.jsx)
import React, { forwardRef, memo, useImperativeHandle } from 'react';
import { ShoppingBag } from 'lucide-react-native';
import CategorySection from '@/components/CategorySection';
import useCategoryProducts from '@/hooks/UseCategoryProducts';

const BagSection = forwardRef(function BagSection(_, ref) {
  const { products, loading, error, refetch } = useCategoryProducts('bag', 'Failed to load bags');

  useImperativeHandle(ref, () => ({ refetch }), [refetch]);

  return (
    <CategorySection
      title="School Bags"
      subtitle="Durable and spacious bags for every student"
      category="bag"
      viewAllLabel="View All Bags"
      emptyText="No bags available right now"
      EmptyIcon={ShoppingBag}
      products={products}
      hasAny={products.length > 0}
      loading={loading}
      error={error}
      onRetry={refetch}
    />
  );
});

export default memo(BagSection);
