// src/api/axios.js
// React Native version of Frontend/src/api/axios.js
//
// - Access token is attached to every request.
// - On 401 the refresh token (stored in Keychain, sent in the body) is used to
//   get a new access token. Only ONE refresh runs at a time; parallel requests
//   wait for it and then retry.
// - The session is ended ONLY when the server really rejects the refresh token.
//   Network errors / timeouts / 5xx never log the user out.

import axios, { isAxiosError } from 'axios';
import Config from 'react-native-config';
import storage from '@/utils/storage';

const API_URL = Config.API_URL;
if (!API_URL) {
  throw new Error(
    'API_URL is missing. Add API_URL to your .env file and rebuild the app. ' +
      '(Android emulator: http://10.0.2.2:PORT, real device: http://<your-LAN-IP>:PORT)',
  );
}

const REQUEST_TIMEOUT = 15000;
const REFRESH_PATH = '/api/v1/users/refresh-token';

// Requests that must never trigger a refresh attempt (prevents loops).
const NO_REFRESH_PATHS = [
  '/users/login',
  '/users/register',
  '/users/refresh-token',
  '/users/logout',
];

// ---- Session expired callback (replaces window.location.href = "/login") ----
let onSessionExpired = null;
export const setSessionExpiredHandler = fn => {
  onSessionExpired = fn;
};

// ---- Axios instance ----
const API = axios.create({
  baseURL: API_URL,
  timeout: REQUEST_TIMEOUT,
  headers: { Accept: 'application/json' },
});

// ---- Request interceptor: attach access token ----
API.interceptors.request.use(
  async config => {
    const token = await storage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  error => Promise.reject(error),
);

// ---- Refresh logic ----
class NoRefreshTokenError extends Error {
  constructor() {
    super('No refresh token available');
    this.name = 'NoRefreshTokenError';
  }
}

// True only when we are SURE the session is dead (server said no, or no token).
const isAuthFailure = err => {
  if (err instanceof NoRefreshTokenError) return true;
  if (isAxiosError(err)) {
    const status = err.response?.status;
    if (status === 400 || status === 401 || status === 403) return true;
    // Backend refreshAccessToken does not wrap jwt.verify in try/catch, so expired/invalid
    // refresh tokens currently come back as 500 with a JWT error message.
    const msg = String(err.response?.data?.message || '').toLowerCase();
    if (status === 500 && (msg.includes('jwt') || msg.includes('token'))) {
      return true;
    }
  }
  return false;
};

// Upgrade Cloudinary http:// URLs to https:// so iOS ATS and Android release builds load images.
const CLOUDINARY_HTTP = 'http://res.cloudinary.com/';
const upgradeCloudinaryUrls = (value, seen = new WeakSet()) => {
  if (typeof value === 'string') {
    return value.startsWith(CLOUDINARY_HTTP)
      ? `https://${value.slice('http://'.length)}`
      : value;
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = upgradeCloudinaryUrls(value[i], seen);
    }
    return value;
  }
  for (const key of Object.keys(value)) {
    value[key] = upgradeCloudinaryUrls(value[key], seen);
  }
  return value;
};

const shouldSkipRefresh = url =>
  !!url && NO_REFRESH_PATHS.some(p => url.includes(p));

// Single-flight: every request that hits 401 shares this one promise.
let refreshPromise = null;

const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await storage.getItem('refreshToken');
      if (!refreshToken) throw new NoRefreshTokenError();

      // raw axios (not API) so interceptors can't loop
      const res = await axios.post(
        `${API_URL}${REFRESH_PATH}`,
        { refreshToken },
        { timeout: REQUEST_TIMEOUT },
      );

      const data = res.data?.data ?? {};
      const newAccessToken = data.accessToken;
      const newRefreshToken = data.refreshToken;

      if (!newAccessToken) {
        // server answered 2xx but gave no token: treat as a dead session
        throw new NoRefreshTokenError();
      }

      await storage.setItem('accessToken', newAccessToken);
      // support refresh-token rotation
      if (newRefreshToken) {
        await storage.setItem('refreshToken', newRefreshToken);
      }
      return newAccessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

// ---- Response interceptor: on 401 refresh once and retry ----
API.interceptors.response.use(
  response => {
    if (response?.data) upgradeCloudinaryUrls(response.data);
    return response;
  },
  async error => {
    const originalRequest = error.config;

    const shouldTryRefresh =
      error.response?.status === 401 &&
      !!originalRequest &&
      !originalRequest._retry &&
      !shouldSkipRefresh(originalRequest.url);

    if (!shouldTryRefresh || !originalRequest) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const newToken = await refreshAccessToken();
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return API(originalRequest);
    } catch (refreshError) {
      if (isAuthFailure(refreshError)) {
        // session is really dead
        await storage.clearAuth();
        if (!originalRequest._skipAuthRedirect) {
          onSessionExpired?.();
        }
        return Promise.reject(error); // the original 401
      }
      // network/server problem: keep the session, let the caller handle it
      return Promise.reject(refreshError);
    }
  },
);

// ---- Helper: readable message from any error ----
export const getErrorMessage = (err, fallback = 'Something went wrong') => {
  if (isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (typeof msg === 'string' && msg) return msg;
    if (err.code === 'ECONNABORTED') return 'Request timed out. Please try again.';
    if (!err.response) return 'Network error. Check your connection.';
  }
  return fallback;
};

export default API;
