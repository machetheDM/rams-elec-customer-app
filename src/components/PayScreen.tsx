import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colours } from "../constants/brand";
import { PHONE_DISPLAY } from "../constants/company";
import type { AppConfig } from "../lib/config";
import { isAllowedCheckoutUrl } from "../lib/checkoutUrl";
import { formatRand, spokenRand } from "../lib/money";
import type { CheckoutBody, CheckoutResult, PayRequest, ReadResult } from "../lib/payApi";
import { pollUntilSettled } from "../lib/poll";
import { Body, Button, Card, Heading, Logo, Notice, PhoneButton, styles as ui } from "./ui";

/**
 * The payment screen. Everything it touches from outside (the network, the browser sheet, the
 * clock) comes in as `deps`, so the tests drive every state the contract describes.
 *
 * The one rule this screen is built around: it says "paid" only when the server's own answer says
 * `status: "paid"` (rule 1). Returning from the gateway only starts a re-read.
 */

export interface PayDeps {
  config: AppConfig;
  read: (token: string) => Promise<ReadResult>;
  checkout: (token: string, body: CheckoutBody) => Promise<CheckoutResult>;
  /** Opens the gateway in the system browser sheet. Resolves "closed" when the customer is back (iPhone), or "opened" (Android). */
  openCheckout: (url: string) => Promise<"closed" | "opened" | "failed">;
  /** Calls back when the app returns to the foreground. Returns an unsubscribe. */
  onForeground: (callback: () => void) => () => void;
  openPhone: () => void;
  openReceipt: (url: string) => void;
  newKey: () => string;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
}

type View_ =
  | { v: "loading" }
  | { v: "badLink" }
  | { v: "gone" }
  | { v: "unavailable" }
  | { v: "request"; req: PayRequest; notice?: string }
  | { v: "starting"; req: PayRequest }
  | { v: "checkoutError"; req: PayRequest; reason: "gatewayDown" | "unavailable" | "unsafe"; message?: string }
  | { v: "away"; req: PayRequest }
  | { v: "confirming"; req: PayRequest }
  | { v: "notConfirmed"; req: PayRequest };

const MAX_RATE_LIMIT_WAITS = 3;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-ZA", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Africa/Johannesburg",
    });
  } catch {
    return iso;
  }
}

