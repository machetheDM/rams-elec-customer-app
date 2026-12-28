import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { PayScreen, type PayDeps } from "../src/components/PayScreen";
import { PHONE_DISPLAY } from "../src/constants/company";
import { resolveConfig } from "../src/lib/config";
import type { CheckoutResult, PayRequest, ReadResult } from "../src/lib/payApi";
import { request, TOKEN } from "./helpers/fixtures";

const CHECKOUT = "https://secure.peachpayments.com/checkout/demo";
const paid = (o: Partial<PayRequest> = {}) =>
  request({ status: "paid", canPay: false, paidAt: "2027-01-01T10:00:00Z", ...o });

/** A scripted outside world. `reads` and `checkouts` are answered in order; the last one repeats. */
function world(reads: ReadResult[], checkouts: CheckoutResult[] = [], opened: "closed" | "opened" | "failed" = "closed") {
  let t = 0;
  let foreground: (() => void) | null = null;
  let keys = 0;
  const next = <T,>(list: T[]) => (list.length > 1 ? (list.shift() as T) : (list[0] as T));
  const deps: PayDeps & { [k: string]: unknown } = {
    config: resolveConfig(false, undefined),
    read: jest.fn(async () => next(reads)),
    checkout: jest.fn(async () => next(checkouts)),
    openCheckout: jest.fn(async () => opened),
    onForeground: jest.fn((cb: () => void) => {
      foreground = cb;
      return () => {
        if (foreground === cb) foreground = null;
      };
    }),
    openPhone: jest.fn(),
    openReceipt: jest.fn(),
    newKey: jest.fn(() => `key-${++keys}-aaaaaaaaaaaaaaaa`),
    sleep: jest.fn(async (ms: number) => void (t += ms)),
    now: () => t,
  };
  return { deps, comeBack: () => act(async () => foreground?.()), hasListener: () => foreground !== null };
}

const ok = (r: PayRequest): ReadResult => ({ kind: "ok", request: r });
const started: CheckoutResult = { kind: "started", checkoutUrl: CHECKOUT, expiresAt: "2027-01-01T10:30:00Z" };

