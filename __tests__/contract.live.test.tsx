/**
 * The app's own code against a REAL Manager API, in Development with its fake gateway: the proof that
 * the app and the contract agree, beyond the app's own reading of the contract.
 *
 * Skipped unless you point it at a local API and give it fresh links (see docs/testing.md):
 *
 *   CONTRACT_API_BASE=http://127.0.0.1:5601 CONTRACT_TOKENS=t1,t2,t3,t4 npm run test:contract
 *
 * Never point it at production: it presses the fake gateway's buttons, which exist only in
 * Development, and it refuses any address that is not on this machine.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PayScreen, type PayDeps } from "../src/components/PayScreen";
import { isAllowedCheckoutUrl } from "../src/lib/checkoutUrl";
import { resolveConfig } from "../src/lib/config";
import { readMe, requestCode, signIn, signOut } from "../src/lib/accountApi";
import { readDocuments } from "../src/lib/documentsApi";
import { forgetDevice, registerDevice } from "../src/lib/pushApi";
import { submitEnquiry, toBody } from "../src/lib/enquiryApi";
import { readRequest, startCheckout } from "../src/lib/payApi";
import { pollUntilSettled } from "../src/lib/poll";
import { request as httpRequest } from "node:http";

const BASE = process.env.CONTRACT_API_BASE ?? "";
const TOKENS = (process.env.CONTRACT_TOKENS ?? "").split(",").filter(Boolean);
const local = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE);
const run = local && TOKENS.length >= 4 ? describe : describe.skip;
/** "Request a call-out" needs no links, only a local API with enquiries switched on (it is, in Development). */
const runLocal = local ? describe : describe.skip;
/** Accounts need an invented customer already on file on the local API, with this number (docs/testing.md). */
const ACCOUNT_PHONE = process.env.CONTRACT_ACCOUNT_PHONE ?? "";
const runAccounts = local && ACCOUNT_PHONE ? describe : describe.skip;

const dev = resolveConfig(true, BASE);
const release = resolveConfig(false, undefined);
/**
 * The React Native test preset replaces fetch with a stub, so this file talks HTTP itself and hands
 * the app's functions a real Response: the app's own parsing still runs on the real server's bytes.
 */
function liveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  return new Promise((resolve, reject) => {
    const headers = { ...((init.headers ?? {}) as Record<string, string>) };
    const req = httpRequest(url, { method: init.method ?? "GET", headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        const h = new Headers();
        for (const [k, v] of Object.entries(res.headers)) if (typeof v === "string") h.set(k, v);
        const status = res.statusCode ?? 0;
        const body = [204, 304].includes(status) ? null : Buffer.concat(chunks).toString("utf8");
        resolve(new Response(body, { status, headers: h }));
      });
    });
    req.on("error", reject);
    if (typeof init.body === "string") req.write(init.body);
    req.end();
  });
}
const read = (t: string) => readRequest(BASE, t, liveFetch);
const checkout = (t: string, b: Parameters<typeof startCheckout>[2]) => startCheckout(BASE, t, b, liveFetch);

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const key = () => `live-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

/** What a customer does on the fake gateway's page: press one of its buttons. */
async function pressOnFakeGateway(checkoutUrl: string, how: "paid" | "failed" | "short") {
  const res = await liveFetch(checkoutUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `how=${how}`,
  });
  expect(res.status).toBe(303);
}

run("contract version 1 against the real Manager API (fake gateway)", () => {
  jest.setTimeout(60_000);
  const [tPaid, tDeclined, tShort, tScreen] = TOKENS;

  it("reads an open request the app can parse in full", async () => {
    const r = await read(tPaid);
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.request.status).toBe("open");
    expect(r.request.canPay).toBe(true);
    expect(r.request.amount).toBe("650.00");
    expect(r.request.currency).toBe("ZAR");
    expect(r.request.terms.version.length).toBeGreaterThan(0);
  });

  it("an unknown token is 404", async () => {
    expect((await read("ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ")).kind).toBe("notFound");
  });

  it("checkout: 201, the same key gives the same checkout, and only a development build may open it", async () => {
    const r = await read(tPaid);
    if (r.kind !== "ok") throw new Error(r.kind);
    const body = { idempotencyKey: key(), termsVersion: r.request.terms.version, channel: "app" as const };
    const first = await checkout(tPaid, body);
    const again = await checkout(tPaid, body);
    expect(first.kind).toBe("started");
    expect(again).toEqual(first);
    if (first.kind !== "started") return;
    expect(isAllowedCheckoutUrl(first.checkoutUrl, dev)).toBe(true);
    expect(isAllowedCheckoutUrl(first.checkoutUrl, release)).toBe(false);

    // Coming back proves nothing: right after the press, before the gateway pays, it is not paid.
    const before = await read(tPaid);
    expect(before.kind === "ok" && before.request.status).toBe("open");

    await pressOnFakeGateway(first.checkoutUrl, "paid");
    const outcome = await pollUntilSettled({ read: () => read(tPaid), sleep: realSleep, now: Date.now, intervalMs: 500, timeoutMs: 20_000 });
    expect(outcome?.kind).toBe("paid");
    if (outcome?.kind === "paid") {
      expect(outcome.request.paidAt).not.toBeNull();
      expect(outcome.request.canPay).toBe(false);
    }
  });

  it("a paid request refuses another checkout with 409", async () => {
    const r = await checkout(tPaid, { idempotencyKey: key(), termsVersion: "x", channel: "app" });
    expect(r.kind).toBe("conflict");
  });

  it("a field the contract does not list is refused with 400", async () => {
    const r = await read(tDeclined);
    if (r.kind !== "ok") throw new Error(r.kind);
    const res = await liveFetch(`${BASE}/api/pay/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Payment-Token": tDeclined },
      body: JSON.stringify({ idempotencyKey: key(), termsVersion: r.request.terms.version, channel: "app", amount: "1.00" }),
    });
    expect(res.status).toBe(400);
  });

  it("a declined card leaves the request open and payable", async () => {
    const r = await read(tDeclined);
    if (r.kind !== "ok") throw new Error(r.kind);
    const c = await checkout(tDeclined, { idempotencyKey: key(), termsVersion: r.request.terms.version, channel: "app" });
    if (c.kind !== "started") throw new Error(c.kind);
    await pressOnFakeGateway(c.checkoutUrl, "failed");
    const after = await read(tDeclined);
    expect(after.kind === "ok" && [after.request.status, after.request.canPay]).toEqual(["open", true]);
  });

  it("the wrong amount is never shown as paid, and Pay is withdrawn", async () => {
    const r = await read(tShort);
    if (r.kind !== "ok") throw new Error(r.kind);
    const c = await checkout(tShort, { idempotencyKey: key(), termsVersion: r.request.terms.version, channel: "app" });
    if (c.kind !== "started") throw new Error(c.kind);
    await pressOnFakeGateway(c.checkoutUrl, "short");
    const outcome = await pollUntilSettled({ read: () => read(tShort), sleep: realSleep, now: Date.now, intervalMs: 500, timeoutMs: 3_000 });
    expect(outcome?.kind).toBe("timedOut");
    const after = await read(tShort);
    expect(after.kind === "ok" && [after.request.status, after.request.canPay]).toEqual(["open", false]);
  });

  it("the payment screen, end to end: Pay, the gateway, back, and paid from the server", async () => {
    const deps: PayDeps = {
      config: dev,
      read,
      checkout,
      // The customer pays on the fake gateway's page, then closes the sheet.
      openCheckout: async (url) => {
        await pressOnFakeGateway(url, "paid");
        return "closed";
      },
      onForeground: () => () => undefined,
      openPhone: () => undefined,
      openReceipt: () => undefined,
      newKey: key,
      sleep: (ms) => realSleep(Math.min(ms, 300)),
      now: Date.now,
    };
    await render(<PayScreen token={tScreen} deps={deps} />);
    expect(await screen.findByTestId("amount", {}, { timeout: 10_000 })).toHaveTextContent("R650.00");
    await fireEvent.press(screen.getByTestId("pay"));
    expect(await screen.findByTestId("paid", {}, { timeout: 20_000 })).toHaveTextContent(/R650\.00/);
  });
});

if (!local || TOKENS.length < 4) {
  // Keeps the file from being an empty suite when skipped.
  it("is skipped without a local Manager API (see docs/testing.md)", () => {
    expect(local && TOKENS.length >= 4).toBe(false);
  });
}

