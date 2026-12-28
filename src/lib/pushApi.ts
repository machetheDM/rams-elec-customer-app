/**
 * Push notifications: the app's side of contract version 1.3, section 12 (rams-elec-manager-app,
 * docs/integration/customer-app.md). The server sends two fixed service messages to the phone a
 * signed-in customer turned notifications on for. Anything the contract does not describe counts as
 * "unavailable".
 */

import { SESSION_HEADER } from "./accountApi";
import { retryAfterSeconds, type Fetch } from "./payApi";

export type PushPlatform = "android" | "ios";

export type DeviceResult =
  | { kind: "ok" }
  | { kind: "signedOut" }
  | { kind: "off" }
  | { kind: "refused" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

const TIMEOUT_MS = 15_000;

/** The contract's rule for a token, checked before anything is sent. */
export const looksLikePushToken = (token: unknown): token is string =>
  typeof token === "string" && token.length >= 20 && token.length <= 4096 && !/[\s\u0000-\u001f]/.test(token);

async function send(fetchImpl: Fetch, url: string, init: RequestInit): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal, credentials: "omit", cache: "no-store" });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function outcome(res: Response | null): DeviceResult {
  if (!res) return { kind: "unavailable" };
  switch (res.status) {
    case 204:
      return { kind: "ok" };
    case 400:
      return { kind: "refused" };
    case 401:
      return { kind: "signedOut" };
    case 404:
      return { kind: "off" };
    case 429:
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(res.headers.get("Retry-After")) };
    default:
      return { kind: "unavailable" };
  }
}

/** Tells the server this phone wants the two notices. One phone per session: a new token replaces the old. */
export async function registerDevice(
  apiBase: string,
  session: string,
  platform: PushPlatform,
  pushToken: string,
  fetchImpl: Fetch = fetch,
): Promise<DeviceResult> {
  if (!looksLikePushToken(pushToken)) return { kind: "refused" };
  return outcome(
    await send(fetchImpl, `${apiBase}/api/customer/devices`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json", [SESSION_HEADER]: session },
      body: JSON.stringify({ platform, pushToken }),
    }),
  );
}

/** No more notices to this phone. Signing out does the same on the server. */
export async function forgetDevice(apiBase: string, session: string, fetchImpl: Fetch = fetch): Promise<DeviceResult> {
  return outcome(await send(fetchImpl, `${apiBase}/api/customer/devices`, { method: "DELETE", headers: { [SESSION_HEADER]: session } }));
}

/** Where a tapped notice may take the customer. Only the one screen the server names; anything else opens nothing. */
export const screenFor = (data: unknown): "/account" | null =>
  typeof data === "object" && data !== null && (data as { screen?: unknown }).screen === "account" ? "/account" : null;
