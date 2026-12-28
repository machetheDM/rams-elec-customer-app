import { fireEvent, render, screen } from "@testing-library/react-native";
import { DocumentsList, type DocumentsDeps } from "../src/components/DocumentsList";
import type { CustomerDocuments, DocumentsResult } from "../src/lib/documentsApi";

// Invented documents.
const DOCS: CustomerDocuments = {
  invoices: [
    { number: "INV-0042", date: "2026-12-01", total: "1250.00", received: "1250.00", status: "paid", hasReceipt: true, viewUrl: "https://x.test/invoice-view?token=a" },
    { number: "INV-0043", date: "2026-12-05", total: "650.00", received: "0.00", status: "due", hasReceipt: false, viewUrl: null },
  ],
  warrantyLetters: [
    {
      number: "WAR-0007",
      invoiceNumber: "INV-0042",
      startDate: "2026-12-01",
      endDate: "2027-03-01",
      status: "in_force",
      viewUrl: "https://x.test/warranty-view?token=a",
      pdfUrl: "https://x.test/warranty-view/pdf?token=a",
    },
  ],
};

function deps(...answers: DocumentsResult[]) {
  return {
    read: jest.fn(async (_t: string) => (answers.length > 1 ? answers.shift()! : answers[0])),
    open: jest.fn((_u: string) => undefined),
  } satisfies DocumentsDeps;
}

describe("the documents list", () => {
  it("lists invoices and letters, says where each stands, and opens their pages", async () => {
    const d = deps({ kind: "ok", documents: DOCS });
    await render(<DocumentsList token="t" deps={d} onSignedOut={jest.fn()} />);
    expect(await screen.findByText("Paid: R1250.00")).toBeTruthy();
    expect(screen.getByText("To pay: R650.00")).toBeTruthy();
    expect(screen.getByText("The receipt is on the invoice's page.")).toBeTruthy();
    expect(screen.getByText("In force until 1 Mar 2027")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Open INV-0042" }));
    await fireEvent.press(screen.getByRole("button", { name: "Download WAR-0007 as a PDF" }));
    expect(d.open.mock.calls.map((c) => c[0])).toEqual(["https://x.test/invoice-view?token=a", "https://x.test/warranty-view/pdf?token=a"]);
  });

  it("an invoice with no usable link has no Open button", async () => {
    await render(<DocumentsList token="t" deps={deps({ kind: "ok", documents: DOCS })} onSignedOut={jest.fn()} />);
    await screen.findByText("To pay: R650.00");
    expect(screen.queryByRole("button", { name: "Open INV-0043" })).toBeNull();
  });

  it("nothing yet: says so", async () => {
    await render(<DocumentsList token="t" deps={deps({ kind: "ok", documents: { invoices: [], warrantyLetters: [] } })} onSignedOut={jest.fn()} />);
    expect(await screen.findByText("No invoices yet.")).toBeTruthy();
    expect(screen.getByText("No warranty letters yet.")).toBeTruthy();
  });

  it("a 401 hands back to sign-in", async () => {
    const onSignedOut = jest.fn();
    await render(<DocumentsList token="t" deps={deps({ kind: "signedOut" })} onSignedOut={onSignedOut} />);
    await screen.findByText("Loading your documents…").catch(() => undefined);
    expect(onSignedOut).toHaveBeenCalled();
  });

  it("server down: says so, and tries again on request", async () => {
    const d = deps({ kind: "unavailable" }, { kind: "ok", documents: DOCS });
    await render(<DocumentsList token="t" deps={d} onSignedOut={jest.fn()} />);
    expect(await screen.findByTestId("documents-trouble")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Paid: R1250.00")).toBeTruthy();
  });
});
