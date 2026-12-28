import { Archivo_700Bold } from "@expo-google-fonts/archivo";
import { Inter_400Regular, Inter_600SemiBold } from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colours } from "../constants/brand";
import { showNoticesWhileOpen } from "../lib/phoneNotifications";
import { screenFor } from "../lib/pushApi";

showNoticesWhileOpen();

export default function RootLayout() {
  // The font files ship inside the app (self-hosted); nothing is fetched at run time. If loading
  // fails, the system font is used: payment must never wait on a typeface.
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_600SemiBold, Archivo_700Bold });
  // A tapped notice opens Your account, and only that: the screen comes from a fixed list (pushApi).
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const screen = screenFor(tapped?.notification.request.content.data);
    if (screen) router.push(screen);
  }, [tapped]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colours.ground } }} />
    </SafeAreaProvider>
  );
}
