import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colours } from "../constants/brand";
import type { CodeResult, Me, MeResult, SignInResult } from "../lib/accountApi";
import type { SessionStore } from "../lib/session";
import { Body, Button, Card, Heading, Logo, Notice, PhoneButton, styles as ui } from "./ui";

/**
 * Signing in with a code by SMS (decision 0008), and who is signed in. Its outside world comes in as
 * AccountDeps, so tests drive every answer the contract lists. The only thing kept on the phone is the
 * session token, in secure storage (rule 6); the name is read from the server each time.
 *
 * `signedIn` is what the signed-in part shows below the name: the documents list (decision 0009). It is
 * handed the token, and a function to call when the server says the session has ended.
 */
export interface AccountDeps {
  store: SessionStore;
  requestCode: (phone: string) => Promise<CodeResult>;
  signIn: (phone: string, code: string) => Promise<SignInResult>;
  readMe: (token: string) => Promise<MeResult>;
  signOut: (token: string) => Promise<void>;
  openPhone: () => void;
  now: () => number;
}

type Phase =
  | { kind: "checking" }
  | { kind: "phone"; note?: string }
  | { kind: "code"; resendAt: number }
  | { kind: "signedIn"; me: Me; token: string }
  | { kind: "off" }
  | { kind: "unreachable"; retry: "session" | "none" };

