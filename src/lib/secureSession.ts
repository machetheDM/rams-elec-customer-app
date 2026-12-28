import * as SecureStore from "expo-secure-store";
import { looksLikeToken, SESSION_KEY, type SessionStore } from "./session";

/**
 * The real store. WHEN_UNLOCKED_THIS_DEVICE_ONLY: readable only while the phone is unlocked, and on
 * iPhone kept out of backups and off other devices. A failure to read counts as "signed out": the
 * customer signs in again, which costs one SMS, and nothing worse.
 */
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const secureSession: SessionStore = {
  async get() {
    try {
      const value = await SecureStore.getItemAsync(SESSION_KEY, options);
      return looksLikeToken(value) ? value : null;
    } catch {
      return null;
    }
  },
  async set(token) {
    await SecureStore.setItemAsync(SESSION_KEY, token, options);
  },
  async clear() {
    try {
      await SecureStore.deleteItemAsync(SESSION_KEY, options);
    } catch {
      // Nothing to forget.
    }
  },
};
