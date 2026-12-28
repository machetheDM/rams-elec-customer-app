import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { AppState, Linking, Platform } from "react-native";
import type { AccountDeps } from "../components/AccountScreen";
import type { PayDeps } from "../components/PayScreen";
import type { RequestDeps } from "../components/RequestScreen";
import { PHONE_HREF } from "../constants/company";
import { config } from "./config";
import type { DocumentsDeps } from "../components/DocumentsList";
import type { NotificationsDeps } from "../components/NotificationsCard";
import { phoneNotifications } from "./phoneNotifications";
import { forgetDevice, registerDevice } from "./pushApi";
import { readMe, requestCode, signIn, signOut } from "./accountApi";
import { readDocuments } from "./documentsApi";
import { submitEnquiry } from "./enquiryApi";
import { secureSession } from "./secureSession";
import { readRequest, startCheckout } from "./payApi";

/** The real outside world for the payment screen. Tests pass their own. */
export const realDeps: PayDeps = {
  config,
  read: (token) => readRequest(config.apiBase, token),
  checkout: (token, body) => startCheckout(config.apiBase, token, body),
  openCheckout: async (url) => {
    try {
      // The system browser sheet (SFSafariViewController / Chrome Custom Tabs), never a web view (rule 4).
      const result = await WebBrowser.openBrowserAsync(url, {
        dismissButtonStyle: "close",
        enableBarCollapsing: false,
        showInRecents: true,
      });
      return result.type === WebBrowser.WebBrowserResultType.OPENED ? "opened" : "closed";
    } catch {
      return "failed";
    }
  },
  onForeground: (callback) => {
    let last = AppState.currentState;
    const sub = AppState.addEventListener("change", (next) => {
      if (last !== "active" && next === "active") callback();
      last = next;
    });
    return () => sub.remove();
  },
  // The phone number comes from the app's own constants, never from a server answer, so it still
  // works when the server is down (rule 5).
  openPhone: () => void Linking.openURL(PHONE_HREF).catch(() => undefined),
  openReceipt: (url) => void WebBrowser.openBrowserAsync(url).catch(() => undefined),
  newKey: () => Crypto.randomUUID(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
};

/** The real outside world for "Request a call-out". */
export const realRequestDeps: RequestDeps = {
  submit: (body) => submitEnquiry(config.apiBase, body),
  newKey: () => Crypto.randomUUID(),
  openPhone: () => void Linking.openURL(PHONE_HREF).catch(() => undefined),
};

/** What the server is told the phone is: a word staff see beside the session, never a model or an id. */
export const deviceLabel = (os: string): string => (os === "android" ? "Android" : os === "ios" ? "iPhone" : "Phone");

/** The real outside world for signing in (decision 0008). */
export const realAccountDeps: AccountDeps = {
  store: secureSession,
  requestCode: (phone) => requestCode(config.apiBase, phone),
  signIn: (phone, code) => signIn(config.apiBase, phone, code, deviceLabel(Platform.OS)),
  readMe: (token) => readMe(config.apiBase, token),
  signOut: (token) => signOut(config.apiBase, token),
  openPhone: () => void Linking.openURL(PHONE_HREF).catch(() => undefined),
  now: () => Date.now(),
};

/** The real outside world for the documents list (decision 0009). Pages open in the system browser sheet. */
export const realDocumentsDeps: DocumentsDeps = {
  read: (token) => readDocuments(config.apiBase, token),
  open: (url) => void WebBrowser.openBrowserAsync(url).catch(() => undefined),
};

/** The real outside world for notifications (decision 0010). */
export const realNotificationsDeps: NotificationsDeps = {
  ask: phoneNotifications.ask,
  current: phoneNotifications.current,
  chosenFor: phoneNotifications.chosenFor,
  remember: phoneNotifications.remember,
  register: (session, platform, token) => registerDevice(config.apiBase, session, platform, token),
  forget: (session) => forgetDevice(config.apiBase, session),
  openSettings: () => void Linking.openSettings().catch(() => undefined),
};
