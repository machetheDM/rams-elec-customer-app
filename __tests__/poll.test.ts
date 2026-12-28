import type { ReadResult } from "../src/lib/payApi";
import { pollUntilSettled } from "../src/lib/poll";
import { request } from "./helpers/fixtures";

function clock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe("after the gateway, read every 3 seconds for up to 2 minutes", () => {
  it("ends as paid only when the server says paid", async () => {
    const c = clock();
    const answers: ReadResult[] = [
      { kind: "ok", request: request({ confirming: true, canPay: false }) },
      { kind: "unavailable" },
      { kind: "ok", request: request({ status: "paid", paidAt: "2027-01-01T10:00:00Z", canPay: false }) },
    ];
    const read = jest.fn(async () => answers.shift() as ReadResult);
    const out = await pollUntilSettled({ read, ...c });
    expect(out?.kind).toBe("paid");
    expect(read).toHaveBeenCalledTimes(3);
    expect(c.now()).toBe(6_000);
  });

  it("gives up after 2 minutes without inventing an answer", async () => {
    const c = clock();
    const read = jest.fn(async (): Promise<ReadResult> => ({ kind: "ok", request: request({ confirming: true }) }));
    const out = await pollUntilSettled({ read, ...c });
    expect(out?.kind).toBe("timedOut");
    expect(c.now()).toBeLessThanOrEqual(120_000);
    expect(read.mock.calls.length).toBeGreaterThanOrEqual(40);
  });

  it("keeps trying through server errors, and still times out", async () => {
    const c = clock();
    const out = await pollUntilSettled({ read: async () => ({ kind: "unavailable" }), ...c });
    expect(out).toEqual({ kind: "timedOut", last: null });
  });

  it("stops on a request that is no longer open", async () => {
    const c = clock();
    const out = await pollUntilSettled({ read: async () => ({ kind: "ok", request: request({ status: "cancelled" }) }), ...c });
    expect(out?.kind).toBe("settled");
  });

  it("waits as long as the server asks on a 429", async () => {
    const c = clock();
    const answers: ReadResult[] = [
      { kind: "rateLimited", retryAfterSeconds: 10 },
      { kind: "ok", request: request({ status: "paid", paidAt: "2027-01-01T10:00:00Z" }) },
    ];
    await pollUntilSettled({ read: async () => answers.shift() as ReadResult, ...c });
    expect(c.now()).toBe(10_000);
  });

  it("stops quietly when the screen has gone", async () => {
    const c = clock();
    const out = await pollUntilSettled({ read: async () => ({ kind: "unavailable" }), ...c, isCancelled: () => true });
    expect(out).toBeNull();
  });
});
