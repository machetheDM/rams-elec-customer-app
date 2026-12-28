// jest.mock is hoisted above these imports, so the modules below see the mocks.
import { Platform } from "react-native";
import { CHANNEL_ID, phoneNotifications } from "../src/lib/phoneNotifications";

const mockStore = new Map<string, string>();
const mockAsked: unknown[] = [];
const mockChannels: unknown[][] = [];
let mockStatus = "undetermined";
let mockAnswer = "granted";
let mockTokenFails = false;

jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: "this-device-only",
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: jest.fn(async (_a: string, s: string) => `hash-of-${s.length}-${s.slice(-2)}`),
}));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 5 },
  setNotificationChannelAsync: jest.fn(async (...args: unknown[]) => void mockChannels.push(args)),
  getPermissionsAsync: jest.fn(async () => ({ status: mockStatus })),
  requestPermissionsAsync: jest.fn(async (o: unknown) => (mockAsked.push(o), { status: mockAnswer })),
  getDevicePushTokenAsync: jest.fn(async () => {
    if (mockTokenFails) throw new Error("Default FirebaseApp is not initialized");
    return { type: "android", data: "fcm-device-token-aaaaaaaaaaaa" };
  }),
  setNotificationHandler: jest.fn(),
}));

describe("the phone's side of notifications (decision 0010)", () => {
  beforeEach(() => {
    mockStore.clear();
    mockAsked.length = 0;
    mockChannels.length = 0;
    mockStatus = "undetermined";
    mockAnswer = "granted";
    mockTokenFails = false;
    Platform.OS = "android";
  });

  it("makes the quiet channel the server names before asking, then gives the device token", async () => {
    expect(await phoneNotifications.ask()).toEqual({ kind: "token", platform: "android", token: "fcm-device-token-aaaaaaaaaaaa" });
    expect(mockChannels[0][0]).toBe(CHANNEL_ID);
    expect(mockChannels[0][1]).toMatchObject({ enableVibrate: false, name: "Payments and letters" });
    expect(mockAsked).toHaveLength(1);
  });

  it("'current' never asks", async () => {
    expect(await phoneNotifications.current()).toEqual({ kind: "denied" });
    expect(mockAsked).toHaveLength(0);
  });

  it("a no is a no", async () => {
    mockAnswer = "denied";
    expect(await phoneNotifications.ask()).toEqual({ kind: "denied" });
  });

  it("a build without the Firebase file says 'unavailable', never throws", async () => {
    mockStatus = "granted";
    mockTokenFails = true;
    expect(await phoneNotifications.current()).toEqual({ kind: "unavailable" });
  });

  it("the choice belongs to one sign-in: a new session does not inherit it", async () => {
    await phoneNotifications.remember("session-one-aa");
    expect(await phoneNotifications.chosenFor("session-one-aa")).toBe(true);
    expect(await phoneNotifications.chosenFor("session-two-bb")).toBe(false);
    expect([...mockStore.values()].join()).not.toContain("session-one");
    await phoneNotifications.remember(null);
    expect(await phoneNotifications.chosenFor("session-one-aa")).toBe(false);
  });
});
