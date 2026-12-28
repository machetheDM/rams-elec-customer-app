// jest.mock is hoisted above this import, so the module below sees the mock.
import { secureSession } from "../src/lib/secureSession";

const mockStore = new Map<string, string>();
const mockCalls: unknown[] = [];
jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: "this-device-only",
  getItemAsync: jest.fn(async (k: string, o: unknown) => (mockCalls.push(o), mockStore.get(k) ?? null)),
  setItemAsync: jest.fn(async (k: string, v: string, o: unknown) => void (mockCalls.push(o), mockStore.set(k, v))),
  deleteItemAsync: jest.fn(async (k: string) => void mockStore.delete(k)),
}));


const SESSION = "Ab".repeat(21) + "c";

describe("the session on the phone (rule 6)", () => {
  beforeEach(() => {
    mockStore.clear();
    mockCalls.length = 0;
  });

  it("is kept in secure storage, for this phone only, while unlocked", async () => {
    await secureSession.set(SESSION);
    expect(await secureSession.get()).toBe(SESSION);
    expect(mockCalls).toEqual([{ keychainAccessible: "this-device-only" }, { keychainAccessible: "this-device-only" }]);
  });

  it("anything else found there counts as signed out", async () => {
    mockStore.set("customer-session", "garbage");
    expect(await secureSession.get()).toBeNull();
  });

  it("is forgotten on sign-out", async () => {
    await secureSession.set(SESSION);
    await secureSession.clear();
    expect(await secureSession.get()).toBeNull();
  });
});
