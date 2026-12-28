import { forgetDevice, looksLikePushToken, registerDevice, screenFor } from "../src/lib/pushApi";

const TOKEN = "fcm-test-token-aaaaaaaaaaaaaaaa";

function fetchAnswering(status: number, headers: Record<string, string> = {}) {
  return jest.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status, headers }));
}

describe("the push contract (section 12)", () => {
  it("registers with the session header, the platform and the token, and nothing else", async () => {
    const f = fetchAnswering(204);
    expect(await registerDevice("https://api.example.com", "session-1", "android", TOKEN, f)).toEqual({ kind: "ok" });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://api.example.com/api/customer/devices");
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>)["X-Customer-Session"]).toBe("session-1");
    expect(JSON.parse(String(init?.body))).toEqual({ platform: "android", pushToken: TOKEN });
    expect(init?.credentials).toBe("omit");
  });

  it.each([
    [400, { kind: "refused" }],
    [401, { kind: "signedOut" }],
    [404, { kind: "off" }],
    [500, { kind: "unavailable" }],
    [200, { kind: "unavailable" }],
  ])("answer %i means %j", async (status, kind) => {
    expect(await registerDevice("https://api.example.com", "s", "ios", "a".repeat(64), fetchAnswering(status))).toEqual(kind);
  });

  it("a 429 says how long to wait", async () => {
    expect(await forgetDevice("https://api.example.com", "s", fetchAnswering(429, { "Retry-After": "30" }))).toEqual({ kind: "rateLimited", retryAfterSeconds: 30 });
  });

  it("no network is 'unavailable', never a throw", async () => {
    const f = jest.fn(async () => {
      throw new TypeError("Network request failed");
    });
    expect(await registerDevice("https://api.example.com", "s", "android", TOKEN, f)).toEqual({ kind: "unavailable" });
  });

  it("a token outside the contract's rule is never sent", async () => {
    const f = fetchAnswering(204);
    expect(await registerDevice("https://api.example.com", "s", "android", "short", f)).toEqual({ kind: "refused" });
    expect(await registerDevice("https://api.example.com", "s", "android", "has a space in it aaaaaaaaaaaa", f)).toEqual({ kind: "refused" });
    expect(f).not.toHaveBeenCalled();
    expect(looksLikePushToken(TOKEN)).toBe(true);
    expect(looksLikePushToken(undefined)).toBe(false);
  });

  it("forgetting is a DELETE with the session", async () => {
    const f = fetchAnswering(204);
    expect(await forgetDevice("https://api.example.com", "session-1", f)).toEqual({ kind: "ok" });
    expect(f.mock.calls[0][1]?.method).toBe("DELETE");
  });

  it("a tapped notice can open Your account and nothing else", () => {
    expect(screenFor({ screen: "account" })).toBe("/account");
    expect(screenFor({ screen: "/pay?token=x" })).toBeNull();
    expect(screenFor({ url: "https://evil.example.com" })).toBeNull();
    expect(screenFor(null)).toBeNull();
    expect(screenFor("account")).toBeNull();
  });
});
