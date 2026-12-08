// src/hooks/UseCategoryProducts.js
// Shared fetch for Bag / Socks / Uniform (GET /api/v1/products?category=...)
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import API, { getErrorMessage } from '@/api/axios';

export default function useCategoryProducts(category, failMessage) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const hasErrorRef = useRef(false);
  hasErrorRef.current = !!error;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchProducts = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');

    try {
      const res = await API.get('/api/v1/products', { params: { category } });
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      setProducts(res.data.data || []);
    } catch (err) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return;
      console.warn(`[products:${category}] fetch failed`, {
        message: err?.message,
        code: err?.code,
        status: err?.response?.status,
        url: err?.config ? `${err.config.baseURL || ''}${err.config.url || ''}` : undefined,
      });
      setError(getErrorMessage(err, failMessage));
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [category, failMessage]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // If the initial fetch failed (e.g. cold start / before login), retry when returning to Home
  useFocusEffect(
    useCallback(() => {
      if (hasErrorRef.current) {
        fetchProducts();
      }
    }, [fetchProducts]),
  );

  return { products, loading, error, refetch: fetchProducts };
}
