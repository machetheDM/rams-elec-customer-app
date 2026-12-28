# 0006. How the app is built: one screen that trusts only the server

**Status:** made by the assistant on 28 December 2026 while building Phase 2, inside decisions 0001 and 0003.
For the owner to review with the pull request. Rule ARC-1.

## The choices

| Choice | Alternative | Why this one |
|---|---|---|
| **Expo Router**, with `src/app/pay.tsx` as the payment screen | React Navigation configured by hand | The link `https://api.ramsatelec.co.za/pay?token=…` maps to the `/pay` route with no extra linking table. It is Expo's default, so its upgrades are Expo's tested path |
| The gateway opens in the **system browser sheet** (`expo-web-browser`: Safari View Controller, Chrome Custom Tabs) | An in-app web view | A web view lets the app read and change the gateway's page, so a card form inside it is in our hands. The sheet is the browser's, with its address bar. Rule 4. No web view package is installed, and lint refuses one |
| After the sheet: **re-read the request from the server** every 3 s for 2 min | Trust the gateway's return | Rule 1. The return proves nothing; the contract says so |
| The screen's outside world (network, browser, clock) is **passed in** (`PayDeps`) | Import it directly | Every contract state is tested, and the same screen runs against the real Manager API in `__tests__/contract.live.test.tsx` |
| **A PNG of the logo**, rasterised from the website's SVG without change | `react-native-svg` | That package brings `css-select`, whose `css-what` and `domutils` have open advisories (one high) with no fix inside their major versions. The logo needs no vector at run time. Dropping the package made the shipped dependency audit clean |
| **Fonts bundled** from `@expo-google-fonts/inter` and `/archivo` (OFL) | Fetched at run time | Self-hosted, as the brand asks. Nothing is fetched; if loading fails the system font is used, so payment never waits on a typeface |
| **Amounts stay strings**, formatted as `R650.00` like the SMS and the web page | Number formatting with thousands separators | Rule 2, and the customer sees the same text in all three places, which helps them spot a fake |
| **The phone number comes from the app's constants**, not the server's answer | Show `companyPhone` from the server | It must work when the server is down (rule 5), and a wrong server answer cannot put another number on screen |
| **A release build talks only to production** and opens only `secure.peachpayments.com` | One configurable list | A development build may use a local API, the sandbox and the fake gateway (`src/lib/config.ts`). A release ignores the override |
| A custom scheme `ramselec-customer://` exists | None | Expo needs one for development builds. It accepts the same `/pay?token=` only, and a token opened that way can do no more than the link itself |

## Dependency audit: what blocks

- **Anything the app can ship: any advisory blocks** (`scripts/audit-shipped.mjs`). `npm audit --omit=dev`
  alone is not enough: `expo-router` names the testing library as an optional peer, so npm counts `jest` and
  its file-matching packages as production once they are installed for the tests. The script walks
  `package-lock.json` from the app's own dependencies, following required dependencies and required peers,
  and fails on an advisory in anything it reaches. On 28 December 2026: 562 shipped packages, none affected.
- **Test and lint tools: critical blocks** (`npm audit --audit-level=critical`). On 28 December 2026 they hold
  moderate advisories in `glob` and `minimatch` under `jest`, plus high ones in `jsdom` and `parse5` under
  `jest-expo`, with no fix short of a breaking change. They never ship and never read untrusted input: the
  tests feed them our own code. Revisit when `jest-expo` moves.
- `minimatch` under `@expo/fingerprint` (shipped with `expo`) is forced to `^11.0.28` by an `overrides` entry,
  which clears its advisory. `npx expo export` still bundles both platforms with it.
