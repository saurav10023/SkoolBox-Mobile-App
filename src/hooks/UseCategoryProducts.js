// src/hooks/UseCategoryProducts.js
// Shared React Query + MMKV-cached fetch for Bag / Socks / Uniform (GET /api/v1/products?category=...)
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import API, { getErrorMessage } from '@/api/axios';
import storage from '@/utils/storage';

const EMPTY_LIST = [];

export default function useCategoryProducts(category, failMessage) {
  const cacheKey = `products:category:${category}`;
  const [manualError, setManualError] = useState('');
  const initialCacheRef = useRef(undefined);
  if (initialCacheRef.current === undefined) {
    initialCacheRef.current = storage.getCachedQuery(cacheKey) || null;
  }

  const query = useQuery({
    queryKey: ['products', 'category', category],
    queryFn: async () => {
      const res = await API.get('/api/v1/products', {
        params: { category, available: 'true' },
      });
      const list = res.data?.data || [];
      storage.setCachedQuery(cacheKey, list);
      return list;
    },
    initialData: initialCacheRef.current?.data,
    initialDataUpdatedAt: initialCacheRef.current?.updatedAt ?? 0,
  });

  const products = query.data ?? EMPTY_LIST;
  const hasProducts = products.length > 0;
  const isErrorRef = useRef(false);
  isErrorRef.current = query.isError;

  // Retry automatically on focus if a section has no data and failed earlier
  useFocusEffect(
    useCallback(() => {
      if (isErrorRef.current) {
        query.refetch();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [query.refetch]),
  );

  const refetch = useCallback(async () => {
    setManualError('');
    const result = await query.refetch();
    if (result.isError) {
      setManualError(getErrorMessage(result.error, failMessage));
      return false;
    }
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.refetch, failMessage]);

  const error =
    manualError ||
    (!hasProducts && query.isError ? getErrorMessage(query.error, failMessage) : '');

  const loading = query.isPending && !hasProducts;

  return { products, loading, error, refetch };
}