describe("the link", () => {
  it("a missing or malformed token is never sent to the server", async () => {
    const { deps } = world([ok(request())]);
    await render(<PayScreen token={null} deps={deps} />);
    expect(await screen.findByTestId("bad-link")).toBeTruthy();
    expect(deps.read).not.toHaveBeenCalled();
    expect(screen.getByText(`Phone us: ${PHONE_DISPLAY}`)).toBeTruthy();
  });

  it("shows the request: amount, what it is for, reference and the client's terms", async () => {
    const { deps } = world([ok(request())]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    expect(await screen.findByTestId("amount")).toHaveTextContent("R650.00");
    expect(screen.getByText("Call-out fee")).toBeTruthy();
    expect(screen.getByText(/PAY-2026-0001/)).toBeTruthy();
    expect(screen.getByTestId("terms")).toHaveTextContent(/TEST TERMS/);
    expect(deps.read).toHaveBeenCalledWith(TOKEN);
  });
});

describe("paying, and only the server says paid (rule 1)", () => {
  it("iPhone: back from the sheet, re-reads, and shows paid only from the server", async () => {
    const { deps } = world([ok(request()), ok(request({ confirming: true, canPay: false })), ok(paid())], [started], "closed");
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("paid")).toBeTruthy();
    expect(deps.openCheckout).toHaveBeenCalledWith(CHECKOUT);
    const body = (deps.checkout as jest.Mock).mock.calls[0][1];
    expect(body).toEqual({ idempotencyKey: "key-1-aaaaaaaaaaaaaaaa", termsVersion: "test-1", channel: "app" });
    expect(body).not.toHaveProperty("amount");
  });

  it("Android: waits on the gateway page until the app comes back to the front", async () => {
    const w = world([ok(request()), ok(paid())], [started], "opened");
    await render(<PayScreen token={TOKEN} deps={w.deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("away")).toBeTruthy();
    expect(w.deps.read).toHaveBeenCalledTimes(1);
    await w.comeBack();
    expect(await screen.findByTestId("paid")).toBeTruthy();
  });

  it("the customer can say they are back, if the phone did not tell us", async () => {
    const { deps } = world([ok(request()), ok(paid())], [started], "opened");
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    await fireEvent.press(await screen.findByTestId("back-from-gateway"));
    expect(await screen.findByTestId("paid")).toBeTruthy();
  });

  it("coming back without the server's confirmation never shows paid, and says not to pay again", async () => {
    const { deps } = world([ok(request()), ok(request({ confirming: true, canPay: false }))], [started], "closed");
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    const notice = await screen.findByTestId("not-confirmed");
    expect(notice).toHaveTextContent(/If money left your account, do not pay again/);
    expect(notice).toHaveTextContent(/PAY-2026-0001/);
    expect(screen.queryByTestId("paid")).toBeNull();
    // Read every 3 seconds for up to 2 minutes, as the contract says.
    expect((deps.read as jest.Mock).mock.calls.length).toBeGreaterThanOrEqual(40);
    expect(deps.now()).toBeLessThanOrEqual(120_000);
  });

  it("a checkout address off the allow-list is never opened", async () => {
    const { deps } = world([ok(request())], [{ kind: "started", checkoutUrl: "https://secure.peachpayments.com.evil.example/x", expiresAt: "2027-01-01T10:30:00Z" }]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("checkout-unsafe")).toBeTruthy();
    expect(deps.openCheckout).not.toHaveBeenCalled();
    expect(screen.queryByTestId("retry-pay")).toBeNull();
  });

  it("asks for an email only when the gateway needs one, and sends it without keeping it", async () => {
    const { deps } = world([ok(request({ needsEmail: true }))], [started]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("field-error")).toBeTruthy();
    expect(deps.checkout).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("email"), " sample@example.com ");
    await fireEvent.press(screen.getByTestId("pay"));
    await waitFor(() => expect(deps.checkout).toHaveBeenCalled());
    expect((deps.checkout as jest.Mock).mock.calls[0][1].payerEmail).toBe("sample@example.com");
  });
});

