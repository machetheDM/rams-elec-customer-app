import type { AppConfig } from "./config";

/**
 * The app opens a checkout page only if it is https on a host in a fixed list (contract section 3:
 * "The app checks the same list before opening it"). The server checks too; this is the second
 * lock, so a compromised or confused answer cannot send a customer to a look-alike page.
 *
 * Parsed by hand rather than with URL(): React Native's URL support differs between versions, and a
 * check that depends on a polyfill's quirks is not a check.
 */
export function isAllowedCheckoutUrl(raw: unknown, cfg: AppConfig): raw is string {
  if (typeof raw !== "string" || raw.length > 2048 || /[\s\\]/.test(raw)) return false;
  if (cfg.fakeGatewayPrefix && raw.startsWith(cfg.fakeGatewayPrefix)) {
    return /^[A-Za-z0-9_-]+$/.test(raw.slice(cfg.fakeGatewayPrefix.length));
  }
  const m = /^https:\/\/([^/?#]+)(?:[/?#].*)?$/i.exec(raw);
  if (!m) return false;
  const authority = m[1];
  if (authority.includes("@")) return false; // user:pass@host tricks
  const hostPort = /^([A-Za-z0-9.-]+)(?::(\d+))?$/.exec(authority);
  if (!hostPort) return false;
  const [, host, port] = hostPort;
  if (port !== undefined && port !== "443") return false;
  return cfg.checkoutHosts.includes(host.toLowerCase());
}