export function AccountScreen({
  deps,
  signedIn,
}: {
  deps: AccountDeps;
  signedIn?: (token: string, onSignedOut: () => void) => ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const show = useCallback((next: Phase) => {
    if (alive.current) setPhase(next);
  }, []);

  /** Reads the stored session and asks the server who it is. */
  const check = useCallback(async () => {
    const token = await deps.store.get();
    if (!token) return show({ kind: "phone" });
    const r = await deps.readMe(token);
    switch (r.kind) {
      case "ok":
        return show({ kind: "signedIn", me: r.me, token });
      case "signedOut":
        await deps.store.clear();
        return show({ kind: "phone", note: "You were signed out. Sign in again with a code by SMS." });
      case "off":
        return show({ kind: "off" });
      default:
        // Keep the token: the server may only be down for a moment.
        return show({ kind: "unreachable", retry: "session" });
    }
  }, [deps, show]);

  // Once, when the screen opens.
  useEffect(() => {
    void check();
  }, [check]);

  async function askForCode() {
    setProblem(null);
    if (phase.kind === "code" && deps.now() < phase.resendAt) {
      const wait = Math.ceil((phase.resendAt - deps.now()) / 1000);
      return setProblem(`You can ask for a new code in ${wait} seconds.`);
    }
    setBusy(true);
    const r = await deps.requestCode(phone);
    setBusy(false);
    switch (r.kind) {
      case "asked":
        setCode("");
        return setPhase({ kind: "code", resendAt: deps.now() + r.resendAfterSeconds * 1000 });
      case "invalid":
        return setProblem(r.message);
      case "rateLimited":
        return setProblem(`Too many tries. Wait ${r.retryAfterSeconds} seconds, or phone us.`);
      case "off":
        return setPhase({ kind: "off" });
      default:
        return setPhase({ kind: "unreachable", retry: "none" });
    }
  }

  async function submitCode() {
    setProblem(null);
    setBusy(true);
    const r = await deps.signIn(phone, code);
    setBusy(false);
    switch (r.kind) {
      case "signedIn":
        await deps.store.set(r.token);
        setCode("");
        return setPhase({ kind: "signedIn", me: r.me, token: r.token });
      case "refused":
        return setProblem(r.message);
      case "invalid":
        return setProblem(r.errors.code ?? r.errors.phone ?? "Check the code and the number.");
      case "rateLimited":
        return setProblem(`Too many tries. Wait ${r.retryAfterSeconds} seconds, or phone us.`);
      case "off":
        return setPhase({ kind: "off" });
      default:
        return setPhase({ kind: "unreachable", retry: "none" });
    }
  }

  /** The server said 401 somewhere below: forget the token, as on opening. */
  const endedElsewhere = useCallback(() => {
    void deps.store.clear().then(() => setPhase({ kind: "phone", note: "You were signed out. Sign in again with a code by SMS." }));
  }, [deps]);

  async function leave() {
    if (phase.kind !== "signedIn") return;
    setBusy(true);
    await deps.signOut(phase.token);
    await deps.store.clear();
    setBusy(false);
    setPhone("");
    setPhase({ kind: "phone", note: "You are signed out." });
  }

  return (
    <SafeAreaView style={s.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Logo />
        <Heading>Your account</Heading>

        {phase.kind === "checking" ? <Body muted>Checking…</Body> : null}

        {phase.kind === "off" ? (
          <Notice testID="accounts-off">
            <Body>Signing in is not available yet. You can still pay from a link we send, or phone us.</Body>
            <PhoneButton onPress={deps.openPhone} />
          </Notice>
        ) : null}

        {phase.kind === "unreachable" ? (
          <Notice tone="danger" testID="unreachable">
            <Text style={[ui.body, ui.strong]}>{"We can't reach our system"}</Text>
            <Body>Try again in a moment, or phone us.</Body>
            <Button
              label="Try again"
              kind="secondary"
              onPress={() => {
                if (phase.retry === "none") return setPhase({ kind: "phone" });
                setPhase({ kind: "checking" });
                void check();
              }}
            />
            <PhoneButton onPress={deps.openPhone} />
          </Notice>
        ) : null}

        {phase.kind === "phone" ? (
          <>
            {phase.note ? (
              <Notice testID="note">
                <Body>{phase.note}</Body>
              </Notice>
            ) : null}
            <Body muted>
              If you are already our customer, sign in with the phone number we have for you. We send a code to it by SMS.
            </Body>
            <View style={s.field}>
              <Text style={[ui.body, ui.strong]}>Phone number</Text>
              <TextInput
                style={ui.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={30}
                accessibilityLabel="Phone number"
              />
            </View>
            {problem ? <Problem text={problem} /> : null}
            <Button label="Send me a code" onPress={() => void askForCode()} busy={busy} testID="send-code" />
            <Body muted>Not our customer yet? Request a call-out from the start screen, or phone us.</Body>
          </>
        ) : null}

        {phase.kind === "code" ? (
          <>
            <Body>If that number is on our records, a 6-digit code is on its way by SMS. It works for 10 minutes.</Body>
            <Card tone="gold">
              <Body>We will never phone or message you to ask for this code. Never read it out to anyone.</Body>
            </Card>
            <View style={s.field}>
              <Text style={[ui.body, ui.strong]}>Code from the SMS</Text>
              <TextInput
                style={[ui.input, s.code]}
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
                keyboardType="number-pad"
                autoComplete="sms-otp"
                textContentType="oneTimeCode"
                maxLength={6}
                accessibilityLabel="Code from the SMS"
              />
            </View>
            {problem ? <Problem text={problem} /> : null}
            <Button label="Sign in" onPress={() => void submitCode()} busy={busy} disabled={code.length !== 6} testID="sign-in" />
            <Button label="Send a new code" kind="secondary" onPress={() => void askForCode()} testID="resend" />
            <Button label="Use another number" kind="secondary" onPress={() => setPhase({ kind: "phone" })} />
          </>
        ) : null}

        {phase.kind === "signedIn" ? (
          <>
            <Card>
              <Text style={[ui.body, ui.strong]} testID="signed-in-name">
                {phase.me.name}
              </Text>
              {phase.me.phoneEnding ? <Body muted>Signed in with the number ending {phase.me.phoneEnding}</Body> : null}
            </Card>
            {signedIn ? signedIn(phase.token, endedElsewhere) : null}
            <Button label="Sign out" kind="secondary" onPress={() => void leave()} busy={busy} testID="sign-out" />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <Notice tone="danger" testID="problem">
      <Text style={ui.fieldError}>{text}</Text>
    </Notice>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colours.ground },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  field: { gap: 6 },
  code: { fontSize: 24, letterSpacing: 6 },
});
