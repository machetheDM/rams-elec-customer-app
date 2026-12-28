/**
 * Customer accounts: the app's side of contract version 1.1, section 10 (rams-elec-manager-app,
 * docs/integration/customer-app.md). Anything the contract does not describe counts as "unavailable":
 * the screen then shows the phone number. A session that does not work is always a 401 with no body.
 */

import { retryAfterSeconds, type Fetch } from "./payApi";

export const SESSION_HEADER = "X-Customer-Session";

export interface Me {
  name: string;
  phoneEnding: string;
}

export type CodeResult =
  | { kind: "asked"; resendAfterSeconds: number; expiresInSeconds: number }
  | { kind: "invalid"; message: string }
  | { kind: "off" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

export type SignInResult =
  | { kind: "signedIn"; token: string; expiresAt: string; me: Me }
  | { kind: "refused"; message: string }
  | { kind: "invalid"; errors: Record<string, string> }
  | { kind: "off" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

export type MeResult = { kind: "ok"; me: Me } | { kind: "signedOut" } | { kind: "off" } | { kind: "rateLimited"; retryAfterSeconds: number } | { kind: "unavailable" };

const TIMEOUT_MS = 15_000;
const isString = (v: unknown): v is string => typeof v === "string";

async function call(fetchImpl: Fetch, url: string, init: RequestInit): Promise<{ res: Response; json: unknown } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal, credentials: "omit", cache: "no-store" });
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      json = undefined;
    }
    return { res, json };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const post = (body: unknown, token?: string): RequestInit => ({
  method: "POST",
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(token ? { [SESSION_HEADER]: token } : {}),
  },
  body: body === undefined ? undefined : JSON.stringify(body),
});

function firstErrors(json: unknown): Record<string, string> {
  const raw = (json as { errors?: unknown } | undefined)?.errors;
  const out: Record<string, string> = {};
  if (typeof raw === "object" && raw !== null) {
    for (const [field, list] of Object.entries(raw as Record<string, unknown>)) {
      const first = Array.isArray(list) ? list.find(isString) : undefined;
      if (first && first.length <= 300) out[field] = first;
    }
  }
  return out;
}

export function parseMe(json: unknown): Me | null {
  const o = json as Record<string, unknown> | null | undefined;
  if (!o || !isString(o.name) || o.name.length === 0 || o.name.length > 200) return null;
  if (!isString(o.phoneEnding) || !/^\d{0,3}$/.test(o.phoneEnding)) return null;
  return { name: o.name, phoneEnding: o.phoneEnding };
}

export async function requestCode(apiBase: string, phone: string, fetchImpl: Fetch = fetch): Promise<CodeResult> {
  const r = await call(fetchImpl, `${apiBase}/api/customer/sign-in/code`, post({ phone: phone.trim() }));
  if (!r) return { kind: "unavailable" };
  switch (r.res.status) {
    case 202: {
      const o = r.json as { resendAfterSeconds?: unknown; expiresInSeconds?: unknown } | undefined;
      const resend = typeof o?.resendAfterSeconds === "number" ? Math.min(600, Math.max(0, o.resendAfterSeconds)) : 60;
      const expires = typeof o?.expiresInSeconds === "number" ? Math.min(3600, Math.max(60, o.expiresInSeconds)) : 600;
      return { kind: "asked", resendAfterSeconds: resend, expiresInSeconds: expires };
    }
    case 400:
      return { kind: "invalid", message: firstErrors(r.json).phone ?? "Check the phone number." };
    case 404:
      return { kind: "off" };
    case 429:
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(r.res.headers.get("Retry-After")) };
    default:
      return { kind: "unavailable" };
  }
}

export async function signIn(apiBase: string, phone: string, code: string, device: string, fetchImpl: Fetch = fetch): Promise<SignInResult> {
  const r = await call(fetchImpl, `${apiBase}/api/customer/sign-in`, post({ phone: phone.trim(), code: code.trim(), device }));
  if (!r) return { kind: "unavailable" };
  switch (r.res.status) {
    case 200: {
      const o = r.json as { sessionToken?: unknown; expiresAt?: unknown; customer?: unknown } | undefined;
      const me = parseMe(o?.customer);
      const token = o?.sessionToken;
      return isString(token) && /^[A-Za-z0-9_-]{40,100}$/.test(token) && isString(o?.expiresAt) && me
        ? { kind: "signedIn", token, expiresAt: o!.expiresAt as string, me }
        : { kind: "unavailable" };
    }
    case 400: {
      const errors = firstErrors(r.json);
      if (Object.keys(errors).length > 0) return { kind: "invalid", errors };
      const m = (r.json as { message?: unknown } | undefined)?.message;
      return { kind: "refused", message: isString(m) && m.length <= 300 ? m : "That code is not right, or it has run out. Ask for a new code." };
    }
    case 404:
      return { kind: "off" };
    case 429:
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(r.res.headers.get("Retry-After")) };
    default:
      return { kind: "unavailable" };
  }
}

export async function readMe(apiBase: string, token: string, fetchImpl: Fetch = fetch): Promise<MeResult> {
  const r = await call(fetchImpl, `${apiBase}/api/customer/me`, { method: "GET", headers: { Accept: "application/json", [SESSION_HEADER]: token } });
  if (!r) return { kind: "unavailable" };
  switch (r.res.status) {
    case 200: {
      const me = parseMe(r.json);
      return me ? { kind: "ok", me } : { kind: "unavailable" };
    }
    case 401:
      return { kind: "signedOut" };
    case 404:
      return { kind: "off" };
    case 429:
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(r.res.headers.get("Retry-After")) };
    default:
      return { kind: "unavailable" };
  }
}

/** Ends the session on the server. Whatever it answers, the app forgets its token anyway. */
export async function signOut(apiBase: string, token: string, fetchImpl: Fetch = fetch): Promise<void> {
  await call(fetchImpl, `${apiBase}/api/customer/sign-out`, post(undefined, token));
}
