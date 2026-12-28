import { parsePayRequest, readRequest, retryAfterSeconds, startCheckout } from "../src/lib/payApi";
import { jsonResponse, TOKEN, wire } from "./helpers/fixtures";

const BASE = "https://api.example.test";

describe("GET /api/pay/request (contract section 2)", () => {
  it("sends the token in a header, never in the address", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(200, wire()));
    await readRequest(BASE, TOKEN, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(`${BASE}/api/pay/request`);
    expect(url).not.toContain(TOKEN);
    expect(init.headers["X-Payment-Token"]).toBe(TOKEN);
    expect(init.credentials).toBe("omit");
  });

  it("200 with a contract body is ok", async () => {
    const r = await readRequest(BASE, TOKEN, jest.fn().mockResolvedValue(jsonResponse(200, wire())));
    expect(r.kind).toBe("ok");
  });

  it("404 is notFound (unknown token, or payments off)", async () => {
    expect((await readRequest(BASE, TOKEN, jest.fn().mockResolvedValue(jsonResponse(404)))).kind).toBe("notFound");
  });

  it("429 carries Retry-After", async () => {
    const r = await readRequest(BASE, TOKEN, jest.fn().mockResolvedValue(jsonResponse(429, undefined, { "Retry-After": "7" })));
    expect(r).toEqual({ kind: "rateLimited", retryAfterSeconds: 7 });
  });

  it.each([500, 502, 503, 504, 401, 418])("%i is unavailable", async (status) => {
    expect((await readRequest(BASE, TOKEN, jest.fn().mockResolvedValue(jsonResponse(status, {})))).kind).toBe("unavailable");
  });

  it("no answer is unavailable", async () => {
    expect((await readRequest(BASE, TOKEN, jest.fn().mockRejectedValue(new TypeError("Network request failed")))).kind).toBe(
      "unavailable",
    );
  });

  it("a 200 that is not JSON is unavailable, not trusted", async () => {
    const res = new Response("<html>Cloudflare error</html>", { status: 200, headers: { "Content-Type": "text/html" } });
    expect((await readRequest(BASE, TOKEN, jest.fn().mockResolvedValue(res))).kind).toBe("unavailable");
  });
});

describe("parsePayRequest trusts nothing outside the contract", () => {
  it("accepts the contract's shape", () => {
    expect(parsePayRequest(wire())).not.toBeNull();
  });

  it.each([
    ["a number for the amount", { amount: 650 }],
    ["a malformed amount", { amount: "650" }],
    ["another currency", { currency: "USD" }],
    ["an unknown status", { status: "refunded" }],
    ["paid without paidAt", { status: "paid", paidAt: null }],
    ["open without an amount", { amount: null }],
    ["no terms", { terms: null }],
    ["a bad expiry", { expiresAt: "soon" }],
    ["a string for canPay", { canPay: "true" }],
  ])("refuses %s", (_name, overrides) => {
    expect(parsePayRequest(wire(overrides))).toBeNull();
  });

  it("never offers Pay on a request that is not open", () => {
    const r = parsePayRequest(wire({ status: "expired", canPay: true, amount: null, description: null }));
    expect(r?.canPay).toBe(false);
  });

  it("drops a receipt address that is not https", () => {
    const r = parsePayRequest(wire({ status: "paid", paidAt: "2027-01-01T10:00:00Z", receiptUrl: "http://x.example/r" }));
    expect(r?.receiptUrl).toBeNull();
  });
});

describe("POST /api/pay/checkout (contract section 3)", () => {
  const body = { idempotencyKey: "11111111-2222-4333-8444-555555555555", termsVersion: "test-1", channel: "app" as const };

  it("sends only the contract's fields, and never an amount", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(201, { checkoutUrl: "https://secure.peachpayments.com/c", expiresAt: "2027-01-01T10:30:00Z" }));
    await startCheckout(BASE, TOKEN, body, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(`${BASE}/api/pay/checkout`);
    expect(init.method).toBe("POST");
    expect(init.headers["X-Payment-Token"]).toBe(TOKEN);
    expect(Object.keys(JSON.parse(init.body)).sort()).toEqual(["channel", "idempotencyKey", "termsVersion"]);
  });

  it.each([201, 200])("%i is started", async (status) => {
    const r = await startCheckout(BASE, TOKEN, body, jest.fn().mockResolvedValue(jsonResponse(status, { checkoutUrl: "https://secure.peachpayments.com/c", expiresAt: "2027-01-01T10:30:00Z" })));
    expect(r.kind).toBe("started");
  });

  it("a 201 without a checkout address is unavailable", async () => {
    expect((await startCheckout(BASE, TOKEN, body, jest.fn().mockResolvedValue(jsonResponse(201, {})))).kind).toBe("unavailable");
  });

  it("400 returns the field errors", async () => {
    const r = await startCheckout(BASE, TOKEN, body, jest.fn().mockResolvedValue(jsonResponse(400, { errors: { payerEmail: ["Type a valid email address."] } })));
    expect(r).toEqual({ kind: "invalid", errors: { payerEmail: ["Type a valid email address."] } });
  });

  it("404, 409, 413, 429 and 502 each have their own result", async () => {
    const run = (res: Response) => startCheckout(BASE, TOKEN, body, jest.fn().mockResolvedValue(res));
    expect((await run(jsonResponse(404))).kind).toBe("notFound");
    expect(await run(jsonResponse(409, { message: "Already paid.", status: "paid" }))).toEqual({ kind: "conflict", message: "Already paid." });
    expect((await run(jsonResponse(413))).kind).toBe("tooLarge");
    expect(await run(jsonResponse(429, undefined, { "Retry-After": "2" }))).toEqual({ kind: "rateLimited", retryAfterSeconds: 2 });
    expect(await run(jsonResponse(502, { message: "The gateway did not answer." }))).toEqual({ kind: "gatewayDown", message: "The gateway did not answer." });
    expect((await run(jsonResponse(500))).kind).toBe("unavailable");
  });
});

describe("Retry-After", () => {
  it("reads seconds and dates, and keeps it between 1 and 60", () => {
    expect(retryAfterSeconds("3")).toBe(3);
    expect(retryAfterSeconds("0")).toBe(1);
    expect(retryAfterSeconds("3600")).toBe(60);
    expect(retryAfterSeconds(new Date(10_000).toUTCString(), 0)).toBe(10);
    expect(retryAfterSeconds(null)).toBe(5);
    expect(retryAfterSeconds("soon")).toBe(5);
  });
});
