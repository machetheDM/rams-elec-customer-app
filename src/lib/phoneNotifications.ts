import * as Crypto from "expo-crypto";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { PushPlatform } from "./pushApi";

/**
 * The phone's side of notifications (decision 0010). Permission is asked only when the customer taps
 * "Turn on notifications", never at start-up. The token is the DEVICE token (FCM on Android, APNs on
 * iPhone): the Manager server talks to Google and Apple itself, so no Expo push service is involved.
 */

/** The Android channel the server names (contract section 12). Made before asking: Android 13 asks only once one exists. */
export const CHANNEL_ID = "service";

export type PhoneToken =
  | { kind: "token"; platform: PushPlatform; token: string }
  | { kind: "denied" }
  | { kind: "unavailable" };

const KEY = "rams-elec-notifications-for";
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

async function token(ask: boolean): Promise<PhoneToken> {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return { kind: "unavailable" };
  try {
    if (Platform.OS === "android") {
      // Vibration is off: the app does not hold that permission (app.json blocks it).
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "Payments and letters",
        importance: AndroidImportance.DEFAULT,
        enableVibrate: false,
        showBadge: false,
      });
    }
    let status = (await Notifications.getPermissionsAsync()).status;
    if (status !== "granted" && ask) status = (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } })).status;
    if (status !== "granted") return { kind: "denied" };
    const device = await Notifications.getDevicePushTokenAsync();
    return typeof device.data === "string" ? { kind: "token", platform: Platform.OS, token: device.data } : { kind: "unavailable" };
  } catch {
    // Most often: an Android build made without the Firebase file, which only the private build adds.
    return { kind: "unavailable" };
  }
}

/** Which session turned notifications on, as a hash: a new sign-in never inherits the choice. */
const digest = (session: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, session);

export const phoneNotifications = {
  ask: () => token(true),
  /** The token without asking: used only when this session already turned notifications on. */
  current: () => token(false),
  async chosenFor(session: string): Promise<boolean> {
    try {
      return (await SecureStore.getItemAsync(KEY, options)) === (await digest(session));
    } catch {
      return false;
    }
  },
  async remember(session: string | null): Promise<void> {
    try {
      if (session) await SecureStore.setItemAsync(KEY, await digest(session), options);
      else await SecureStore.deleteItemAsync(KEY, options);
    } catch {
      // Forgetting the choice only means the customer taps the button again.
    }
  },
};

/** A notice that arrives while the app is open still shows, quietly. */
export function showNoticesWhileOpen() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}
