import type { PayRequest } from "../../src/lib/payApi";

/** Invented demo data only: no real customer, reference or amount (CLAUDE.md). */
export const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012-_9";

export function wire(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    reference: "PAY-2026-0001",
    status: "open",
    canPay: true,
    confirming: false,
    companyName: "Rams @Elec (Pty) Ltd",
    companyPhone: "+27000000001",
    description: "Call-out fee",
    amount: "650.00",
    currency: "ZAR",
    expiresAt: "2027-01-04T10:00:00Z",
    paidAt: null,
    receiptUrl: null,
    needsEmail: false,
    terms: { version: "test-1", text: "TEST TERMS. The client writes the real wording." },
    ...overrides,
  };
}

export function request(overrides: Partial<PayRequest> = {}): PayRequest {
  return { ...(wire() as unknown as PayRequest), ...overrides };
}

export function jsonResponse(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
