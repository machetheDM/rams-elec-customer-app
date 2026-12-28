import { useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colours, fonts } from "../constants/brand";
import { PHONE_DISPLAY } from "../constants/company";
import { CONSENT_TEXT, CONSENT_VERSION, CONTACT_LABELS, SERVICE_CHOICES } from "../constants/enquiry";
import {
  CONTACT_CHOICES,
  EMPTY_DRAFT,
  toBody,
  validateDraft,
  type EnquiryBody,
  type EnquiryDraft,
  type EnquiryResult,
} from "../lib/enquiryApi";
import { Body, Button, Card, Heading, Logo, Notice, PhoneButton, styles as ui } from "./ui";

/**
 * "Request a call-out": the website's enquiry form, in the app (decision 0007). Its outside world
 * comes in as RequestDeps so tests drive every answer the contract lists. Nothing typed here is saved
 * on the phone (rule 6); leaving the screen forgets it.
 */
export interface RequestDeps {
  submit: (body: EnquiryBody) => Promise<EnquiryResult>;
  newKey: () => string;
  openPhone: () => void;
}

type Phase =
  | { kind: "editing" }
  | { kind: "sending" }
  | { kind: "sent"; reference: string | null }
  | { kind: "trouble"; title: string; text: string };

const FIELD_ORDER = ["name", "phone", "email", "area", "serviceType", "message", "preferredContact", "consent"] as const;

