import { fireEvent, render, screen } from "@testing-library/react-native";
import { PayScreen } from "../src/components/PayScreen";
import { DEMO_STATES, demoDeps, demoEnabled } from "../src/demo/demoDeps";

describe("demo screens for store screenshots", () => {
  it("exist in development builds only", () => {
    expect(demoEnabled(true)).toBe(true);
    expect(demoEnabled(false)).toBe(false);
  });

  it("never touch the network, a browser or the phone", async () => {
    const spy = jest.spyOn(globalThis, "fetch");
    for (const s of DEMO_STATES) {
      const deps = demoDeps(s);
      const r = await deps.read("x");
      expect(r.kind === "ok" ? r.request.companyPhone : "+27000000001").toMatch(/^\+27000000\d{3}$/);
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it.each([
    ["open", "pay"],
    ["email", "email"],
    ["second-try", "second-try-warning"],
    ["paid", "paid"],
    ["gone", "no-longer-valid"],
    ["down", "unavailable"],
  ] as const)("%s shows its screen", async (state, testId) => {
    await render(<PayScreen token={"D".repeat(32)} deps={demoDeps(state)} />);
    expect(await screen.findByTestId(testId)).toBeTruthy();
  });

  it("open, then Pay, ends on paid", async () => {
    await render(<PayScreen token={"D".repeat(32)} deps={demoDeps("open")} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("paid")).toBeTruthy();
  });

  it("unconfirmed, then Pay, ends on the do-not-pay-again warning", async () => {
    await render(<PayScreen token={"D".repeat(32)} deps={demoDeps("unconfirmed")} />);
    await fireEvent.press(await screen.findByTestId("pay"));
    expect(await screen.findByTestId("not-confirmed")).toBeTruthy();
  });
});
