import { StyleSheet, View } from "react-native";
import { AccountScreen } from "../components/AccountScreen";
import { DocumentsList } from "../components/DocumentsList";
import { NotificationsCard } from "../components/NotificationsCard";
import { realAccountDeps, realDocumentsDeps, realNotificationsDeps } from "../lib/deps";

/** "Your account" (decisions 0008, 0009 and 0010): reached from the start screen or a tapped notice. Not an app link. */
export default function AccountRoute() {
  return (
    <AccountScreen
      deps={realAccountDeps}
      signedIn={(token, onSignedOut) => (
        <View style={s.stack}>
          <NotificationsCard token={token} deps={realNotificationsDeps} onSignedOut={onSignedOut} />
          <DocumentsList token={token} deps={realDocumentsDeps} onSignedOut={onSignedOut} />
        </View>
      )}
    />
  );
}

const s = StyleSheet.create({ stack: { gap: 16 } });