export function RequestScreen({ deps }: { deps: RequestDeps }) {
  const [draft, setDraft] = useState<EnquiryDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phase, setPhase] = useState<Phase>({ kind: "editing" });
  // One key per form opened, the same on every retry, so a double press or a retry after no answer
  // can never make two requests (contract, idempotencyKey).
  const key = useRef<string | null>(null);
  if (key.current === null) key.current = deps.newKey();

  const set = <K extends keyof EnquiryDraft>(field: K, value: EnquiryDraft[K]) => {
    setDraft((d) => ({ ...d, [field]: value }));
    if (errors[field]) setErrors(({ [field]: _gone, ...rest }) => rest);
  };

  async function send() {
    const found = validateDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setPhase({ kind: "trouble", title: "Check the form", text: "Some answers need a change. Each one is marked below." });
      return;
    }
    setPhase({ kind: "sending" });
    const result = await deps.submit(toBody(draft, key.current!, CONSENT_VERSION));
    switch (result.kind) {
      case "sent":
        setPhase({ kind: "sent", reference: result.reference });
        return;
      case "invalid": {
        const fromServer: Record<string, string> = {};
        for (const [field, messages] of Object.entries(result.errors)) if (messages[0]) fromServer[field] = messages[0];
        setErrors(fromServer);
        const known = Object.keys(fromServer).some((f) => (FIELD_ORDER as readonly string[]).includes(f));
        setPhase({
          kind: "trouble",
          title: "Check the form",
          text: known ? "Some answers need a change. Each one is marked below." : `We could not send this from the app. Please phone us on ${PHONE_DISPLAY}.`,
        });
        return;
      }
      case "rateLimited":
        setPhase({
          kind: "trouble",
          title: "Too many requests",
          text: `Too many requests came from this connection. Wait ${result.retryAfterSeconds} seconds and send again, or phone us.`,
        });
        return;
      case "botCheck":
      case "notFound":
      case "tooLarge":
        setPhase({ kind: "trouble", title: "Please phone us", text: "We can't take requests from the app just now. Your request was not sent." });
        return;
      default:
        // No answer: it may or may not have arrived. Sending again is safe, because the key is the same.
        setPhase({
          kind: "trouble",
          title: "We can't reach our system",
          text: "We can't tell whether your request arrived. Phone us, or send it again: it will not be sent twice.",
        });
    }
  }

  if (phase.kind === "sent") {
    return (
      <SafeAreaView style={s.safe} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={s.content}>
          <Logo />
          <Notice tone="gold" testID="request-sent">
            <Text style={[ui.body, ui.strong]} accessibilityRole="header">
              Request sent
            </Text>
            {phase.reference ? (
              <Body>
                Your reference is <Text style={ui.strong}>{phase.reference}</Text>. Quote it if you phone us.
              </Body>
            ) : null}
            <Body>We will contact you the way you asked. If it is an emergency, phone us now.</Body>
          </Notice>
          <PhoneButton onPress={deps.openPhone} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const busy = phase.kind === "sending";
  return (
    <SafeAreaView style={s.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Logo />
        <Heading>Request a call-out</Heading>
        <Body muted>Tell us what is wrong and where. We will contact you to arrange a visit. Nothing is charged here.</Body>
        <Card tone="gold">
          <Text style={[ui.body, ui.strong]}>An emergency?</Text>
          <Body>Phone us instead: it is quicker.</Body>
          <PhoneButton onPress={deps.openPhone} />
        </Card>

        {phase.kind === "trouble" ? (
          <Notice tone="danger" testID="request-trouble">
            <Text style={[ui.body, ui.strong]}>{phase.title}</Text>
            <Body>{phase.text}</Body>
          </Notice>
        ) : null}

        <Field id="name" label="Your name" error={errors.name}>
          <TextInput
            style={ui.input}
            value={draft.name}
            onChangeText={(v) => set("name", v)}
            autoComplete="name"
            textContentType="name"
            maxLength={100}
            accessibilityLabel="Your name"
          />
        </Field>
        <Field id="phone" label="Phone number" error={errors.phone}>
          <TextInput
            style={ui.input}
            value={draft.phone}
            onChangeText={(v) => set("phone", v)}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            maxLength={30}
            accessibilityLabel="Phone number"
          />
        </Field>
        <Field id="email" label="Email (optional)" error={errors.email}>
          <TextInput
            style={ui.input}
            value={draft.email}
            onChangeText={(v) => set("email", v)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            maxLength={254}
            accessibilityLabel="Email, optional"
          />
        </Field>
        <Field id="area" label="Suburb or town" error={errors.area}>
          <TextInput
            style={ui.input}
            value={draft.area}
            onChangeText={(v) => set("area", v)}
            maxLength={100}
            accessibilityLabel="Suburb or town"
          />
        </Field>

        <Field id="serviceType" label="What kind of work?" error={errors.serviceType}>
          <View accessibilityRole="radiogroup" style={s.choices}>
            {SERVICE_CHOICES.map((c) => (
              <Choice key={c.value} label={c.label} selected={draft.serviceType === c.value} onPress={() => set("serviceType", c.value)} />
            ))}
          </View>
        </Field>

        <Field id="message" label="What is wrong, or what do you need?" error={errors.message}>
          <TextInput
            style={[ui.input, s.multiline]}
            value={draft.message}
            onChangeText={(v) => set("message", v)}
            multiline
            maxLength={2000}
            textAlignVertical="top"
            accessibilityLabel="What is wrong, or what do you need?"
          />
        </Field>

        <Field id="preferredContact" label="How should we contact you?" error={errors.preferredContact}>
          <View accessibilityRole="radiogroup" style={s.choices}>
            {CONTACT_CHOICES.map((c) => (
              <Choice key={c} label={CONTACT_LABELS[c]} selected={draft.preferredContact === c} onPress={() => set("preferredContact", c)} />
            ))}
          </View>
        </Field>

        <Pressable
          onPress={() => set("consent", !draft.consent)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: draft.consent }}
          accessibilityLabel={CONSENT_TEXT}
          style={s.consent}
          testID="consent"
        >
          <View style={[s.box, draft.consent && s.boxOn]}>
            {draft.consent ? <Text style={s.tick}>✓</Text> : null}
          </View>
          <Text style={[ui.body, s.consentText]}>{CONSENT_TEXT}</Text>
        </Pressable>
        {errors.consent ? <Text style={ui.fieldError}>{errors.consent}</Text> : null}

        <Button label="Send request" hint="Sends your request to Rams @Elec" onPress={() => void send()} busy={busy} testID="send-request" />
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <View style={s.field} testID={`field-${id}`}>
      <Text style={[ui.body, ui.strong]}>{label}</Text>
      {children}
      {error ? (
        <Text style={ui.fieldError} accessibilityLiveRegion="polite" testID={`error-${id}`}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={label}
      style={[s.choice, selected && s.choiceOn]}
    >
      <Text style={[s.choiceText, selected && s.choiceTextOn]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colours.ground },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  field: { gap: 6 },
  multiline: { minHeight: 120, paddingTop: 12 },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colours.secondary,
  },
  choiceOn: { backgroundColor: colours.gold, borderColor: colours.gold },
  choiceText: { color: colours.text, fontFamily: fonts.body, fontSize: 16 },
  choiceTextOn: { color: colours.onGold, fontFamily: fonts.bodyStrong },
  consent: { flexDirection: "row", gap: 12, alignItems: "flex-start", minHeight: 44 },
  consentText: { flex: 1 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colours.gold,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  boxOn: { backgroundColor: colours.gold },
  tick: { color: colours.onGold, fontFamily: fonts.bodyStrong, fontSize: 18 },
});