runLocal("Request a call-out against the real Manager API (website.md 1.1)", () => {
  jest.setTimeout(30_000);
  // Invented details only.
  const draft = {
    name: "Test Customer",
    phone: "+27 00 000 0102",
    email: "",
    area: "Sample Street, Polokwane",
    serviceType: "cold_room" as const,
    message: "The cold room will not go below eight degrees.",
    preferredContact: "phone" as const,
    consent: true,
  };

  it("is stored once: a retry with the same key gets the same reference", async () => {
    const body = toBody(draft, key(), "app-2026-12-28");
    const first = await submitEnquiry(BASE, body, liveFetch);
    const again = await submitEnquiry(BASE, body, liveFetch);
    expect(first.kind).toBe("sent");
    expect(again).toEqual(first);
  });

  it("the server's 400 comes back by field, in words the app can show", async () => {
    const r = await submitEnquiry(BASE, { ...toBody(draft, key(), "app-2026-12-28"), phone: "12" }, liveFetch);
    expect(r.kind).toBe("invalid");
    if (r.kind === "invalid") expect(r.errors.phone?.[0]).toMatch(/phone number/);
  });
});

runAccounts("customer accounts against the real Manager API (customer-app.md 1.1, section 10)", () => {
  jest.setTimeout(30_000);

  /** Development only: the fake SMS sender's last code, as the Manager's own HTTP checks read it. */
  async function fakeSms(phone: string): Promise<string> {
    for (let i = 0; i < 40; i++) {
      const res = await liveFetch(`${BASE}/dev/customer-codes?phone=${encodeURIComponent(phone)}`);
      if (res.status === 200) return ((await res.json()) as { code: string }).code;
      await realSleep(100);
    }
    throw new Error("no code reached the fake sender");
  }

  it("a code by SMS signs in; the session reads who it is; signing out ends it", async () => {
    const asked = await requestCode(BASE, ACCOUNT_PHONE, liveFetch);
    expect(asked).toEqual({ kind: "asked", expiresInSeconds: 600, resendAfterSeconds: 60 });

    const wrong = await signIn(BASE, ACCOUNT_PHONE, "000000", "Android", liveFetch);
    const code = await fakeSms(ACCOUNT_PHONE);
    if (code !== "000000") expect(wrong.kind).toBe("refused");

    const r = await signIn(BASE, ACCOUNT_PHONE, code, "Android", liveFetch);
    expect(r.kind).toBe("signedIn");
    if (r.kind !== "signedIn") return;
    expect(await readMe(BASE, r.token, liveFetch)).toEqual({ kind: "ok", me: r.me });

    // Section 11. With CONTRACT_ACCOUNT_INVOICE, that invoice must be listed, with a link the app will open.
    const docs = await readDocuments(BASE, r.token, liveFetch);
    expect(docs.kind).toBe("ok");
    const expected = process.env.CONTRACT_ACCOUNT_INVOICE;
    if (docs.kind === "ok" && expected) {
      const found = docs.documents.invoices.find((i) => i.number === expected);
      expect(found?.viewUrl).toMatch(/\/invoice-view\?token=/);
      expect((await liveFetch(found!.viewUrl!)).status).toBe(200);
    }

    // Section 12. Push goes to the server's fake sender in Development: nothing reaches Google or Apple.
    const pushToken = `fcm-live-check-${Date.now()}-aaaaaaaa`;
    expect(await registerDevice(BASE, r.token, "android", pushToken, liveFetch)).toEqual({ kind: "ok" });
    expect(await registerDevice(BASE, r.token, "android", "short", liveFetch)).toEqual({ kind: "refused" });
    expect(await forgetDevice(BASE, r.token, liveFetch)).toEqual({ kind: "ok" });
    expect(await registerDevice(BASE, r.token, "ios", "a".repeat(64), liveFetch)).toEqual({ kind: "ok" });

    await signOut(BASE, r.token, liveFetch);
    expect((await readMe(BASE, r.token, liveFetch)).kind).toBe("signedOut");
    expect(await registerDevice(BASE, r.token, "android", pushToken, liveFetch)).toEqual({ kind: "signedOut" });
  });

  it("a number not on file gets the very same answer", async () => {
    expect(await requestCode(BASE, "+27 00 000 0999", liveFetch)).toEqual({ kind: "asked", expiresInSeconds: 600, resendAfterSeconds: 60 });
  });
});
