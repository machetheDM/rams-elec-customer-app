import type { PayRequest, ReadResult } from "./payApi";

/**
 * After the customer comes back from the gateway, read the request every 3 seconds for up to 2
 * minutes (contract section 3). Only the server's `status: "paid"` ends it as paid: what the
 * gateway's page or the browser said is never read (rule 1).
 */
export type PollOutcome =
  | { kind: "paid"; request: PayRequest }
  | { kind: "settled"; request: PayRequest } // no longer open for another reason: show it
  | { kind: "notFound" }
  | { kind: "timedOut"; last: PayRequest | null };

export interface PollOptions {
  read: () => Promise<ReadResult>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  intervalMs?: number;
  timeoutMs?: number;
  isCancelled?: () => boolean;
}

export async function pollUntilSettled(opts: PollOptions): Promise<PollOutcome | null> {
  const interval = opts.intervalMs ?? 3_000;
  const deadline = opts.now() + (opts.timeoutMs ?? 120_000);
  let last: PayRequest | null = null;
  for (;;) {
    if (opts.isCancelled?.()) return null;
    const result = await opts.read();
    if (opts.isCancelled?.()) return null;
    let wait = interval;
    if (result.kind === "ok") {
      last = result.request;
      if (result.request.status === "paid") return { kind: "paid", request: result.request };
      if (result.request.status !== "open") return { kind: "settled", request: result.request };
    } else if (result.kind === "notFound") {
      return { kind: "notFound" };
    } else if (result.kind === "rateLimited") {
      wait = Math.max(interval, result.retryAfterSeconds * 1000);
    }
    // "unavailable" keeps trying until the deadline: a blip must not read as an answer.
    if (opts.now() + wait > deadline) return { kind: "timedOut", last };
    await opts.sleep(wait);
  }
}
