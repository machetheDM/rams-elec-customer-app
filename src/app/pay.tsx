import { useLocalSearchParams } from "expo-router";
import { PayScreen } from "../components/PayScreen";
import { realDeps } from "../lib/deps";
import { tokenFromParam } from "../lib/token";

/**
 * https://api.ramsatelec.co.za/pay?token=… opens here when the app is installed (Android App Link,
 * iPhone Universal Link; decision 0001). A token that is not the server's shape is never sent.
 * Keyed by the token, so a second link starts a clean screen.
 */
export default function PayRoute() {
  const { token } = useLocalSearchParams<{ token?: string | string[] }>();
  const valid = tokenFromParam(token);
  return <PayScreen key={valid ?? "none"} token={valid} deps={realDeps} />;
}
