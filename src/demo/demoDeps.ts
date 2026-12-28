import type { PayDeps } from "../components/PayScreen";
import { resolveConfig } from "../lib/config";
import type { PayRequest, ReadResult } from "../lib/payApi";

/**
 * Invented data for store screenshots and for trying the screens without a server. Development builds
 * only (see `demoEnabled`). Nothing here touches the network, a browser or a phone call: the fake
 * "gateway" never opens, and "paid" here is a canned answer, not a payment.
 */
export const DEMO_STATES = ["open", "email", "second-try", "paid", "gone", "down", "unconfirmed"] as const;
export type DemoState = (typeof DEMO_STATES)[number];

export const demoEnabled = (isDev: boolean): boolean => isDev;

const base: PayRequest = {
  reference: "PAY-2026-0042",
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
  terms: {
    version: "demo",
    text: "DEMO TEXT. The company's own wording goes here: what the call-out fee covers, and when it is refunded or credited to the job.",
  },
};

const paid: PayRequest = { ...base, status: "paid", canPay: false, paidAt: "2026-12-28T09:41:00Z" };

function firstAnswer(state: DemoState): ReadResult {
  switch (state) {
    case "email":
      return { kind: "ok", request: { ...base, needsEmail: true } };
    case "second-try":
      return { kind: "ok", request: { ...base, confirming: true } };
    case "paid":
      return { kind: "ok", request: paid };
    case "gone":
      return { kind: "ok", request: { ...base, status: "expired", canPay: false, amount: null, description: null } };
    case "down":
      return { kind: "unavailable" };
    default:
      return { kind: "ok", request: base };
  }
}

export function demoDeps(state: DemoState): PayDeps {
  let reads = 0;
  let clock = 0;
  return {
    config: resolveConfig(false, undefined),
    read: async () => {
      reads += 1;
      if (reads === 1) return firstAnswer(state);
      // After "Pay": the demo either confirms, or (unconfirmed) never does.
      return state === "unconfirmed" ? { kind: "ok", request: { ...base, confirming: true, canPay: false } } : { kind: "ok", request: paid };
    },
    checkout: async () => ({ kind: "started", checkoutUrl: "https://secure.peachpayments.com/demo-not-opened", expiresAt: "2027-01-04T10:30:00Z" }),
    openCheckout: async () => "closed",
    onForeground: () => () => undefined,
    openPhone: () => undefined,
    openReceipt: () => undefined,
    newKey: () => `demo-${reads}-0000000000000000`,
    sleep: async (ms) => {
      clock += ms; // the demo's two-minute wait passes at once
    },
    now: () => clock,
  };
}
