// src/api/queryClient.js
import { QueryClient } from '@tanstack/react-query';

export const isTransientNetworkError = err => {
  if (!err?.response) return true; // network error / timeout (e.g. cold start)
  const status = err.response.status;
  return status >= 500 || status === 429;
};

const RETRY_DELAYS_MS = [2000, 4000, 6000];

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 24 * 60 * 60 * 1000,
      retry: (failureCount, err) => isTransientNetworkError(err) && failureCount < 3,
      retryDelay: attemptIndex => RETRY_DELAYS_MS[attemptIndex] ?? 6000,
      refetchOnReconnect: true,
    },
  },
});
