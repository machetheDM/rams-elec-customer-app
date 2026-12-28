import { fireEvent, render, screen } from "@testing-library/react-native";
import { NotificationsCard, WHAT_YOU_GET, type NotificationsDeps } from "../src/components/NotificationsCard";
import type { PhoneToken } from "../src/lib/phoneNotifications";
import type { DeviceResult, PushPlatform } from "../src/lib/pushApi";

const PHONE: PhoneToken = { kind: "token", platform: "android", token: "fcm-test-token-aaaaaaaaaaaaaaaa" };

function deps(over: Partial<{ ask: PhoneToken; current: PhoneToken; chosen: boolean; register: DeviceResult; forget: DeviceResult }> = {}) {
  return {
    ask: jest.fn(async () => over.ask ?? PHONE),
    current: jest.fn(async () => over.current ?? PHONE),
    chosenFor: jest.fn(async (_s: string) => over.chosen ?? false),
    remember: jest.fn(async (_s: string | null) => undefined),
    register: jest.fn(async (_s: string, _p: PushPlatform, _t: string) => over.register ?? ({ kind: "ok" } as DeviceResult)),
    forget: jest.fn(async (_s: string) => over.forget ?? ({ kind: "ok" } as DeviceResult)),
    openSettings: jest.fn(() => undefined),
  } satisfies NotificationsDeps;
}

const turnOn = () => fireEvent.press(screen.getByRole("button", { name: "Turn on notifications" }));

describe("turning notifications on", () => {
  it("asks the phone nothing until the customer taps, and says what they will get", async () => {
    const d = deps();
    await render(<NotificationsCard token="session-1" deps={d} onSignedOut={jest.fn()} />);
    expect(await screen.findByText(WHAT_YOU_GET)).toBeTruthy();
    expect(d.ask).not.toHaveBeenCalled();
    expect(d.current).not.toHaveBeenCalled();
    expect(d.register).not.toHaveBeenCalled();
  });

  it("a tap asks, registers this phone for this sign-in, and remembers the choice", async () => {
    const d = deps();
    await render(<NotificationsCard token="session-1" deps={d} onSignedOut={jest.fn()} />);
    await screen.findByText(WHAT_YOU_GET);
    await turnOn();
    expect(await screen.findByTestId("notifications-on")).toBeTruthy();
    expect(d.register).toHaveBeenCalledWith("session-1", "android", PHONE.kind === "token" ? PHONE.token : "");
    expect(d.remember).toHaveBeenCalledWith("session-1");
  });

  it("a choice made in this sign-in is renewed without asking again", async () => {
    const d = deps({ chosen: true });
    await render(<NotificationsCard token="session-1" deps={d} onSignedOut={jest.fn()} />);
    expect(await screen.findByTestId("notifications-on")).toBeTruthy();
    expect(d.ask).not.toHaveBeenCalled();
    expect(d.current).toHaveBeenCalled();
  });

  it("permission taken away in settings: the choice is forgotten, quietly", async () => {
    const d = deps({ chosen: true, current: { kind: "denied" } });
    await render(<NotificationsCard token="session-1" deps={d} onSignedOut={jest.fn()} />);
    expect(await screen.findByText(WHAT_YOU_GET)).toBeTruthy();
    expect(d.remember).toHaveBeenCalledWith(null);
    expect(d.register).not.toHaveBeenCalled();
  });

  it("the customer says no: points to settings, and does not nag", async () => {
    const d = deps({ ask: { kind: "denied" } });
    await render(<NotificationsCard token="s" deps={d} onSignedOut={jest.fn()} />);
    await screen.findByText(WHAT_YOU_GET);
    await turnOn();
    expect(await screen.findByTestId("notifications-denied")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Open settings" }));
    expect(d.openSettings).toHaveBeenCalled();
    expect(d.register).not.toHaveBeenCalled();
  });

  it.each([
    ["the phone has no token (a build without the Firebase file)", { ask: { kind: "unavailable" } as PhoneToken }],
    ["push is off on the server", { register: { kind: "off" } as DeviceResult }],
  ])("%s: says notifications are not available yet", async (_name, over) => {
    await render(<NotificationsCard token="s" deps={deps(over)} onSignedOut={jest.fn()} />);
    await screen.findByText(WHAT_YOU_GET);
    await turnOn();
    expect(await screen.findByTestId("notifications-unavailable")).toBeTruthy();
  });

  it("a session that no longer works hands back to sign-in", async () => {
    const signedOut = jest.fn();
    await render(<NotificationsCard token="s" deps={deps({ register: { kind: "signedOut" } })} onSignedOut={signedOut} />);
    await screen.findByText(WHAT_YOU_GET);
    await turnOn();
    expect(signedOut).toHaveBeenCalled();
  });

  it("trouble reaching the server can be tried again", async () => {
    const d = deps({ register: { kind: "unavailable" } });
    await render(<NotificationsCard token="s" deps={d} onSignedOut={jest.fn()} />);
    await screen.findByText(WHAT_YOU_GET);
    await turnOn();
    expect(await screen.findByTestId("notifications-trouble")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Turn on notifications" })).toBeTruthy();
    expect(d.remember).not.toHaveBeenCalledWith("s");
  });

  it("turning off tells the server and forgets the choice", async () => {
    const d = deps({ chosen: true });
    await render(<NotificationsCard token="s" deps={d} onSignedOut={jest.fn()} />);
    await screen.findByTestId("notifications-on");
    await fireEvent.press(screen.getByRole("button", { name: "Turn off notifications" }));
    expect(await screen.findByRole("button", { name: "Turn on notifications" })).toBeTruthy();
    expect(d.forget).toHaveBeenCalledWith("s");
    expect(d.remember).toHaveBeenLastCalledWith(null);
  });
});
