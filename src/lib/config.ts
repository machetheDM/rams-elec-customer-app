/**
 * Where the app talks to, and which payment pages it will open.
 *
 * A release build talks only to the production API and opens only the live gateway's page. A
 * development build may point at a local Manager API (EXPO_PUBLIC_API_BASE_URL, for example
 * http://10.0.2.2:5000 from the Android emulator) and may open the sandbox and the Manager's fake
 * gateway. Nothing here is secret: anything in an app is public (CLAUDE.md, rule 3).
 */

/** The public link host. It is printed in every payment SMS, so it is not private. */
export const PRODUCTION_API = "https://api.ramsatelec.co.za";

/** Peach Payments' hosted checkout hosts, as contract section 3 requires. */
export const LIVE_CHECKOUT_HOSTS: readonly string[] = ["secure.peachpayments.com"];
export const SANDBOX_CHECKOUT_HOSTS: readonly string[] = ["testsecure.peachpayments.com"];

export interface AppConfig {
  apiBase: string;
  /** Hosts whose https pages may be opened for a checkout. */
  checkoutHosts: readonly string[];
  /** In development only: the Manager's fake gateway, `${apiBase}/pay/fake/`. */
  fakeGatewayPrefix: string | null;
}

/** Strips a trailing slash and refuses anything that is not a bare origin. */
function origin(raw: string): string | null {
  const m = /^(https?):\/\/([A-Za-z0-9.-]+)(:\d{1,5})?\/?$/.exec(raw.trim());
  return m ? `${m[1].toLowerCase()}://${m[2].toLowerCase()}${m[3] ?? ""}` : null;
}

export function resolveConfig(isDev: boolean, override: string | undefined): AppConfig {
  if (!isDev) {
    return { apiBase: PRODUCTION_API, checkoutHosts: LIVE_CHECKOUT_HOSTS, fakeGatewayPrefix: null };
  }
  const apiBase = (override && origin(override)) || PRODUCTION_API;
  return {
    apiBase,
    checkoutHosts: [...LIVE_CHECKOUT_HOSTS, ...SANDBOX_CHECKOUT_HOSTS],
    fakeGatewayPrefix: apiBase === PRODUCTION_API ? null : `${apiBase}/pay/fake/`,
  };
}

export const config: AppConfig = resolveConfig(
  typeof __DEV__ !== "undefined" && __DEV__,
  process.env.EXPO_PUBLIC_API_BASE_URL,
);
