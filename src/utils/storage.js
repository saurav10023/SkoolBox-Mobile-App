// src/utils/storage.js
// localStorage-like API: getItem / setItem / removeItem (+ clearAuth).
// Secrets (tokens) -> Keychain/Keystore (encrypted). Everything else -> MMKV (fast).
// Tokens are also cached in memory so the request interceptor does not hit
// the Keychain on every single API call.

import * as Keychain from 'react-native-keychain';
import { createMMKV } from 'react-native-mmkv';

const mmkv = createMMKV({ id: 'skoolbox' });

const SECRET_KEYS = ['accessToken', 'refreshToken'];
const SAVED_LOGIN_SERVICE = 'skoolbox-saved-login';
const SAVED_LOGIN_HINT_KEY = 'savedLoginHint';
const SAVED_LOGIN_OPTIONS = {
  service: SAVED_LOGIN_SERVICE,
  accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED,
  cloudSync: true,
};

const isSecret = key => SECRET_KEYS.includes(key);

// In-memory cache for secrets. `undefined` = not loaded yet, `null` = known empty.
const secretCache = {};

// iOS Keychain survives app uninstall/reinstall. On the first launch of a
// fresh install we wipe any leftover tokens so an old session never "comes back".
let initPromise = null;
const init = () => {
  if (!initPromise) {
    initPromise = (async () => {
      if (!mmkv.getBoolean('hasLaunched')) {
        await Promise.all(
          SECRET_KEYS.map(k =>
            Keychain.resetGenericPassword({ service: k }).catch(() => false),
          ),
        );
        mmkv.set('hasLaunched', true);
      }
    })();
  }
  return initPromise;
};

const storage = {
  async getItem(key) {
    if (isSecret(key)) {
      await init();
      const cached = secretCache[key];
      if (cached !== undefined) return cached;
      try {
        const creds = await Keychain.getGenericPassword({ service: key });
        const value = creds ? creds.password : null;
        secretCache[key] = value;
        return value;
      } catch (err) {
        console.warn(`[storage] Keychain read failed for "${key}"`, err);
        return null;
      }
    }
    return mmkv.getString(key) ?? null;
  },

  async setItem(key, value) {
    if (isSecret(key)) {
      await init();
      await Keychain.setGenericPassword(key, value, {
        service: key,
        accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK,
      });
      secretCache[key] = value;
      return;
    }
    mmkv.set(key, value);
  },

  async removeItem(key) {
    if (isSecret(key)) {
      await init();
      secretCache[key] = null; // clear memory first so nothing reads a stale token
      try {
        await Keychain.resetGenericPassword({ service: key });
      } catch (err) {
        console.warn(`[storage] Keychain delete failed for "${key}"`, err);
      }
      return;
    }
    mmkv.remove(key);
  },

  // Wipe everything related to the session in one call.
  // Saved login credentials live under SAVED_LOGIN_SERVICE and intentionally survive logout.
  async clearAuth() {
    await Promise.all([
      storage.removeItem('accessToken'),
      storage.removeItem('refreshToken'),
      storage.removeItem('user'),
    ]);
  },

  async saveLoginCredentials(loginId, password) {
    const cleanId = String(loginId || '').trim();
    if (!cleanId || !password) return false;
    try {
      await Keychain.setGenericPassword(cleanId, password, SAVED_LOGIN_OPTIONS);
      mmkv.set(SAVED_LOGIN_HINT_KEY, cleanId);
      return true;
    } catch (err) {
      console.warn('[storage] Could not save login credentials', err);
      return false;
    }
  },

  async getSavedLoginHint() {
    const cached = mmkv.getString(SAVED_LOGIN_HINT_KEY);
    if (cached) return cached;
    try {
      const hasSaved = await Keychain.hasGenericPassword(SAVED_LOGIN_OPTIONS);
      if (!hasSaved) return null;
      const creds = await Keychain.getGenericPassword(SAVED_LOGIN_OPTIONS);
      if (creds && creds.username) {
        mmkv.set(SAVED_LOGIN_HINT_KEY, creds.username);
        return creds.username;
      }
    } catch (err) {
      console.warn('[storage] Could not check saved login credentials', err);
    }
    return null;
  },

  async getSavedLoginCredentials() {
    try {
      const creds = await Keychain.getGenericPassword(SAVED_LOGIN_OPTIONS);
      if (creds && creds.username && creds.password) {
        return { loginId: creds.username, password: creds.password };
      }
    } catch (err) {
      console.warn('[storage] Could not read saved login credentials', err);
    }
    return null;
  },

  async clearSavedLoginCredentials() {
    mmkv.remove(SAVED_LOGIN_HINT_KEY);
    try {
      await Keychain.resetGenericPassword(SAVED_LOGIN_OPTIONS);
    } catch (err) {
      console.warn('[storage] Could not clear saved login credentials', err);
    }
  },

  getCachedQuery(key) {
    try {
      const raw = mmkv.getString(`rq:${key}`);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && 'data' in parsed) {
        return parsed;
      }
    } catch (err) {
      console.warn(`[storage] Failed to parse cached query "${key}"`, err);
    }
    return undefined;
  },

  setCachedQuery(key, data) {
    try {
      mmkv.set(`rq:${key}`, JSON.stringify({ data, updatedAt: Date.now() }));
    } catch (err) {
      console.warn(`[storage] Failed to cache query "${key}"`, err);
    }
  },
};

export default storage;
