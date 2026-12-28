import { useCallback, useEffect, useRef, useState } from "react";
import type { PhoneToken } from "../lib/phoneNotifications";
import type { DeviceResult, PushPlatform } from "../lib/pushApi";
import { Body, Button, Card } from "./ui";

/**
 * "Turn on notifications" for the signed-in customer (decision 0010). Nothing is asked of the phone until
 * the customer taps; the choice belongs to this sign-in only. The server sends two fixed service notices
 * (contract section 12); the words here say exactly that, so the choice is an informed one.
 */
export interface NotificationsDeps {
  ask: () => Promise<PhoneToken>;
  current: () => Promise<PhoneToken>;
  chosenFor: (session: string) => Promise<boolean>;
  remember: (session: string | null) => Promise<void>;
  register: (session: string, platform: PushPlatform, token: string) => Promise<DeviceResult>;
  forget: (session: string) => Promise<DeviceResult>;
  openSettings: () => void;
}

type State =
  | { kind: "checking" }
  | { kind: "off" }
  | { kind: "busy" }
  | { kind: "on" }
  | { kind: "denied" }
  | { kind: "notAvailable" }
  | { kind: "trouble"; text: string };

export const WHAT_YOU_GET =
  "Get a notice when we receive your payment or your warranty letter is ready. Nothing else, and never an amount on your lock screen.";

export function NotificationsCard({ token, deps, onSignedOut }: { token: string; deps: NotificationsDeps; onSignedOut: () => void }) {
  const [state, setState] = useState<State>({ kind: "checking" });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const show = useCallback((next: State) => {
    if (alive.current) setState(next);
  }, []);

  /** Sends the phone's token to the server and says how it went. */
  const register = useCallback(
    async (phone: PhoneToken, quietly: boolean) => {
      if (phone.kind === "denied") {
        await deps.remember(null);
        return show(quietly ? { kind: "off" } : { kind: "denied" });
      }
      if (phone.kind === "unavailable") return show(quietly ? { kind: "off" } : { kind: "notAvailable" });
      const r = await deps.register(token, phone.platform, phone.token);
      switch (r.kind) {
        case "ok":
          await deps.remember(token);
          return show({ kind: "on" });
        case "signedOut":
          return onSignedOut();
        case "off":
          return show(quietly ? { kind: "off" } : { kind: "notAvailable" });
        case "rateLimited":
          return show({ kind: "trouble", text: `Too many tries. Wait ${r.retryAfterSeconds} seconds, then try again.` });
        default:
          return show(quietly ? { kind: "off" } : { kind: "trouble", text: "We can't reach our system. Try again in a moment." });
      }
    },
    [deps, token, onSignedOut, show],
  );

  // Only a choice made in this sign-in is renewed, without asking again (the token can change).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await deps.chosenFor(token))) return show({ kind: "off" });
      if (!cancelled) await register(await deps.current(), true);
    })();
    return () => {
      cancelled = true;
    };
  }, [deps, token, register, show]);

  const turnOn = async () => {
    setState({ kind: "busy" });
    await register(await deps.ask(), false);
  };

  const turnOff = async () => {
    setState({ kind: "busy" });
    const r = await deps.forget(token);
    if (r.kind === "signedOut") return onSignedOut();
    if (r.kind === "ok" || r.kind === "off") {
      await deps.remember(null);
      return show({ kind: "off" });
    }
    show({ kind: "trouble", text: "We couldn't turn notifications off just now. Try again in a moment." });
  };

  if (state.kind === "checking") return null;
  return (
    <Card>
      {state.kind === "on" ? (
        <>
          <Body testID="notifications-on">Notifications are on for this phone.</Body>
          <Body muted>{WHAT_YOU_GET}</Body>
          <Button label="Turn off notifications" kind="secondary" onPress={() => void turnOff()} />
        </>
      ) : state.kind === "denied" ? (
        <>
          <Body testID="notifications-denied">{"Notifications are off in your phone's settings. Turn them on there for Rams @Elec, then try again."}</Body>
          <Button label="Open settings" kind="secondary" onPress={deps.openSettings} />
          <Button label="Try again" kind="secondary" onPress={() => void turnOn()} />
        </>
      ) : state.kind === "notAvailable" ? (
        <Body testID="notifications-unavailable" muted>
          Notifications are not available yet. Your documents are always here.
        </Body>
      ) : (
        <>
          <Body>{WHAT_YOU_GET}</Body>
          {state.kind === "trouble" ? <Body testID="notifications-trouble">{state.text}</Body> : null}
          <Button
            label="Turn on notifications"
            kind="secondary"
            busy={state.kind === "busy"}
            disabled={state.kind === "busy"}
            onPress={() => void turnOn()}
          />
        </>
      )}
    </Card>
  );
}
