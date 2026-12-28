import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  formatDay,
  invoiceLine,
  letterLine,
  type CustomerDocuments,
  type DocumentsResult,
} from "../lib/documentsApi";
import { Body, Button, Card, Notice, styles as ui } from "./ui";

/**
 * The signed-in customer's invoices, receipts and warranty letters (decision 0009). Read from the
 * server each time; nothing is kept on the phone. Each "Open" goes to the document's own page, in the
 * system browser sheet, and only when the link passed the allow-list in documentsApi.
 */
export interface DocumentsDeps {
  read: (token: string) => Promise<DocumentsResult>;
  open: (url: string) => void;
}

type State =
  | { kind: "loading" }
  | { kind: "ok"; documents: CustomerDocuments }
  | { kind: "trouble"; text: string };

export function DocumentsList({ token, deps, onSignedOut }: { token: string; deps: DocumentsDeps; onSignedOut: () => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const show = useCallback((next: State) => {
    if (alive.current) setState(next);
  }, []);

  const load = useCallback(async () => {
    const r = await deps.read(token);
    switch (r.kind) {
      case "ok":
        return show({ kind: "ok", documents: r.documents });
      case "signedOut":
        return onSignedOut();
      case "rateLimited":
        return show({ kind: "trouble", text: `Too many tries. Wait ${r.retryAfterSeconds} seconds, then try again.` });
      case "off":
        return show({ kind: "trouble", text: "Your documents are not available in the app just now. Phone us for a copy." });
      default:
        return show({ kind: "trouble", text: "We can't reach our system. Try again in a moment, or phone us for a copy." });
    }
  }, [deps, token, onSignedOut, show]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === "loading") return <Body muted>Loading your documents…</Body>;
  if (state.kind === "trouble") {
    return (
      <Notice tone="danger" testID="documents-trouble">
        <Body>{state.text}</Body>
        <Button
          label="Try again"
          kind="secondary"
          onPress={() => {
            setState({ kind: "loading" });
            void load();
          }}
        />
      </Notice>
    );
  }

  const { invoices, warrantyLetters } = state.documents;
  return (
    <View style={s.list} testID="documents">
      <Text style={[ui.body, ui.strong, ui.gold]} accessibilityRole="header">
        Invoices and receipts
      </Text>
      {invoices.length === 0 ? <Body muted>No invoices yet.</Body> : null}
      {invoices.map((i) => (
        <Card key={i.number}>
          <View style={ui.row}>
            <Text style={[ui.body, ui.strong]}>{i.number}</Text>
            <Body muted>{formatDay(i.date)}</Body>
          </View>
          <Body>{invoiceLine(i)}</Body>
          {i.hasReceipt ? <Body muted>{"The receipt is on the invoice's page."}</Body> : null}
          {i.viewUrl ? (
            <Button
              label={`Open ${i.number}`}
              kind="secondary"
              hint="Opens the invoice's page in your browser"
              onPress={() => deps.open(i.viewUrl!)}
            />
          ) : null}
        </Card>
      ))}

      <Text style={[ui.body, ui.strong, ui.gold]} accessibilityRole="header">
        Warranty letters
      </Text>
      {warrantyLetters.length === 0 ? <Body muted>No warranty letters yet.</Body> : null}
      {warrantyLetters.map((w) => (
        <Card key={w.number} tone={w.status === "in_force" ? "gold" : undefined}>
          <View style={ui.row}>
            <Text style={[ui.body, ui.strong]}>{w.number}</Text>
            {w.invoiceNumber ? <Body muted>For {w.invoiceNumber}</Body> : null}
          </View>
          <Body>{letterLine(w)}</Body>
          {w.viewUrl ? (
            <Button label={`Open ${w.number}`} kind="secondary" hint="Opens the letter's page in your browser" onPress={() => deps.open(w.viewUrl!)} />
          ) : null}
          {w.pdfUrl ? (
            <Button label={`Download ${w.number} as a PDF`} kind="secondary" onPress={() => deps.open(w.pdfUrl!)} />
          ) : null}
        </Card>
      ))}
    </View>
  );
}

const s = StyleSheet.create({ list: { gap: 12 } });
