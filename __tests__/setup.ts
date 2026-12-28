// Safe-area insets do not exist outside a phone; the library ships this mock for tests.
jest.mock("react-native-safe-area-context", () => jest.requireActual("react-native-safe-area-context/jest/mock").default);
