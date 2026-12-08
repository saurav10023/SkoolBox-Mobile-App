// src/hooks/UseCategoryProducts.js
// Shared fetch for Bag / Socks / Uniform (GET /api/v1/products?category=...)
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import API, { getErrorMessage } from '@/api/axios';

const RETRY_DELAYS_MS = [2000, 4000, 6000];

const isTransientError = err => {
  if (!err?.response) return true; // network error / timeout (e.g. cold start)
  const status = err.response.status;
  return status >= 500 || status === 429;
};

export default function useCategoryProducts(category, failMessage) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const retryTimerRef = useRef(null);
  const productsLenRef = useRef(0);
  productsLenRef.current = products.length;
  const hasErrorRef = useRef(false);
  hasErrorRef.current = !!error;

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearRetryTimer();
    };
  }, [clearRetryTimer]);

  const fetchProducts = useCallback(
    async ({ autoRetry = true, silent = false, attempt = 0 } = {}) => {
      clearRetryTimer();
      const requestId = ++requestIdRef.current;

      if (!silent && productsLenRef.current === 0) {
        setLoading(true);
      }
      setError('');

      try {
        const res = await API.get('/api/v1/products', {
          params: { category, available: 'true' },
        });
        if (!mountedRef.current || requestId !== requestIdRef.current) return true;
        setProducts(res.data.data || []);
        setLoading(false);
        return true;
      } catch (err) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return false;

        if (autoRetry && isTransientError(err) && attempt < RETRY_DELAYS_MS.length) {
          const delay = RETRY_DELAYS_MS[attempt];
          retryTimerRef.current = setTimeout(() => {
            if (mountedRef.current && requestId === requestIdRef.current) {
              fetchProducts({ autoRetry: true, silent: true, attempt: attempt + 1 });
            }
          }, delay);
          return false;
        }

        console.warn(`[products:${category}] fetch failed`, {
          message: err?.message,
          code: err?.code,
          status: err?.response?.status,
          url: err?.config ? `${err.config.baseURL || ''}${err.config.url || ''}` : undefined,
        });
        setError(getErrorMessage(err, failMessage));
        setLoading(false);
        return false;
      }
    },
    [category, failMessage, clearRetryTimer],
  );

  useEffect(() => {
    fetchProducts({ autoRetry: true });
  }, [fetchProducts]);

  // If a section is still in an error state when returning to Home, retry automatically
  useFocusEffect(
    useCallback(() => {
      if (hasErrorRef.current) {
        fetchProducts({ autoRetry: true });
      }
    }, [fetchProducts]),
  );

  const refetch = useCallback(
    () => fetchProducts({ autoRetry: false, silent: productsLenRef.current > 0 }),
    [fetchProducts],
  );

  return { products, loading, error, refetch };
}
