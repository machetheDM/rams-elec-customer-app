import { readMe, requestCode, SESSION_HEADER, signIn, signOut } from "../src/lib/accountApi";
import { deviceLabel } from "../src/lib/deps";
import { looksLikeToken } from "../src/lib/session";
import { jsonResponse } from "./helpers/fixtures";

jest.mock("expo-secure-store", () => ({ WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1 }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "x" }));
jest.mock("expo-web-browser", () => ({}));

const BASE = "https://api.example.test";
// Invented: 43 characters of the server's shape, not a real session.
const SESSION = "Ab".repeat(21) + "c";
const ME = { name: "Test Customer", phoneEnding: "201" };

describe("asking for a code (section 10)", () => {
  it("posts the phone only, with no cookies", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(202, { expiresInSeconds: 600, resendAfterSeconds: 60 }));
    expect(await requestCode(BASE, " +27 00 000 0201 ", f)).toEqual({ kind: "asked", expiresInSeconds: 600, resendAfterSeconds: 60 });
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(`${BASE}/api/customer/sign-in/code`);
    expect(JSON.parse(init.body)).toEqual({ phone: "+27 00 000 0201" });
    expect(init.credentials).toBe("omit");
  });

  it.each<[number, string]>([
    [404, "off"],
    [500, "unavailable"],
    [401, "unavailable"],
  ])("%i is %s", async (status, kind) => {
    expect((await requestCode(BASE, "x", jest.fn().mockResolvedValue(jsonResponse(status, {})))).kind).toBe(kind);
  });

  it("400 carries the server's words for the phone", async () => {
    const r = await requestCode(BASE, "1", jest.fn().mockResolvedValue(jsonResponse(400, { errors: { phone: ["Type the phone number we have for you."] } })));
    expect(r).toEqual({ kind: "invalid", message: "Type the phone number we have for you." });
  });

  it("429 carries Retry-After", async () => {
    expect(await requestCode(BASE, "x", jest.fn().mockResolvedValue(jsonResponse(429, undefined, { "Retry-After": "30" })))).toEqual({
      kind: "rateLimited",
      retryAfterSeconds: 30,
    });
  });

  it("no answer is unavailable", async () => {
    expect((await requestCode(BASE, "x", jest.fn().mockRejectedValue(new TypeError("offline")))).kind).toBe("unavailable");
  });
});

describe("signing in", () => {
  it("200 with the contract's body is signed in", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(200, { sessionToken: SESSION, expiresAt: "2027-01-27T10:00:00Z", customer: ME }));
    expect(await signIn(BASE, "p", "123456", "Android", f)).toEqual({ kind: "signedIn", token: SESSION, expiresAt: "2027-01-27T10:00:00Z", me: ME });
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ phone: "p", code: "123456", device: "Android" });
  });

  it("a 200 with a token of the wrong shape is not believed", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(200, { sessionToken: "short", expiresAt: "2027-01-27T10:00:00Z", customer: ME }));
    expect((await signIn(BASE, "p", "123456", "Android", f)).kind).toBe("unavailable");
  });

  it("the one refusal message is shown as the server words it", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(400, { message: "That code is not right, or it has run out. Ask for a new code." }));
    expect(await signIn(BASE, "p", "000000", "Android", f)).toEqual({
      kind: "refused",
      message: "That code is not right, or it has run out. Ask for a new code.",
    });
  });

  it("a malformed code is a field problem", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(400, { errors: { code: ["Type the 6-digit code from the SMS."] } }));
    expect(await signIn(BASE, "p", "1", "Android", f)).toEqual({ kind: "invalid", errors: { code: "Type the 6-digit code from the SMS." } });
  });
});

describe("being signed in", () => {
  it("sends the session in its own header, never Authorization", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(200, ME));
    expect(await readMe(BASE, SESSION, f)).toEqual({ kind: "ok", me: ME });
    const headers = f.mock.calls[0][1].headers;
    expect(headers[SESSION_HEADER]).toBe(SESSION);
    expect(headers.Authorization).toBeUndefined();
  });

  it("401 is signed out", async () => {
    expect((await readMe(BASE, SESSION, jest.fn().mockResolvedValue(jsonResponse(401)))).kind).toBe("signedOut");
  });

  it("a name that is not text is not believed", async () => {
    expect((await readMe(BASE, SESSION, jest.fn().mockResolvedValue(jsonResponse(200, { name: 5, phoneEnding: "201" })))).kind).toBe("unavailable");
  });

  it("signing out posts with the session and ignores the answer", async () => {
    const f = jest.fn().mockRejectedValue(new TypeError("offline"));
    await expect(signOut(BASE, SESSION, f)).resolves.toBeUndefined();
    expect(f.mock.calls[0][0]).toBe(`${BASE}/api/customer/sign-out`);
  });
});

describe("on the phone", () => {
  it("only the server's token shape is kept", () => {
    expect(looksLikeToken(SESSION)).toBe(true);
    expect(looksLikeToken("not a token")).toBe(false);
    expect(looksLikeToken(null)).toBe(false);
  });

  it("the phone is described by a word, never a model", () => {
    expect([deviceLabel("android"), deviceLabel("ios"), deviceLabel("web")]).toEqual(["Android", "iPhone", "Phone"]);
  });
});
