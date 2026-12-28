/**
 * The link's token: 24 random bytes from the server, URL-safe base64 without padding, so always 32
 * characters of A–Z, a–z, 0–9, "-" and "_". Anything else is not ours, and is never sent anywhere.
 * The token lives in memory only (MASVS-STORAGE): it is never written to storage or a log.
 */
export function isTokenShaped(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{32}$/.test(token);
}

/** expo-router gives a query value as a string or a string array. Take exactly one string. */
export function tokenFromParam(value: string | string[] | undefined): string | null {
  const one = Array.isArray(value) ? (value.length === 1 ? value[0] : undefined) : value;
  return isTokenShaped(one) ? one : null;
}
