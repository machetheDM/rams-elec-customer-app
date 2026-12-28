import { isAmount } from "./money";

/**
 * The customer app's side of contract version 1 (rams-elec-manager-app,
 * docs/integration/customer-app.md, sections 2 and 3). Every status code the contract lists has a
 * result kind here, and anything the contract does not describe counts as "unavailable": the app
 * then shows the phone number and says nothing about whether a payment went through (rule 5).
 */

export type RequestStatus = "open" | "paid" | "expired" | "cancelled";

export interface PayRequest {
  reference: string;
  status: RequestStatus;
  canPay: boolean;
  confirming: boolean;
  companyName: string;
  companyPhone: string;
  description: string | null;
  amount: string | null;
  currency: "ZAR";
  expiresAt: string;
  paidAt: string | null;
  receiptUrl: string | null;
  needsEmail: boolean;
  terms: { version: string; text: string };
}

export type ReadResult =
  | { kind: "ok"; request: PayRequest }
  | { kind: "notFound" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

export type CheckoutResult =
  | { kind: "started"; checkoutUrl: string; expiresAt: string }
  | { kind: "invalid"; errors: Record<string, string[]> }
  | { kind: "notFound" }
  | { kind: "conflict"; message: string }
  | { kind: "tooLarge" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "gatewayDown"; message: string }
  | { kind: "unavailable" };

export interface CheckoutBody {
  idempotencyKey: string;
  termsVersion: string;
  channel: "app";
  payerEmail?: string;
}

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const TIMEOUT_MS = 15_000;
const STATUSES: readonly string[] = ["open", "paid", "expired", "cancelled"];

const isString = (v: unknown): v is string => typeof v === "string";
const isStringOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";
const isIsoDate = (v: unknown): v is string => isString(v) && /^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * Checks the 200 body field by field. A body that does not match the contract is treated as no
 * answer at all, never partly trusted. In particular `status: "paid"` is believed only together with
 * a valid `paidAt`, and an open request's Pay button needs a valid amount.
 */
export function parsePayRequest(json: unknown): PayRequest | null {
  if (typeof json !== "object" || json === null) return null;
  const o = json as Record<string, unknown>;
  const terms = o.terms as Record<string, unknown> | null | undefined;
  if (
    !isString(o.reference) || !/^[A-Z0-9-]{1,40}$/.test(o.reference) ||
    !isString(o.status) || !STATUSES.includes(o.status) ||
    typeof o.canPay !== "boolean" || typeof o.confirming !== "boolean" ||
    !isString(o.companyName) || !isString(o.companyPhone) ||
    !isStringOrNull(o.description) ||
    !(o.amount === null || isAmount(o.amount)) ||
    o.currency !== "ZAR" ||
    !isIsoDate(o.expiresAt) ||
    !(o.paidAt === null || isIsoDate(o.paidAt)) ||
    !isStringOrNull(o.receiptUrl) ||
    typeof o.needsEmail !== "boolean" ||
    typeof terms !== "object" || terms === null || !isString(terms.version) || !isString(terms.text)
  ) {
    return null;
  }
  const status = o.status as RequestStatus;
  if (status === "paid" && o.paidAt === null) return null;
  if ((status === "open" || status === "paid") && o.amount === null) return null;
  const receiptUrl = isString(o.receiptUrl) && /^https:\/\//i.test(o.receiptUrl) ? o.receiptUrl : null;
  return {
    reference: o.reference,
    status,
    // The Pay button needs an open request, and the contract's own flag.
    canPay: status === "open" && o.canPay,
    confirming: o.confirming,
    companyName: o.companyName,
    companyPhone: o.companyPhone,
    description: o.description as string | null,
    amount: o.amount as string | null,
    currency: "ZAR",
    expiresAt: o.expiresAt as string,
    paidAt: o.paidAt as string | null,
    receiptUrl,
    needsEmail: o.needsEmail,
    terms: { version: terms.version as string, text: terms.text as string },
  };
}

/** Retry-After in seconds or as an HTTP date, kept between 1 and 60 seconds. */
export function retryAfterSeconds(header: string | null, now: number = Date.now()): number {
  if (header) {
    const secs = /^\d+$/.test(header.trim()) ? Number(header.trim()) : (Date.parse(header) - now) / 1000;
    if (Number.isFinite(secs)) return Math.min(60, Math.max(1, Math.ceil(secs)));
  }
  return 5;
}

async function call(fetchImpl: Fetch, url: string, init: RequestInit): Promise<Response | null> {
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

async function jsonOf(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return undefined;
  }
}

export async function readRequest(apiBase: string, token: string, fetchImpl: Fetch = fetch): Promise<ReadResult> {
  const res = await call(fetchImpl, `${apiBase}/api/pay/request`, {
    method: "GET",
    headers: { Accept: "application/json", "X-Payment-Token": token },
  });
  if (!res) return { kind: "unavailable" };
  if (res.status === 404) return { kind: "notFound" };
  if (res.status === 429) return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(res.headers.get("Retry-After")) };
  if (res.status !== 200) return { kind: "unavailable" };
  const request = parsePayRequest(await jsonOf(res));
  return request ? { kind: "ok", request } : { kind: "unavailable" };
}

function messageOf(json: unknown): string | null {
  const m = (json as { message?: unknown } | undefined)?.message;
  return isString(m) && m.length > 0 && m.length <= 500 ? m : null;
}

function errorsOf(json: unknown): Record<string, string[]> {
  const raw = (json as { errors?: unknown } | undefined)?.errors;
  const out: Record<string, string[]> = {};
  if (typeof raw === "object" && raw !== null) {
    for (const [field, list] of Object.entries(raw as Record<string, unknown>)) {
      if (Array.isArray(list)) out[field] = list.filter(isString).slice(0, 5);
    }
  }
  return out;
}

export async function startCheckout(
  apiBase: string,
  token: string,
  body: CheckoutBody,
  fetchImpl: Fetch = fetch,
): Promise<CheckoutResult> {
  const res = await call(fetchImpl, `${apiBase}/api/pay/checkout`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-Payment-Token": token },
    body: JSON.stringify(body),
  });
  if (!res) return { kind: "unavailable" };
  const json = await jsonOf(res);
  switch (res.status) {
    case 200:
    case 201: {
      const o = json as { checkoutUrl?: unknown; expiresAt?: unknown } | undefined;
      return isString(o?.checkoutUrl) && isIsoDate(o?.expiresAt)
        ? { kind: "started", checkoutUrl: o.checkoutUrl, expiresAt: o.expiresAt }
        : { kind: "unavailable" };
    }
    case 400:
      return { kind: "invalid", errors: errorsOf(json) };
    case 404:
      return { kind: "notFound" };
    case 409:
      return { kind: "conflict", message: messageOf(json) ?? "This payment can't be started now." };
    case 413:
      return { kind: "tooLarge" };
    case 429:
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(res.headers.get("Retry-After")) };
    case 502:
      return { kind: "gatewayDown", message: messageOf(json) ?? "The payment provider did not answer." };
    default:
      return { kind: "unavailable" };
  }
}