export function PayScreen({ token, deps }: { token: string | null; deps: PayDeps }) {
  const [view, setView] = useState<View_>(token ? { v: "loading" } : { v: "badLink" });
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [secondTryConfirmed, setSecondTryConfirmed] = useState(false);
  const keyRef = useRef<string | null>(null);
  const alive = useRef(true);
  const awayUnsubscribe = useRef<(() => void) | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      awayUnsubscribe.current?.();
    };
  }, []);

  const show = useCallback((next: View_) => {
    if (alive.current) setView(next);
  }, []);

  /** Reads the request, waiting out a 429 a few times. */
  const load = useCallback(
    async (notice?: string) => {
      if (!token) return;
      const d = deps;
      for (let attempt = 0; ; attempt++) {
        const result = await d.read(token);
        if (result.kind === "rateLimited" && attempt < MAX_RATE_LIMIT_WAITS) {
          await d.sleep(result.retryAfterSeconds * 1000);
          continue;
        }
        if (result.kind === "ok") show({ v: "request", req: result.request, notice });
        else if (result.kind === "notFound") show({ v: "gone" });
        else show({ v: "unavailable" });
        return;
      }
    },
    [deps, show, token],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Tell screen-reader users when the screen's meaning changes, in the same words the screen shows.
  useEffect(() => {
    const said = announcement(view);
    if (said) AccessibilityInfo.announceForAccessibility(said);
  }, [view]);

  const confirm = useCallback(
    async (req: PayRequest) => {
      if (!token) return;
      awayUnsubscribe.current?.();
      awayUnsubscribe.current = null;
      show({ v: "confirming", req });
      const d = deps;
      const outcome = await pollUntilSettled({
        read: () => d.read(token),
        sleep: d.sleep,
        now: d.now,
        isCancelled: () => !alive.current,
      });
      if (!outcome) return;
      if (outcome.kind === "paid" || outcome.kind === "settled") show({ v: "request", req: outcome.request });
      else if (outcome.kind === "notFound") show({ v: "gone" });
      else show({ v: "notConfirmed", req: outcome.last ?? req });
    },
    [deps, show, token],
  );

  const pay = useCallback(
    async (req: PayRequest) => {
      if (!token) return;
      const d = deps;
      const errors: Record<string, string[]> = {};
      const trimmed = email.trim();
      if (req.needsEmail && (trimmed.length === 0 || trimmed.length > 254 || !EMAIL.test(trimmed))) {
        errors.payerEmail = ["Type the email address the payment provider should send your receipt to."];
      }
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) return;

      // One key per press of Pay; the same key when the same press is retried.
      keyRef.current ??= d.newKey();
      const body: CheckoutBody = {
        idempotencyKey: keyRef.current,
        termsVersion: req.terms.version,
        channel: "app",
        ...(req.needsEmail ? { payerEmail: trimmed } : {}),
      };
      show({ v: "starting", req });

      let result: CheckoutResult;
      for (let attempt = 0; ; attempt++) {
        result = await d.checkout(token, body);
        if (result.kind === "rateLimited" && attempt < MAX_RATE_LIMIT_WAITS) {
          await d.sleep(result.retryAfterSeconds * 1000);
          continue;
        }
        break;
      }

      switch (result.kind) {
        case "started": {
          keyRef.current = null;
          if (!isAllowedCheckoutUrl(result.checkoutUrl, d.config)) {
            show({ v: "checkoutError", req, reason: "unsafe" });
            return;
          }
          show({ v: "away", req });
          // Listen before opening, so a quick return on Android is not missed.
          awayUnsubscribe.current?.();
          awayUnsubscribe.current = d.onForeground(() => void confirm(req));
          const opened = await d.openCheckout(result.checkoutUrl);
          if (opened === "closed") void confirm(req);
          else if (opened === "failed") {
            awayUnsubscribe.current?.();
            awayUnsubscribe.current = null;
            show({ v: "checkoutError", req, reason: "unavailable" });
          }
          return;
        }
        case "invalid":
          keyRef.current = null;
          setFieldErrors(result.errors);
          show({ v: "request", req });
          return;
        case "notFound":
          keyRef.current = null;
          show({ v: "gone" });
          return;
        case "conflict":
          keyRef.current = null;
          setSecondTryConfirmed(false);
          await load(result.message);
          return;
        case "tooLarge":
          keyRef.current = null;
          show({ v: "checkoutError", req, reason: "unavailable" });
          return;
        case "gatewayDown":
          show({ v: "checkoutError", req, reason: "gatewayDown", message: result.message });
          return;
        default:
          // "unavailable", or still rate-limited after waiting: keep the key, so "Try again" is a retry.
          show({ v: "checkoutError", req, reason: "unavailable" });
      }
    },
    [confirm, deps, email, load, show, token],
  );

  const phone = <PhoneButton onPress={() => deps.openPhone()} />;

  return (
    <SafeAreaView style={screen.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={screen.content} keyboardShouldPersistTaps="handled">
        <Logo />
        {renderBody()}
      </ScrollView>
    </SafeAreaView>
  );

  function renderBody() {
    switch (view.v) {
      case "loading":
        return (
          <View accessibilityState={{ busy: true }} accessibilityLabel="Loading your payment" testID="loading">
            <Heading>Pay your call-out fee</Heading>
            <Body muted>Loading…</Body>
          </View>
        );
      case "badLink":
        return (
          <>
            <Heading>This link isn’t complete</Heading>
            <Notice tone="danger" testID="bad-link">
              <Body>Please open the link exactly as it came in our SMS, or phone us.</Body>
            </Notice>
            {phone}
          </>
        );
      case "gone":
        return <NoLongerValid phone={phone} />;
      case "unavailable":
        return (
          <>
            <Heading>We can’t reach our system</Heading>
            <Notice tone="danger" testID="unavailable">
              <Body>We can’t reach our system right now. Please phone us.</Body>
            </Notice>
            {phone}
            <Button kind="secondary" label="Try again" onPress={() => { show({ v: "loading" }); void load(); }} testID="retry-read" />
          </>
        );
      case "starting":
        return (
          <>
            <Summary req={view.req} />
            <Button label="Opening the payment page…" onPress={() => undefined} busy testID="starting" />
          </>
        );
      case "away":
        return (
          <>
            <Summary req={view.req} />
            <Notice tone="gold" testID="away">
              <Body>Finish paying on the payment provider’s page. When you come back here, we’ll check with our system.</Body>
            </Notice>
            <Button label="I’ve finished on the payment page" onPress={() => void confirm(view.req)} testID="back-from-gateway" />
            {phone}
          </>
        );
      case "confirming":
        return (
          <>
            <Summary req={view.req} />
            <Notice tone="gold" testID="confirming">
              <Body>Checking with our system that your payment arrived. This can take up to two minutes.</Body>
              <Body muted>Please don’t pay again while we check.</Body>
            </Notice>
          </>
        );
      case "notConfirmed":
        return (
          <>
            <Summary req={view.req} />
            <Notice tone="danger" testID="not-confirmed">
              <Body>
                We have not had confirmation yet. If money left your account, do not pay again. Phone us and quote{" "}
                <Text style={ui.strong}>{view.req.reference}</Text>.
              </Body>
            </Notice>
            {phone}
            <Button kind="secondary" label="Check again" onPress={() => void confirm(view.req)} testID="check-again" />
          </>
        );
      case "checkoutError":
        return (
          <>
            <Summary req={view.req} />
            <Notice tone="danger" testID={`checkout-${view.reason}`}>
              {view.reason === "gatewayDown" ? (
                <Body>The payment provider did not answer. No payment was started. Please try again, or phone us.</Body>
              ) : view.reason === "unsafe" ? (
                <Body>We couldn’t open the payment page safely, so we stopped. No card details were asked for. Please phone us.</Body>
              ) : (
                <Body>We can’t reach our system right now. Please phone us, and quote {view.req.reference}.</Body>
              )}
            </Notice>
            {phone}
            {view.reason !== "unsafe" ? (
              <Button kind="secondary" label="Try again" onPress={() => void pay(view.req)} testID="retry-pay" />
            ) : null}
          </>
        );
      case "request":
        return renderRequest(view.req, view.notice);
    }
  }

  function renderRequest(req: PayRequest, notice?: string) {
    const top = notice ? (
      <Notice tone="gold" testID="server-notice">
        <Body>{notice}</Body>
      </Notice>
    ) : null;

    if (req.status === "paid") {
      return (
        <>
          <Heading>Paid. Thank you</Heading>
          {top}
          <Notice tone="gold" testID="paid">
            <Body>
              Our system has received your payment of{" "}
              <Text style={ui.strong} accessibilityLabel={spokenRand(req.amount) ?? undefined}>
                {formatRand(req.amount)}
              </Text>
              {req.description ? ` for: ${req.description}` : ""}.
            </Body>
            {req.paidAt ? <Body muted>Received {formatWhen(req.paidAt)}</Body> : null}
            <Body muted>Reference {req.reference}</Body>
          </Notice>
          {req.receiptUrl && req.receiptUrl.startsWith(`${deps.config.apiBase}/invoice-view?`) ? (
            <Button
              kind="secondary"
              label="View your invoice"
              hint="Opens your invoice in the browser"
              onPress={() => deps.openReceipt(req.receiptUrl as string)}
              testID="receipt"
            />
          ) : null}
          {phone}
        </>
      );
    }
    if (req.status === "expired" || req.status === "cancelled") return <NoLongerValid phone={phone} />;

    if (!req.canPay) {
      return (
        <>
          <Summary req={req} />
          {top}
          <Notice tone="danger" testID={req.confirming ? "held-confirming" : "held-review"}>
            {req.confirming ? (
              <Body>
                A payment was started on this link and we are waiting for it to be confirmed. Please don’t pay again. Phone
                us and quote <Text style={ui.strong}>{req.reference}</Text>.
              </Body>
            ) : (
              <Body>
                A payment on this link is being checked by our team. Please don’t pay again. Phone us and quote{" "}
                <Text style={ui.strong}>{req.reference}</Text>.
              </Body>
            )}
          </Notice>
          {phone}
        </>
      );
    }

    const needsSecondTry = req.confirming && !secondTryConfirmed;
    return (
      <>
        <Summary req={req} />
        {top}
        <Card>
          <Text style={[ui.body, ui.strong]} accessibilityRole="header">
            What this fee covers
          </Text>
          <Body testID="terms">{req.terms.text}</Body>
        </Card>
        {req.needsEmail ? (
          <View style={screen.field}>
            <Text style={[ui.body, ui.strong]} nativeID="email-label">
              Email for your receipt
            </Text>
            <TextInput
              style={ui.input}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              maxLength={254}
              accessibilityLabel="Email for your receipt"
              accessibilityLabelledBy="email-label"
              placeholder="you@example.com"
              placeholderTextColor={colours.secondary}
              testID="email"
            />
            <Body muted>The payment provider needs it. We don’t keep it.</Body>
          </View>
        ) : null}
        {Object.entries(fieldErrors).flatMap(([field, list]) =>
          list.map((message, i) => (
            <Text key={`${field}-${i}`} style={ui.fieldError} accessibilityLiveRegion="assertive" testID="field-error">
              {message}
            </Text>
          )),
        )}
        {needsSecondTry ? (
          <>
            <Notice tone="danger" testID="second-try-warning">
              <Body>
                A payment on this link was already started. If money left your account, do not pay again: phone us and quote{" "}
                <Text style={ui.strong}>{req.reference}</Text>.
              </Body>
            </Notice>
            <Button
              kind="secondary"
              label="No money left my account. Pay again"
              onPress={() => setSecondTryConfirmed(true)}
              testID="confirm-second-try"
            />
          </>
        ) : (
          <Button
            label={`Pay ${formatRand(req.amount) ?? ""}`}
            hint="Opens the payment provider’s secure page. Card details are typed there, not in this app."
            onPress={() => void pay(req)}
            testID="pay"
          />
        )}
        <Body muted>
          You pay on the payment provider’s own page. This app never sees your card details.
        </Body>
        {phone}
      </>
    );
  }
}

