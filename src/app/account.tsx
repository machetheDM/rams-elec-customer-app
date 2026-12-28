import { AccountScreen } from "../components/AccountScreen";
import { realAccountDeps } from "../lib/deps";

/** "Your account" (decision 0008): reached from the start screen. Not an app link. */
export default function AccountRoute() {
  return <AccountScreen deps={realAccountDeps} />;
}
