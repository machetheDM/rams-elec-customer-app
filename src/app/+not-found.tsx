import { Link } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, Heading, Logo, Notice } from "../components/ui";
import { colours } from "../constants/brand";

/** Any address other than /pay. The app claims only /pay, so this is a mistyped or foreign link. */
export default function NotFound() {
  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Logo />
        <Heading>This isn’t one of our links</Heading>
        <Notice tone="danger">
          <Body>Our payment links start with api.ramsatelec.co.za/pay. If you weren’t expecting a link from us, don’t pay it.</Body>
        </Notice>
        <Link href="/" style={s.link} accessibilityRole="link">
          Go to the start
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colours.ground },
  content: { padding: 20, gap: 16 },
  link: { color: colours.gold, fontSize: 17, paddingVertical: 12 },
});
