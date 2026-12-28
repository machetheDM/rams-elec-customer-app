import { RequestScreen } from "../components/RequestScreen";
import { realRequestDeps } from "../lib/deps";

/**
 * "Request a call-out" (decision 0007): reached from the start screen only. It is not an app link, so
 * no address on the web opens it.
 */
export default function RequestRoute() {
  return <RequestScreen deps={realRequestDeps} />;
}