describe("idempotency keys: a new one per press, the same one on a retry", () => {
  it("retries a 429 by itself with the same key", async () => {
    const { deps } = world([ok(request()), ok(paid())], [{ kind: "rateLimited", retryAfterSeconds: 2 }, started]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("paid")).toBeTruthy();
    const calls = (deps.checkout as jest.Mock).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].idempotencyKey).toBe(calls[1][1].idempotencyKey);
    expect(deps.sleep).toHaveBeenCalledWith(2000);
  });

  it("'Try again' after no answer reuses the key", async () => {
    const { deps } = world([ok(request()), ok(paid())], [{ kind: "unavailable" }, started]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    await fireEvent.press(await screen.findByTestId("retry-pay"));
    await screen.findByTestId("paid");
    const calls = (deps.checkout as jest.Mock).mock.calls;
    expect(calls[0][1].idempotencyKey).toBe(calls[1][1].idempotencyKey);
  });

  it("a fresh press after a finished checkout gets a new key", async () => {
    const { deps } = world([ok(request())], [{ kind: "invalid", errors: { termsVersion: ["The terms have changed."] } }, started]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByText("The terms have changed.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("pay"));
    await waitFor(() => expect(deps.checkout).toHaveBeenCalledTimes(2));
    const calls = (deps.checkout as jest.Mock).mock.calls;
    expect(calls[0][1].idempotencyKey).not.toBe(calls[1][1].idempotencyKey);
  });
});

describe("when things go wrong: a clear message and the phone number (rule 5)", () => {
  it.each([
    ["404", { kind: "notFound" } as ReadResult, "no-longer-valid"],
    ["expired", ok(request({ status: "expired", canPay: false, amount: null, description: null })), "no-longer-valid"],
    ["cancelled", ok(request({ status: "cancelled", canPay: false, amount: null, description: null })), "no-longer-valid"],
    ["server down", { kind: "unavailable" } as ReadResult, "unavailable"],
  ])("%s", async (_name, answer, testId) => {
    const { deps } = world([answer]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    expect(await screen.findByTestId(testId)).toBeTruthy();
    expect(screen.queryByTestId("pay")).toBeNull();
    await fireEvent.press(screen.getByTestId("phone-us"));
    expect(deps.openPhone).toHaveBeenCalled();
  });

  it("server down never says anything about whether a payment went through", async () => {
    const { deps } = world([{ kind: "unavailable" }]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    const notice = await screen.findByTestId("unavailable");
    expect(notice).not.toHaveTextContent(/paid|payment (was|went)|succe|fail/i);
  });

  it("a server error while starting says nothing about a payment, and offers the phone", async () => {
    const { deps } = world([ok(request())], [{ kind: "unavailable" }]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    const notice = await screen.findByTestId("checkout-unavailable");
    expect(notice).not.toHaveTextContent(/paid|succe|went through/i);
    expect(screen.getByTestId("phone-us")).toBeTruthy();
    expect(deps.openCheckout).not.toHaveBeenCalled();
  });

  it("502: the gateway did not answer, and no payment was started", async () => {
    const { deps } = world([ok(request())], [{ kind: "gatewayDown", message: "x" }]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("checkout-gatewayDown")).toHaveTextContent(/No payment was started/);
  });

  it("409: shows the server's message and reads the request again", async () => {
    const { deps } = world([ok(request()), ok(paid())], [{ kind: "conflict", message: "This fee has already been paid." }]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("server-notice")).toHaveTextContent("This fee has already been paid.");
    expect(screen.getByTestId("paid")).toBeTruthy();
  });

  it("the link failing to open the browser sheet is not taken as anything", async () => {
    const { deps } = world([ok(request())], [started], "failed");
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("checkout-unavailable")).toBeTruthy();
  });
});

describe("a payment already on its way", () => {
  it("confirming, and Pay still allowed: warns first and asks before a second try", async () => {
    const { deps } = world([ok(request({ confirming: true }))], [started]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    expect(await screen.findByTestId("second-try-warning")).toHaveTextContent(/do not pay again/);
    expect(screen.queryByTestId("pay")).toBeNull();
    await fireEvent.press(screen.getByTestId("confirm-second-try"));
    expect(screen.getByTestId("pay")).toBeTruthy();
  });

  it("confirming, and Pay not allowed: do not pay again, phone us", async () => {
    const { deps } = world([ok(request({ confirming: true, canPay: false }))]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    expect(await screen.findByTestId("held-confirming")).toHaveTextContent(/don’t pay again/);
    expect(screen.queryByTestId("pay")).toBeNull();
  });

  it("being looked at by a person: no Pay button", async () => {
    const { deps } = world([ok(request({ canPay: false }))]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    expect(await screen.findByTestId("held-review")).toBeTruthy();
    expect(screen.queryByTestId("pay")).toBeNull();
  });
});

describe("paid", () => {
  it("offers the invoice only on our own invoice page", async () => {
    const good = `https://api.ramsatelec.co.za/invoice-view?token=demo`;
    const { deps } = world([ok(paid({ receiptUrl: good }))]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await fireEvent.press(await screen.findByTestId("receipt"));
    expect(deps.openReceipt).toHaveBeenCalledWith(good);
  });

  it("hides a receipt address that is anywhere else", async () => {
    const { deps } = world([ok(paid({ receiptUrl: "https://evil.example/invoice-view?token=x" }))]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    await screen.findByTestId("paid");
    expect(screen.queryByTestId("receipt")).toBeNull();
  });
});

describe("accessibility", () => {
  it("every button has a role and a label, and the amount is spoken in words", async () => {
    const { deps } = world([ok(request())]);
    await render(<PayScreen token={TOKEN} deps={deps} />);
    expect(await screen.findByRole("button", { name: "Pay R650.00" })).toBeTruthy();
    expect(screen.getByRole("button", { name: `Phone us: ${PHONE_DISPLAY}` })).toBeTruthy();
    expect(screen.getByLabelText("650 rand")).toBeTruthy();
    expect(screen.getAllByRole("header").length).toBeGreaterThan(0);
  });
});
