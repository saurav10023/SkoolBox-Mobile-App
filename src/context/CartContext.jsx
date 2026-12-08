// src/context/CartContext.jsx
// React Native version of Frontend/src/context/CartContext.jsx

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from './AuthContext';

export const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  // depend on the id, not the object, so a background user refresh doesn't refetch the cart
  const userId = user?._id;

  const [cart, setCart] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Every fetch gets an id; only the latest one is allowed to update state.
  // Bumping it on logout/user change discards in-flight responses.
  const requestIdRef = useRef(0);

  // derived count for the cart badge
  const cartCount = useMemo(
    () => cart?.items?.reduce((acc, item) => acc + item.quantity, 0) ?? 0,
    [cart],
  );

  // silent = true -> don't flip `loading` (used after add/update/remove
  // so the cart screen doesn't flash a spinner on every tap)
  const fetchCart = useCallback(
    async (silent = false) => {
      if (!userId) return;

      const requestId = ++requestIdRef.current;
      if (!silent) setLoading(true);

      try {
        const res = await API.get('/api/v1/cart');
        if (requestId !== requestIdRef.current) return; // stale

        const data = res.data.data;
        if (Array.isArray(data)) {
          // empty cart returns []
          setCart({ items: [] });
          setTotal(0);
        } else {
          setCart(data.cart);
          setTotal(data.total);
        }
        setError('');
      } catch (err) {
        if (requestId !== requestIdRef.current) return; // stale
        setError(getErrorMessage(err, 'Failed to load cart'));
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    },
    [userId],
  );

  // fetch on login, clear on logout / user switch
  useEffect(() => {
    if (userId) {
      fetchCart();
    } else {
      requestIdRef.current++; // discard any in-flight response
      setCart(null);
      setTotal(0);
      setError('');
      setLoading(false);
    }
  }, [userId, fetchCart]);

  // shared helper for all cart mutations
  const mutate = useCallback(
    async (action, fallback) => {
      try {
        await action();
        await fetchCart(true); // refresh cart after the change
        return { success: true };
      } catch (err) {
        return { success: false, message: getErrorMessage(err, fallback) };
      }
    },
    [fetchCart],
  );

  const addToCart = useCallback(
    (productId, size, quantity) =>
      mutate(
        () => API.post('/api/v1/cart', { productId, size, quantity }),
        'Failed to add to cart',
      ),
    [mutate],
  );

  const updateItem = useCallback(
    (productId, size, quantity) =>
      mutate(
        () => API.patch('/api/v1/cart', { productId, size, quantity }),
        'Failed to update item',
      ),
    [mutate],
  );

  const removeItem = useCallback(
    (productId, size) =>
      mutate(
        () => API.delete('/api/v1/cart/item', { data: { productId, size } }),
        'Failed to remove item',
      ),
    [mutate],
  );

  const clearCart = useCallback(
    () => mutate(() => API.delete('/api/v1/cart'), 'Failed to clear cart'),
    [mutate],
  );

  const value = useMemo(
    () => ({
      cart,
      total,
      cartCount,
      loading,
      error,
      fetchCart,
      addToCart,
      updateItem,
      removeItem,
      clearCart,
    }),
    [cart, total, cartCount, loading, error, fetchCart, addToCart, updateItem, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
};
