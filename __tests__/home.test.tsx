import { fireEvent, render, screen } from "@testing-library/react-native";
import { HomeScreen } from "../src/app/index";
import { PHONE_DISPLAY } from "../src/constants/company";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

describe("the start screen", () => {
  it("in a test build, offers the demo and opens it", async () => {
    const onDemo = jest.fn();
    await render(<HomeScreen showDemo onDemo={onDemo} />);
    await fireEvent.press(screen.getByRole("button", { name: "Try the demo" }));
    expect(onDemo).toHaveBeenCalled();
  });

  it("in a store build, has no demo button", async () => {
    await render(<HomeScreen showDemo={false} onDemo={() => undefined} />);
    expect(screen.queryByTestId("try-demo")).toBeNull();
    expect(screen.getByRole("button", { name: `Phone us: ${PHONE_DISPLAY}` })).toBeTruthy();
  });
});
