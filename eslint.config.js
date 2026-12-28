// Expo's own lint rules, plus a few this repository depends on. Warnings fail CI (--max-warnings 0).
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["node_modules/**", ".expo/**", "dist/**", "android/**", "ios/**", "coverage/**"],
  },
  {
    files: ["src/**"],
    rules: {
      // The token and payment answers must never reach a log on the phone (MASVS-STORAGE).
      "no-console": "error",
      // An app does arithmetic on money only by mistake (CLAUDE.md, rule 2).
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.name='parseFloat']",
          message: "Money is a string from the server and is only displayed. Do not turn it into a number.",
        },
      ],
      // Rule 4: the gateway opens in the system browser sheet, never in a web view.
      "no-restricted-imports": [
        "error",
        { paths: [{ name: "react-native-webview", message: "No web views (CLAUDE.md, rule 4)." }] },
      ],
    },
  },
]);
