import type { ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colours, fonts } from "../constants/brand";
import { PHONE_DISPLAY } from "../constants/company";

/**
 * Shared pieces. Text keeps the system's font scaling (no allowFontScaling={false} anywhere), boxes
 * have minimum heights rather than fixed ones so large text grows them, and every control has a
 * role and a label for screen readers.
 */

export function Logo() {
  return (
    <Image
      source={require("../../assets/brand/re-logo.png")}
      style={styles.logo}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel="Rams @Elec"
    />
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <Text style={styles.heading} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function Body({ children, muted, testID }: { children: ReactNode; muted?: boolean; testID?: string }) {
  return (
    <Text style={[styles.body, muted && styles.muted]} testID={testID}>
      {children}
    </Text>
  );
}

export function Card({ children, tone }: { children: ReactNode; tone?: "danger" | "gold" }) {
  return <View style={[styles.card, tone === "danger" && styles.cardDanger, tone === "gold" && styles.cardGold]}>{children}</View>;
}

/** A message whose arrival a screen reader should announce. */
export function Notice({ children, tone, testID }: { children: ReactNode; tone?: "danger" | "gold"; testID?: string }) {
  return (
    <View
      style={[styles.card, tone === "danger" && styles.cardDanger, tone === "gold" && styles.cardGold]}
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      {children}
    </View>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  hint?: string;
  kind?: "primary" | "secondary";
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}

export function Button({ label, onPress, hint, kind = "primary", disabled, busy, testID }: ButtonProps) {
  const primary = kind === "primary";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.primary : styles.secondary,
        (disabled || busy) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {busy ? <ActivityIndicator color={primary ? colours.onGold : colours.gold} /> : null}
      <Text style={[styles.buttonText, primary ? styles.primaryText : styles.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

export function PhoneButton({ onPress, label = `Phone us: ${PHONE_DISPLAY}` }: { onPress: () => void; label?: string }) {
  return <Button kind="secondary" label={label} hint="Opens your phone app to call Rams @Elec" onPress={onPress} testID="phone-us" />;
}

export const styles = StyleSheet.create({
  logo: { width: 120, height: 78, alignSelf: "flex-start", marginBottom: 8 },
  heading: { color: colours.text, fontFamily: fonts.heading, fontSize: 26, lineHeight: 32, marginBottom: 4 },
  body: { color: colours.text, fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  muted: { color: colours.secondary },
  strong: { fontFamily: fonts.bodyStrong },
  gold: { color: colours.gold },
  amount: { color: colours.gold, fontFamily: fonts.heading, fontSize: 40, lineHeight: 48 },
  card: {
    backgroundColor: colours.card,
    borderRadius: 12,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: colours.border,
  },
  cardDanger: { borderColor: colours.danger, borderLeftWidth: 6 },
  cardGold: { borderColor: colours.gold, borderLeftWidth: 6 },
  button: {
    minHeight: 52,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  primary: { backgroundColor: colours.gold },
  secondary: { borderWidth: 2, borderColor: colours.gold, backgroundColor: "transparent" },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
  buttonText: { fontFamily: fonts.bodyStrong, fontSize: 17, lineHeight: 22, textAlign: "center", flexShrink: 1 },
  primaryText: { color: colours.onGold },
  secondaryText: { color: colours.gold },
  input: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colours.secondary,
    color: colours.text,
    backgroundColor: colours.ground,
    paddingHorizontal: 12,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  fieldError: { color: colours.text, fontFamily: fonts.bodyStrong, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
});
