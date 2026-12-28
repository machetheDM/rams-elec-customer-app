import { fireEvent, render, screen } from "@testing-library/react-native";
import { RequestScreen, type RequestDeps } from "../src/components/RequestScreen";
import { PHONE_DISPLAY } from "../src/constants/company";
import { CONSENT_TEXT, CONSENT_VERSION } from "../src/constants/enquiry";
import type { EnquiryBody, EnquiryResult } from "../src/lib/enquiryApi";

const SENT: EnquiryResult = { kind: "sent", reference: "WE-2026-0042", receivedAt: "2026-12-28T10:00:00Z" };

function world(...answers: EnquiryResult[]) {
  let keys = 0;
  const deps = {
    submit: jest.fn(async (_body: EnquiryBody) => (answers.length > 1 ? answers.shift()! : answers[0])),
    newKey: jest.fn(() => `key-${++keys}-aaaaaaaaaaaaaaaa`),
    openPhone: jest.fn(),
  } satisfies RequestDeps;
  return deps;
}

/** Fills the form with invented details. */
async function fill() {
  await fireEvent.changeText(screen.getByLabelText("Your name"), "Test Customer");
  await fireEvent.changeText(screen.getByLabelText("Phone number"), "+27 00 000 0101");
  await fireEvent.changeText(screen.getByLabelText("Suburb or town"), "Sample Street, Polokwane");
  await fireEvent.press(screen.getByRole("radio", { name: "Electrical" }));
  await fireEvent.changeText(screen.getByLabelText("What is wrong, or what do you need?"), "The board trips every evening around six.");
  await fireEvent.press(screen.getByRole("checkbox"));
}

const send = () => fireEvent.press(screen.getByRole("button", { name: "Send request" }));

describe("Request a call-out", () => {
  it("an empty form is not sent: every problem is marked at once", async () => {
    const deps = world(SENT);
    await render(<RequestScreen deps={deps} />);
    await send();
    expect(deps.submit).not.toHaveBeenCalled();
    for (const field of ["name", "phone", "area", "serviceType", "message"]) expect(screen.getByTestId(`error-${field}`)).toBeTruthy();
    expect(screen.getByText("Tick the box so we may use these details to answer your enquiry.")).toBeTruthy();
  });

  it("sends once, says it came from the app, and shows the reference", async () => {
    const deps = world(SENT);
    await render(<RequestScreen deps={deps} />);
    await fill();
    await send();
    expect(deps.submit).toHaveBeenCalledTimes(1);
    expect(deps.submit.mock.calls[0][0]).toMatchObject({
      idempotencyKey: "key-1-aaaaaaaaaaaaaaaa",
      source: "app",
      consent: true,
      consentVersion: CONSENT_VERSION,
      serviceType: "electrical",
    });
    expect(await screen.findByTestId("request-sent")).toBeTruthy();
    expect(screen.getByText("WE-2026-0042")).toBeTruthy();
  });

  it("no answer: never says it was sent, offers the phone, and a retry uses the same key", async () => {
    const deps = world({ kind: "unavailable" }, SENT);
    await render(<RequestScreen deps={deps} />);
    await fill();
    await send();
    expect(screen.getByText("We can't reach our system")).toBeTruthy();
    expect(screen.queryByTestId("request-sent")).toBeNull();
    expect(screen.getAllByText(`Phone us: ${PHONE_DISPLAY}`).length).toBeGreaterThan(0);
    await send();
    expect(deps.submit.mock.calls.map((c) => c[0].idempotencyKey)).toEqual(["key-1-aaaaaaaaaaaaaaaa", "key-1-aaaaaaaaaaaaaaaa"]);
    expect(deps.newKey).toHaveBeenCalledTimes(1);
  });

  it("the server's 400 is shown beside its field", async () => {
    const deps = world({ kind: "invalid", errors: { phone: ["Type a phone number we can call, with 9 to 15 digits."] } });
    await render(<RequestScreen deps={deps} />);
    await fill();
    await send();
    expect(screen.getByTestId("error-phone")).toBeTruthy();
  });

  it.each<[string, EnquiryResult]>([
    ["switched off", { kind: "notFound" }],
    ["a bot check the app cannot pass", { kind: "botCheck", message: "We could not confirm this was sent by a person." }],
  ])("%s: says it was not sent, and to phone", async (_, answer) => {
    await render(<RequestScreen deps={world(answer)} />);
    await fill();
    await send();
    expect(screen.getByText("We can't take requests from the app just now. Your request was not sent.")).toBeTruthy();
  });

  it("too many: says how long to wait", async () => {
    await render(<RequestScreen deps={world({ kind: "rateLimited", retryAfterSeconds: 60 })} />);
    await fill();
    await send();
    expect(screen.getByText(/Wait 60 seconds/)).toBeTruthy();
  });

  it("the consent box reads its whole wording to a screen reader and says whether it is ticked", async () => {
    await render(<RequestScreen deps={world(SENT)} />);
    const box = screen.getByRole("checkbox");
    expect(box.props.accessibilityLabel).toBe(CONSENT_TEXT);
    expect(box.props.accessibilityState).toEqual({ checked: false });
    await fireEvent.press(box);
    expect(screen.getByRole("checkbox").props.accessibilityState).toEqual({ checked: true });
  });

  it("an emergency is pointed to the phone first", async () => {
    const deps = world(SENT);
    await render(<RequestScreen deps={deps} />);
    await fireEvent.press(screen.getAllByRole("button", { name: `Phone us: ${PHONE_DISPLAY}` })[0]);
    expect(deps.openPhone).toHaveBeenCalled();
  });
});
