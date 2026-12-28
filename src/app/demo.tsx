import { Link, Redirect, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PayScreen } from "../components/PayScreen";
import { Body, Heading } from "../components/ui";
import { colours } from "../constants/brand";
import { DEMO_STATES, type DemoState, demoDeps, demoEnabled } from "../demo/demoDeps";

/**
 * /demo and /demo?state=… : every payment screen with invented data, for store screenshots
 * (docs/store/screenshots.md). Development builds only; a release sends this address home.
 */
export default function Demo() {
  const { state } = useLocalSearchParams<{ state?: string }>();
  if (!demoEnabled(typeof __DEV__ !== "undefined" && __DEV__)) return <Redirect href="/" />;
  if (DEMO_STATES.includes(state as DemoState)) {
    const s = state as DemoState;
    return <PayScreen key={s} token={"D".repeat(32)} deps={demoDeps(s)} />;
  }
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Heading>Demo screens</Heading>
        <Body muted>Invented data. Nothing here takes a payment or calls anyone.</Body>
        {DEMO_STATES.map((s) => (
          <Link key={s} href={{ pathname: "/demo", params: { state: s } }} style={styles.link} accessibilityRole="link">
            {s}
          </Link>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colours.ground },
  content: { padding: 20, gap: 12 },
  link: { color: colours.gold, fontSize: 18, paddingVertical: 10 },
});
