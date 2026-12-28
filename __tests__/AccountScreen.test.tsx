import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { AccountScreen, type AccountDeps } from "../src/components/AccountScreen";
import type { CodeResult, MeResult, SignInResult } from "../src/lib/accountApi";

// Invented: the server's token shape, not a real session.
const SESSION = "Ab".repeat(21) + "c";
const ME = { name: "Test Customer", phoneEnding: "201" };
const ASKED: CodeResult = { kind: "asked", resendAfterSeconds: 60, expiresInSeconds: 600 };
const SIGNED_IN: SignInResult = { kind: "signedIn", token: SESSION, expiresAt: "2027-01-27T10:00:00Z", me: ME };
const REFUSED: SignInResult = { kind: "refused", message: "That code is not right, or it has run out. Ask for a new code." };

function world(o: { stored?: string | null; me?: MeResult; code?: CodeResult[]; signIn?: SignInResult[] } = {}) {
  let held = o.stored ?? null;
  let t = 0;
  const codes = [...(o.code ?? [ASKED])];
  const signIns = [...(o.signIn ?? [SIGNED_IN])];
  const deps = {
    store: {
      get: jest.fn(async () => held),
      set: jest.fn(async (v: string) => void (held = v)),
      clear: jest.fn(async () => void (held = null)),
    },
    requestCode: jest.fn(async (_p: string) => (codes.length > 1 ? codes.shift()! : codes[0])),
    signIn: jest.fn(async (_p: string, _c: string) => (signIns.length > 1 ? signIns.shift()! : signIns[0])),
    readMe: jest.fn(async (_t: string) => o.me ?? ({ kind: "ok", me: ME } as MeResult)),
    signOut: jest.fn(async (_t: string) => undefined),
    openPhone: jest.fn(),
    now: () => t,
  } satisfies AccountDeps;
  return { deps, held: () => held, wait: (ms: number) => void (t += ms) };
}

async function askAndType(code = "123456") {
  await fireEvent.changeText(await screen.findByLabelText("Phone number"), "+27 00 000 0201");
  await fireEvent.press(screen.getByRole("button", { name: "Send me a code" }));
  await fireEvent.changeText(await screen.findByLabelText("Code from the SMS"), code);
}

describe("Your account", () => {
  it("signs in with a code, keeps only the token, and shows who is signed in", async () => {
    const w = world();
    await render(<AccountScreen deps={w.deps} signedIn={() => <Text>Documents go here</Text>} />);
    await askAndType();
    expect(screen.getByText(/never phone or message you to ask for this code/)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByTestId("signed-in-name")).toHaveTextContent("Test Customer");
    expect(screen.getByText("Signed in with the number ending 201")).toBeTruthy();
    expect(screen.getByText("Documents go here")).toBeTruthy();
    expect(w.held()).toBe(SESSION);
    expect(w.deps.store.set).toHaveBeenCalledTimes(1);
  });

  it("does not say whether the number is on file: the same words for every number", async () => {
    await render(<AccountScreen deps={world().deps} />);
    await askAndType();
    expect(screen.getByText(/If that number is on our records/)).toBeTruthy();
  });

  it("a refused code shows the server's one message and keeps nothing", async () => {
    const w = world({ signIn: [REFUSED] });
    await render(<AccountScreen deps={w.deps} />);
    await askAndType("000000");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(REFUSED.kind === "refused" ? REFUSED.message : "")).toBeTruthy();
    expect(w.held()).toBeNull();
  });

  it("only digits go in the code box, six at most, and Sign in waits for all six", async () => {
    await render(<AccountScreen deps={world().deps} />);
    await askAndType("12a3");
    expect(screen.getByLabelText("Code from the SMS").props.value).toBe("123");
    expect(screen.getByRole("button", { name: "Sign in" }).props.accessibilityState.disabled).toBe(true);
  });

  it("a new code waits for the minute the server asked for", async () => {
    const w = world();
    await render(<AccountScreen deps={w.deps} />);
    await askAndType();
    await fireEvent.press(screen.getByRole("button", { name: "Send a new code" }));
    expect(screen.getByText("You can ask for a new code in 60 seconds.")).toBeTruthy();
    expect(w.deps.requestCode).toHaveBeenCalledTimes(1);
    w.wait(61_000);
    await fireEvent.press(screen.getByRole("button", { name: "Send a new code" }));
    expect(w.deps.requestCode).toHaveBeenCalledTimes(2);
  });

  it("a stored session is checked with the server, and a 401 forgets it", async () => {
    const w = world({ stored: SESSION, me: { kind: "signedOut" } });
    await render(<AccountScreen deps={w.deps} />);
    expect(await screen.findByText("You were signed out. Sign in again with a code by SMS.")).toBeTruthy();
    expect(w.held()).toBeNull();
  });

  it("server down: keeps the session, says so, and offers the phone", async () => {
    const w = world({ stored: SESSION, me: { kind: "unavailable" } });
    await render(<AccountScreen deps={w.deps} />);
    expect(await screen.findByTestId("unreachable")).toBeTruthy();
    expect(w.held()).toBe(SESSION);
  });

  it("accounts switched off: says so, and points to paying by link and the phone", async () => {
    await render(<AccountScreen deps={world({ code: [{ kind: "off" }] }).deps} />);
    await fireEvent.changeText(await screen.findByLabelText("Phone number"), "+27 00 000 0201");
    await fireEvent.press(screen.getByRole("button", { name: "Send me a code" }));
    expect(screen.getByTestId("accounts-off")).toBeTruthy();
  });

  it("signing out tells the server and forgets the token", async () => {
    const w = world({ stored: SESSION });
    await render(<AccountScreen deps={w.deps} />);
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    expect(w.deps.signOut).toHaveBeenCalledWith(SESSION);
    expect(w.held()).toBeNull();
    expect(screen.getByText("You are signed out.")).toBeTruthy();
  });

  it("when the documents below hear a 401, the token is forgotten and sign-in comes back", async () => {
    const w = world({ stored: SESSION });
    await render(
      <AccountScreen deps={w.deps} signedIn={(_t, onSignedOut) => <Text onPress={onSignedOut}>Session ended below</Text>} />,
    );
    await fireEvent.press(await screen.findByText("Session ended below"));
    expect(await screen.findByText("You were signed out. Sign in again with a code by SMS.")).toBeTruthy();
    expect(w.held()).toBeNull();
  });
});

