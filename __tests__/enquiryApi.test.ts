import { EMPTY_DRAFT, submitEnquiry, toBody, validateDraft, type EnquiryDraft } from "../src/lib/enquiryApi";
import { jsonResponse } from "./helpers/fixtures";

const BASE = "https://api.example.test";
const FORM_ID = "0f8b6a1e-2c3d-4e5f-9a7b-1c2d3e4f5a6b";

// Every name, number and place here is invented.
const good: EnquiryDraft = {
  name: "  Test   Customer ",
  phone: "+27 00 000 0101",
  email: "",
  area: "Sample Street, Polokwane",
  serviceType: "electrical",
  message: "The board trips every evening around six.",
  preferredContact: "phone",
  consent: true,
};

describe("the form's rules (website.md section 1)", () => {
  it("a good draft has no problems", () => {
    expect(validateDraft(good)).toEqual({});
  });

  it("an empty form marks every required field at once", () => {
    expect(Object.keys(validateDraft(EMPTY_DRAFT)).sort()).toEqual(["area", "consent", "message", "name", "phone", "serviceType"]);
  });

  it.each<[string, Partial<EnquiryDraft>]>([
    ["name", { name: "A" }],
    ["name", { name: "Two\nLines" }],
    ["phone", { phone: "12345" }],
    ["phone", { phone: "071 000 0000 ext 2" }],
    ["phone", { phone: "071 +000 0000" }],
    ["email", { email: "not-an-address" }],
    ["email", { preferredContact: "email", email: "" }],
    ["area", { area: " " }],
    ["serviceType", { serviceType: null }],
    ["message", { message: "Help" }],
    ["message", { message: "x".repeat(2001) }],
    ["consent", { consent: false }],
  ])("%s: %p is refused", (field, change) => {
    expect(Object.keys(validateDraft({ ...good, ...change }))).toContain(field);
  });

  it("the body is tidied, says it came from the app, and leaves an empty email out", () => {
    expect(toBody(good, FORM_ID, "app-2026-12-28")).toEqual({
      idempotencyKey: FORM_ID,
      name: "Test Customer",
      phone: "+27 00 000 0101",
      area: "Sample Street, Polokwane",
      serviceType: "electrical",
      message: "The board trips every evening around six.",
      preferredContact: "phone",
      consent: true,
      consentVersion: "app-2026-12-28",
      source: "app",
    });
  });
});

describe("POST /api/website/enquiries", () => {
  const body = toBody(good, FORM_ID, "app-2026-12-28");

  it("posts JSON with no cookies to the contract's address", async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse(201, { reference: "WE-2026-0001", receivedAt: "2026-12-28T10:00:00Z" }));
    await submitEnquiry(BASE, body, fetchImpl);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(`${BASE}/api/website/enquiries`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(JSON.parse(init.body)).toEqual(body);
  });

  it.each([201, 200])("%i is sent, with the reference", async (status) => {
    const r = await submitEnquiry(BASE, body, jest.fn().mockResolvedValue(jsonResponse(status, { reference: "WE-2026-0001", receivedAt: "2026-12-28T10:00:00Z" })));
    expect(r).toEqual({ kind: "sent", reference: "WE-2026-0001", receivedAt: "2026-12-28T10:00:00Z" });
  });

  it("a 201 that is not the contract's shape is not believed", async () => {
    const r = await submitEnquiry(BASE, body, jest.fn().mockResolvedValue(jsonResponse(201, { reference: "<b>hi</b>", receivedAt: "x" })));
    expect(r.kind).toBe("unavailable");
  });

  it("400 carries the problems by field", async () => {
    const r = await submitEnquiry(BASE, body, jest.fn().mockResolvedValue(jsonResponse(400, { errors: { phone: ["Type a phone number we can call, with 9 to 15 digits."] } })));
    expect(r).toEqual({ kind: "invalid", errors: { phone: ["Type a phone number we can call, with 9 to 15 digits."] } });
  });

  it.each<[number, string]>([
    [403, "botCheck"],
    [404, "notFound"],
    [413, "tooLarge"],
    [500, "unavailable"],
    [502, "unavailable"],
    [401, "unavailable"],
  ])("%i is %s", async (status, kind) => {
    expect((await submitEnquiry(BASE, body, jest.fn().mockResolvedValue(jsonResponse(status, {})))).kind).toBe(kind);
  });

  it("429 carries Retry-After", async () => {
    const r = await submitEnquiry(BASE, body, jest.fn().mockResolvedValue(jsonResponse(429, undefined, { "Retry-After": "600" })));
    expect(r).toEqual({ kind: "rateLimited", retryAfterSeconds: 60 });
  });

  it("no answer is unavailable", async () => {
    expect((await submitEnquiry(BASE, body, jest.fn().mockRejectedValue(new TypeError("Network request failed")))).kind).toBe("unavailable");
  });
});
