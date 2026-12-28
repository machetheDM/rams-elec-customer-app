import { LIVE_CHECKOUT_HOSTS, PRODUCTION_API, resolveConfig } from "../src/lib/config";
import { isAllowedCheckoutUrl } from "../src/lib/checkoutUrl";
import { formatRand, isAmount, spokenRand } from "../src/lib/money";
import { isTokenShaped, tokenFromParam } from "../src/lib/token";
import { TOKEN } from "./helpers/fixtures";

describe("token", () => {
  it("accepts only the server's 32-character URL-safe shape", () => {
    expect(isTokenShaped(TOKEN)).toBe(true);
    expect(isTokenShaped(TOKEN.slice(1))).toBe(false);
    expect(isTokenShaped(`${TOKEN}A`)).toBe(false);
    expect(isTokenShaped(TOKEN.replace("A", "+"))).toBe(false);
    expect(isTokenShaped(TOKEN.replace("A", "="))).toBe(false);
    expect(isTokenShaped(undefined)).toBe(false);
  });

  it("takes exactly one token from the query", () => {
    expect(tokenFromParam(TOKEN)).toBe(TOKEN);
    expect(tokenFromParam([TOKEN])).toBe(TOKEN);
    expect(tokenFromParam([TOKEN, TOKEN])).toBeNull();
    expect(tokenFromParam(undefined)).toBeNull();
    expect(tokenFromParam("short")).toBeNull();
  });
});

describe("money is a string, only displayed", () => {
  it("formats the server's amount without arithmetic", () => {
    expect(formatRand("650.00")).toBe("R650.00");
    expect(formatRand("0.10")).toBe("R0.10");
    expect(formatRand("1250.50")).toBe("R1250.50");
  });

  it("refuses anything that is not an amount", () => {
    for (const bad of [650, "650", "650.0", "650.000", "-650.00", "06.00", "6,50", " 650.00", "1e3.00", null]) {
      expect(isAmount(bad)).toBe(false);
      expect(formatRand(bad)).toBeNull();
    }
  });

  it("gives screen readers words", () => {
    expect(spokenRand("650.00")).toBe("650 rand");
    expect(spokenRand("650.05")).toBe("650 rand 5 cents");
  });
});

describe("config", () => {
  it("a release build talks only to production and opens only the live gateway", () => {
    const cfg = resolveConfig(false, "http://10.0.2.2:5000");
    expect(cfg).toEqual({ apiBase: PRODUCTION_API, checkoutHosts: LIVE_CHECKOUT_HOSTS, fakeGatewayPrefix: null });
  });

  it("a development build may use a local API and its fake gateway", () => {
    const cfg = resolveConfig(true, "http://10.0.2.2:5000/");
    expect(cfg.apiBase).toBe("http://10.0.2.2:5000");
    expect(cfg.fakeGatewayPrefix).toBe("http://10.0.2.2:5000/pay/fake/");
    expect(cfg.checkoutHosts).toContain("testsecure.peachpayments.com");
  });

  it("ignores an override that is not a bare origin", () => {
    expect(resolveConfig(true, "http://evil.example/path").apiBase).toBe(PRODUCTION_API);
    expect(resolveConfig(true, "javascript:alert(1)").apiBase).toBe(PRODUCTION_API);
  });
});

describe("checkout URL allow-list", () => {
  const release = resolveConfig(false, undefined);
  const dev = resolveConfig(true, "http://localhost:5000");

  it("opens the live gateway's https page", () => {
    expect(isAllowedCheckoutUrl("https://secure.peachpayments.com/checkout/abc", release)).toBe(true);
    expect(isAllowedCheckoutUrl("https://SECURE.peachpayments.com:443/x?y=1", release)).toBe(true);
  });

  it.each([
    ["plain http", "http://secure.peachpayments.com/x"],
    ["look-alike host", "https://secure.peachpayments.com.evil.example/x"],
    ["sub-domain trick", "https://evil.secure.peachpayments.com/x"],
    ["user-info trick", "https://secure.peachpayments.com@evil.example/x"],
    ["other port", "https://secure.peachpayments.com:8443/x"],
    ["sandbox in a release", "https://testsecure.peachpayments.com/x"],
    ["fake gateway in a release", "http://localhost:5000/pay/fake/abc"],
    ["whitespace", "https://secure.peachpayments.com/x y"],
    ["backslash", "https://evil.example\\@secure.peachpayments.com/"],
    ["javascript", "javascript:alert(1)"],
    ["not a string", 42],
  ])("refuses %s", (_name, url) => {
    expect(isAllowedCheckoutUrl(url, release)).toBe(false);
  });

  it("allows the sandbox and the fake gateway in development only", () => {
    expect(isAllowedCheckoutUrl("https://testsecure.peachpayments.com/x", dev)).toBe(true);
    expect(isAllowedCheckoutUrl("http://localhost:5000/pay/fake/abc_123", dev)).toBe(true);
    expect(isAllowedCheckoutUrl("http://localhost:5000/pay/fake/../admin", dev)).toBe(false);
    expect(isAllowedCheckoutUrl("http://localhost:5000/pay/other", dev)).toBe(false);
  });
});
