// src/utils/storage.js
// localStorage-like API: getItem / setItem / removeItem (+ clearAuth).
// Secrets (tokens) -> Keychain/Keystore (encrypted). Everything else -> MMKV (fast).
// Tokens are also cached in memory so the request interceptor does not hit
// the Keychain on every single API call.

import * as Keychain from 'react-native-keychain';
import { createMMKV } from 'react-native-mmkv';

const mmkv = createMMKV({ id: 'skoolbox' });

const SECRET_KEYS = ['accessToken', 'refreshToken'];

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
  async clearAuth() {
    await Promise.all([
      storage.removeItem('accessToken'),
      storage.removeItem('refreshToken'),
      storage.removeItem('user'),
    ]);
  },
};

export default storage;
