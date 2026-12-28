import { formatDay, invoiceLine, isDocumentLink, letterLine, parseDocuments, readDocuments } from "../src/lib/documentsApi";
import { jsonResponse } from "./helpers/fixtures";

const BASE = "https://api.example.test";
// Invented documents and tokens.
const invoice = (o: Record<string, unknown> = {}) => ({
  number: "INV-0042",
  date: "2026-12-01",
  total: "1250.00",
  received: "500.00",
  status: "part_paid",
  hasReceipt: true,
  viewUrl: `${BASE}/invoice-view?token=AbCdEfGhIjKlMnOpQrSt`,
  ...o,
});
const letter = (o: Record<string, unknown> = {}) => ({
  number: "WAR-0007",
  invoiceNumber: "INV-0040",
  startDate: "2026-11-01",
  endDate: "2027-01-31",
  status: "in_force",
  viewUrl: `${BASE}/warranty-view?token=AbCdEfGhIjKlMnOpQrSt`,
  pdfUrl: `${BASE}/warranty-view/pdf?token=AbCdEfGhIjKlMnOpQrSt`,
  ...o,
});
const body = (o: Record<string, unknown> = {}) => ({ invoices: [invoice()], warrantyLetters: [letter()], ...o });

describe("GET /api/customer/documents (section 11)", () => {
  it("sends the session in its own header", async () => {
    const f = jest.fn().mockResolvedValue(jsonResponse(200, body()));
    const r = await readDocuments(BASE, "session", f);
    expect(r.kind).toBe("ok");
    expect(f.mock.calls[0][0]).toBe(`${BASE}/api/customer/documents`);
    expect(f.mock.calls[0][1].headers["X-Customer-Session"]).toBe("session");
  });

  it.each<[number, string]>([
    [401, "signedOut"],
    [404, "off"],
    [500, "unavailable"],
  ])("%i is %s", async (status, kind) => {
    expect((await readDocuments(BASE, "s", jest.fn().mockResolvedValue(jsonResponse(status, {})))).kind).toBe(kind);
  });

  it("no answer is unavailable", async () => {
    expect((await readDocuments(BASE, "s", jest.fn().mockRejectedValue(new TypeError("offline")))).kind).toBe("unavailable");
  });
});

describe("the contract's shape, and nothing else", () => {
  it("accepts it", () => {
    expect(parseDocuments(body(), BASE)).toEqual({ invoices: [invoice()], warrantyLetters: [letter()] });
  });

  it.each([
    ["money as a number", { invoices: [invoice({ total: 1250 })] }],
    ["an unknown status", { invoices: [invoice({ status: "refunded" })] }],
    ["a bad date", { invoices: [invoice({ date: "1 Dec" })] }],
    ["a letter with no end", { warrantyLetters: [letter({ endDate: null })] }],
    ["no lists", { invoices: null }],
  ])("refuses %s", (_, change) => {
    expect(parseDocuments(body(change), BASE)).toBeNull();
  });

  it.each([
    ["another site", "https://evil.example/invoice-view?token=AbCdEfGhIjKlMnOpQrSt"],
    ["a look-alike host", "https://api.example.test.evil.example/invoice-view?token=AbCdEfGhIjKlMnOpQrSt"],
    ["another page on our host", `${BASE}/api/customer/me?token=AbCdEfGhIjKlMnOpQrSt`],
    ["a user-info trick", "https://api.example.test@evil.example/invoice-view?token=AbCdEfGhIjKlMnOpQrSt"],
    ["plain http", "http://api.example.test/invoice-view?token=AbCdEfGhIjKlMnOpQrSt"],
    ["more after the token", `${BASE}/invoice-view?token=AbCdEfGhIjKlMnOpQrSt&next=https://evil.example`],
  ])("never opens %s: the link is dropped, the document stays", (_, url) => {
    expect(isDocumentLink(url, BASE)).toBe(false);
    expect(parseDocuments(body({ invoices: [invoice({ viewUrl: url })] }), BASE)?.invoices[0].viewUrl).toBeNull();
  });
});

describe("what the list says", () => {
  it("dates read the same on every phone", () => {
    expect(formatDay("2026-12-01")).toBe("1 Dec 2026");
  });

  it("each invoice says where it stands, in rand", () => {
    const i = parseDocuments(body(), BASE)!.invoices[0];
    expect(invoiceLine(i)).toBe("Part paid: R500.00 of R1250.00");
    expect(invoiceLine({ ...i, status: "paid" })).toBe("Paid: R1250.00");
    expect(invoiceLine({ ...i, status: "due" })).toBe("To pay: R1250.00");
    expect(invoiceLine({ ...i, status: "overdue" })).toBe("Overdue: R1250.00");
  });

  it("each letter says whether it is in force", () => {
    const w = parseDocuments(body(), BASE)!.warrantyLetters[0];
    expect(letterLine(w)).toBe("In force until 31 Jan 2027");
    expect(letterLine({ ...w, status: "expired" })).toBe("Ended 31 Jan 2027");
  });
});
