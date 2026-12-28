import { SESSION_HEADER } from "./accountApi";
import { isAmount } from "./money";
import { retryAfterSeconds, type Fetch } from "./payApi";

/**
 * The customer's own documents: contract version 1.2, section 11 (rams-elec-manager-app,
 * docs/integration/customer-app.md). Each item is believed only in the contract's shape, and each
 * link only when it is one of the server's own document pages (see isDocumentLink).
 */

export type InvoiceStatus = "paid" | "part_paid" | "due" | "overdue";

export interface CustomerInvoice {
  number: string;
  date: string;
  total: string;
  received: string;
  status: InvoiceStatus;
  hasReceipt: boolean;
  viewUrl: string | null;
}

export interface WarrantyLetter {
  number: string;
  invoiceNumber: string;
  startDate: string;
  endDate: string;
  status: "in_force" | "expired";
  viewUrl: string | null;
  pdfUrl: string | null;
}

export interface CustomerDocuments {
  invoices: CustomerInvoice[];
  warrantyLetters: WarrantyLetter[];
}

export type DocumentsResult =
  | { kind: "ok"; documents: CustomerDocuments }
  | { kind: "signedOut" }
  | { kind: "off" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

const isString = (v: unknown): v is string => typeof v === "string";
const isDay = (v: unknown): v is string => isString(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isNumber = (v: unknown): v is string => isString(v) && /^[A-Z0-9-]{1,40}$/.test(v);
const STATUSES: readonly string[] = ["paid", "part_paid", "due", "overdue"];

/**
 * A link the app will open: https (or, in development, the local API's own address), on the API's
 * own host, to one of the three document pages, with a token and nothing else. A server answer cannot
 * send a customer anywhere else.
 */
export function isDocumentLink(raw: unknown, apiBase: string): raw is string {
  if (!isString(raw) || raw.length > 600 || /[\s\\@]/.test(raw)) return false;
  const pages = ["/invoice-view", "/warranty-view", "/warranty-view/pdf"];
  return pages.some((p) => new RegExp(`^${escape(apiBase)}${escape(p)}\\?token=[A-Za-z0-9_%-]{16,200}$`).test(raw));
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
}

function link(v: unknown, apiBase: string): string | null {
  return isDocumentLink(v, apiBase) ? v : null;
}

export function parseDocuments(json: unknown, apiBase: string): CustomerDocuments | null {
  const o = json as { invoices?: unknown; warrantyLetters?: unknown } | null | undefined;
  if (!o || !Array.isArray(o.invoices) || !Array.isArray(o.warrantyLetters)) return null;
  const invoices: CustomerInvoice[] = [];
  for (const raw of o.invoices.slice(0, 100)) {
    const i = raw as Record<string, unknown>;
    if (!i || !isNumber(i.number) || !isDay(i.date) || !isAmount(i.total) || !isAmount(i.received)) return null;
    if (!isString(i.status) || !STATUSES.includes(i.status) || typeof i.hasReceipt !== "boolean") return null;
    invoices.push({
      number: i.number,
      date: i.date,
      total: i.total,
      received: i.received,
      status: i.status as InvoiceStatus,
      hasReceipt: i.hasReceipt,
      viewUrl: link(i.viewUrl, apiBase),
    });
  }
  const warrantyLetters: WarrantyLetter[] = [];
  for (const raw of o.warrantyLetters.slice(0, 100)) {
    const w = raw as Record<string, unknown>;
    if (!w || !isNumber(w.number) || !(w.invoiceNumber === "" || isNumber(w.invoiceNumber))) return null;
    if (!isDay(w.startDate) || !isDay(w.endDate) || (w.status !== "in_force" && w.status !== "expired")) return null;
    warrantyLetters.push({
      number: w.number,
      invoiceNumber: w.invoiceNumber as string,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status,
      viewUrl: link(w.viewUrl, apiBase),
      pdfUrl: link(w.pdfUrl, apiBase),
    });
  }
  return { invoices, warrantyLetters };
}

export async function readDocuments(apiBase: string, token: string, fetchImpl: Fetch = fetch): Promise<DocumentsResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  let res: Response;
  try {
    res = await fetchImpl(`${apiBase}/api/customer/documents`, {
      method: "GET",
      headers: { Accept: "application/json", [SESSION_HEADER]: token },
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    return { kind: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
  switch (res.status) {
    case 200: {
      let json: unknown;
      try {
        json = await res.json();
      } catch {
        return { kind: "unavailable" };
      }
      const documents = parseDocuments(json, apiBase);
      return documents ? { kind: "ok", documents } : { kind: "unavailable" };
    }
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" becomes "1 Dec 2026", the same everywhere, whatever the phone's language. */
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1] ?? "?"} ${y}`;
}

/** What the invoice's line says about where it stands. */
export function invoiceLine(i: CustomerInvoice): string {
  switch (i.status) {
    case "paid":
      return `Paid: R${i.total}`;
    case "part_paid":
      return `Part paid: R${i.received} of R${i.total}`;
    case "overdue":
      return `Overdue: R${i.total}`;
    default:
      return `To pay: R${i.total}`;
  }
}

export function letterLine(w: WarrantyLetter): string {
  return w.status === "in_force" ? `In force until ${formatDay(w.endDate)}` : `Ended ${formatDay(w.endDate)}`;
}