function Summary({ req }: { req: PayRequest }) {
  const amount = formatRand(req.amount);
  return (
    <>
      <Heading>Pay your call-out fee</Heading>
      <Card>
        <Body muted>{req.companyName}</Body>
        {amount ? (
          <Text style={ui.amount} accessibilityLabel={spokenRand(req.amount) ?? undefined} testID="amount">
            {amount}
          </Text>
        ) : null}
        {req.description ? <Body>{req.description}</Body> : null}
        <View style={ui.row}>
          <Body muted>Reference {req.reference}</Body>
          {req.status === "open" ? <Body muted>Link valid until {formatWhen(req.expiresAt)}</Body> : null}
        </View>
      </Card>
    </>
  );
}

function NoLongerValid({ phone }: { phone: ReactNode }) {
  return (
    <>
      <Heading>This link is no longer valid</Heading>
      <Notice tone="danger" testID="no-longer-valid">
        <Body>This link is no longer valid. Please phone us on {PHONE_DISPLAY}.</Body>
      </Notice>
      {phone}
    </>
  );
}

/** What a screen reader hears when the screen changes. */
export function announcement(view: View_): string | null {
  switch (view.v) {
    case "gone":
      return "This link is no longer valid. Please phone us.";
    case "unavailable":
      return "We can't reach our system right now. Please phone us.";
    case "confirming":
      return "Checking with our system that your payment arrived.";
    case "notConfirmed":
      return "We have not had confirmation yet. If money left your account, do not pay again.";
    case "checkoutError":
      return view.reason === "gatewayDown"
        ? "The payment provider did not answer. No payment was started."
        : "Something went wrong. Please phone us.";
    case "request":
      if (view.req.status === "paid") return "Paid. Our system has received your payment.";
      if (view.req.status !== "open") return "This link is no longer valid. Please phone us.";
      return null;
    default:
      return null;
  }
}

const screen = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colours.ground },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  field: { gap: 6 },
});
