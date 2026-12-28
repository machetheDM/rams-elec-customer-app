/**
 * Where the sign-in session lives on the phone: the one thing the app keeps (CLAUDE.md, rule 6).
 * The token goes in the phone's secure storage (iPhone Keychain, Android Keystore) through
 * expo-secure-store, readable only while the phone is unlocked and never copied to a backup or another
 * phone. Nothing else is saved: the customer's name and documents are read from the server each time.
 */

export interface SessionStore {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
  clear(): Promise<void>;
}

export const SESSION_KEY = "customer-session";

/** Only the shape the server issues; anything else in storage is thrown away. */
export function looksLikeToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{40,100}$/.test(value);
}
