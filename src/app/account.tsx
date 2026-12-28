import { AccountScreen } from "../components/AccountScreen";
import { DocumentsList } from "../components/DocumentsList";
import { realAccountDeps, realDocumentsDeps } from "../lib/deps";

/** "Your account" (decisions 0008 and 0009): reached from the start screen. Not an app link. */
export default function AccountRoute() {
  return (
    <AccountScreen
      deps={realAccountDeps}
      signedIn={(token, onSignedOut) => <DocumentsList token={token} deps={realDocumentsDeps} onSignedOut={onSignedOut} />}
    />
  );
}
