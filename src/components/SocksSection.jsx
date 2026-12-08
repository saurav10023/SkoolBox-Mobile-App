// src/components/SocksSection.jsx  (port of Socks.jsx)
import React from 'react';
import { Footprints } from 'lucide-react-native';
import CategorySection from '@/components/CategorySection';
import useCategoryProducts from '@/hooks/UseCategoryProducts';

export default function SocksSection() {
  const { products, loading, error, refetch } = useCategoryProducts('socks', 'Failed to load socks');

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
}
