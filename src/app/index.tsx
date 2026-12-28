import { useRouter } from "expo-router";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, Button, Card, Heading, Logo, PhoneButton, styles as ui } from "../components/ui";
import { colours } from "../constants/brand";
import { AREAS, EMAIL, HOURS_LINES, PHONE_HREF, WHAT_WE_DO } from "../constants/company";
import { SERVICES } from "../constants/services";
import { demoEnabled } from "../demo/demoDeps";

/**
 * Opening the app without a link: how a payment link arrives, a way to request a call-out
 * (decision 0007), and who the company is. No store badges, no prices, no promises.
 */
export default function Home() {
  const router = useRouter();
  return (
    <HomeScreen
      showDemo={demoEnabled(typeof __DEV__ !== "undefined" && __DEV__)}
      onDemo={() => router.push("/demo")}
      onRequest={() => router.push("/request")}
      onAccount={() => router.push("/account")}
    />
  );
}

/**
 * `showDemo` is true only in development and Expo Go builds. A store build never shows the demo
 * button, and its /demo address sends people home (src/app/demo.tsx).
 */
export function HomeScreen({
  showDemo,
  onDemo,
  onRequest,
  onAccount,
}: {
  showDemo: boolean;
  onDemo: () => void;
  onRequest: () => void;
  onAccount: () => void;
}) {
  return (
    <SafeAreaView style={home.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={home.content}>
        <Logo />
        <Heading>Rams @Elec</Heading>
        <Body muted>{WHAT_WE_DO}</Body>

        {showDemo ? (
          <Card>
            <Text style={[ui.body, ui.strong]}>Test build only</Text>
            <Body muted>Try every payment screen with invented data. Nothing is charged or contacted.</Body>
            <Button label="Try the demo" hint="Opens the demo payment screens" onPress={onDemo} testID="try-demo" />
          </Card>
        ) : null}

        <Card tone="gold">
          <Text style={[ui.body, ui.strong]} accessibilityRole="header">
            Paying a call-out fee
          </Text>
          <Body>
            When you phone us for work, we send you a link by SMS. Tap it, and it opens here to show the amount and let you
            pay.
          </Body>
          <Body muted>We never ask for card details by phone or SMS.</Body>
        </Card>

        <Card>
          <Text style={[ui.body, ui.strong]} accessibilityRole="header">
            Need us to come out?
          </Text>
          <Body>Tell us what is wrong and where, and we will contact you to arrange a visit.</Body>
          <Button label="Request a call-out" hint="Opens a short form" onPress={onRequest} testID="request-callout" />
        </Card>

        <Card>
          <Text style={[ui.body, ui.strong]} accessibilityRole="header">
            Already our customer?
          </Text>
          <Body>Sign in with a code by SMS to the number we have for you.</Body>
          <Button label="Your account" kind="secondary" hint="Opens sign-in" onPress={onAccount} testID="your-account" />
        </Card>

        <PhoneButton onPress={() => void Linking.openURL(PHONE_HREF).catch(() => undefined)} />
        <Body muted>Email: {EMAIL}</Body>

        <Card>
          <Text style={[ui.body, ui.strong]} accessibilityRole="header">
            Hours
          </Text>
          {HOURS_LINES.map((line) => (
            <View key={line.days} style={ui.row}>
              <Body>{line.days}</Body>
              <Body muted>{line.time}</Body>
            </View>
          ))}
          <Body muted>We work in {AREAS}.</Body>
        </Card>

        <Text style={[ui.body, ui.strong, ui.gold]} accessibilityRole="header">
          What we do
        </Text>
        {SERVICES.map((s) => (
          <Card key={s.id}>
            <Text style={[ui.body, ui.strong]}>{s.title}</Text>
            <Body muted>{s.summary}</Body>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const home = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colours.ground },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
});
