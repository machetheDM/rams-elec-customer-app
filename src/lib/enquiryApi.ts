/**
 * "Request a call-out": the app's side of the website's enquiry contract, version 1.1
 * (rams-elec-manager-app, docs/integration/website.md, section 1). The app posts the same body as
 * the website, with `source: "app"`. Every status code the contract lists has a result kind here;
 * anything else counts as "unavailable", and the screen then shows the phone number and never says
 * the request was sent (rule 5).
 */

import { retryAfterSeconds, type Fetch } from "./payApi";

/** The kinds of work, exactly as the contract spells them. */
export const SERVICE_TYPES = ["refrigeration", "cold_room", "electrical", "hvac", "emergency", "other"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const CONTACT_CHOICES = ["phone", "whatsapp", "email"] as const;
export type PreferredContact = (typeof CONTACT_CHOICES)[number];

/** What the person typed. Nothing here is saved on the phone (rule 6): it lives in the screen's memory. */
export interface EnquiryDraft {
  name: string;
  phone: string;
  email: string;
  area: string;
  serviceType: ServiceType | null;
  message: string;
  preferredContact: PreferredContact;
  consent: boolean;
}

export interface EnquiryBody {
  idempotencyKey: string;
  name: string;
  phone: string;
  email?: string;
  area: string;
  serviceType: ServiceType;
  message: string;
  preferredContact: PreferredContact;
  consent: true;
  consentVersion: string;
  source: "app";
}

export type EnquiryResult =
  | { kind: "sent"; reference: string | null; receivedAt: string }
  | { kind: "invalid"; errors: Record<string, string[]> }
  | { kind: "botCheck"; message: string }
  | { kind: "notFound" }
  | { kind: "tooLarge" }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "unavailable" };

export const EMPTY_DRAFT: EnquiryDraft = {
  name: "",
  phone: "",
  email: "",
  area: "",
  serviceType: null,
  message: "",
  preferredContact: "phone",
  consent: false,
};

const oneLine = (s: string) => s.trim().replace(/[ \t]+/g, " ");
const hasControl = (s: string) => /[\u0000-\u001f\u007f]/.test(s);
const digits = (s: string) => s.replace(/\D/g, "");

/**
 * The contract's rules, checked before sending so every field can be marked at once. The words are
 * the server's own, so the person sees the same message whichever side catches it. The server stays
 * the judge: whatever it answers with a 400 is shown beside the field too.
 */
export function validateDraft(d: EnquiryDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = oneLine(d.name);
  if (hasControl(d.name) || name.length < 2 || name.length > 100) errors.name = "Type your name, between 2 and 100 characters.";

  const phone = oneLine(d.phone);
  const n = digits(phone).length;
  if (hasControl(d.phone) || !/^\+?[0-9 ()-]+$/.test(phone) || n < 9 || n > 15 || phone.length > 30)
    errors.phone = "Type a phone number we can call, with 9 to 15 digits.";

  const email = oneLine(d.email);
  if (email.length > 0 && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)))
    errors.email = "That does not look like an email address. Check it, or leave it empty.";
  if (d.preferredContact === "email" && email.length === 0)
    errors.email = "Add your email address if you would like us to reply by email.";

  const area = oneLine(d.area);
  if (hasControl(d.area) || area.length < 2 || area.length > 100) errors.area = "Type your suburb or town.";

  if (d.serviceType === null) errors.serviceType = "Choose the kind of work you need.";

  const message = d.message.trim();
  if (message.length < 10 || message.length > 2000) errors.message = "Tell us what is wrong or what you need, in 10 to 2000 characters.";

  if (!d.consent) errors.consent = "Tick the box so we may use these details to answer your enquiry.";
  return errors;
}

/** The body the contract asks for. Call only when {@link validateDraft} found nothing. */
export function toBody(d: EnquiryDraft, idempotencyKey: string, consentVersion: string): EnquiryBody {
  const email = oneLine(d.email);
  return {
    idempotencyKey,
    name: oneLine(d.name),
    phone: oneLine(d.phone),
    ...(email.length > 0 ? { email } : {}),
    area: oneLine(d.area),
    serviceType: d.serviceType as ServiceType,
    message: d.message.trim(),
    preferredContact: d.preferredContact,
    consent: true,
    consentVersion,
    source: "app",
  };
}

const TIMEOUT_MS = 15_000;

function errorsOf(json: unknown): Record<string, string[]> {
  const raw = (json as { errors?: unknown } | undefined)?.errors;
  const out: Record<string, string[]> = {};
  if (typeof raw === "object" && raw !== null) {
    for (const [field, list] of Object.entries(raw as Record<string, unknown>)) {
      if (Array.isArray(list)) out[field] = list.filter((m): m is string => typeof m === "string" && m.length <= 300).slice(0, 3);
    }
  }
  return out;
}

export async function submitEnquiry(apiBase: string, body: EnquiryBody, fetchImpl: Fetch = fetch): Promise<EnquiryResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetchImpl(`${apiBase}/api/website/enquiries`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
      credentials: "omit",
      cache: "no-store",
    });
  } catch {
    return { kind: "unavailable" };
  } finally {
    clearTimeout(timer);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    json = undefined;
  }

  switch (res.status) {
    case 200:
    case 201: {
      // The contract's honeypot answer has a null reference; the app sends no honeypot, but a null is still not an error.
      const o = json as { reference?: unknown; receivedAt?: unknown } | undefined;
      const reference = o?.reference;
      const ok =
        (reference === null || (typeof reference === "string" && /^[A-Z]{2}-\d{4}-\d{1,6}$/.test(reference))) &&
        typeof o?.receivedAt === "string";
      return ok ? { kind: "sent", reference: reference as string | null, receivedAt: o!.receivedAt as string } : { kind: "unavailable" };
    }
    case 400:
      return { kind: "invalid", errors: errorsOf(json) };
    case 403: {
      const m = (json as { message?: unknown } | undefined)?.message;
      return { kind: "botCheck", message: typeof m === "string" && m.length > 0 && m.length <= 300 ? m : "We could not send your request from the app." };
    }
    case 404:
      return { kind: "notFound" };
    case 413:
      return { kind: "tooLarge" };
    case 429:
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(res.headers.get("Retry-After")) };
    default:
      return { kind: "unavailable" };
  }
}
