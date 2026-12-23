# 0001. The link opens the app if installed, and a web page if not

**Status:** PROPOSED, 23 December 2026. The owner decides (question 1). Rule ARC-1.

## The question

A customer phones for work and gets a link by SMS. What happens when they tap it?

## Recommendation: one link, two ways to open it

`https://api.ramsatelec.co.za/pay?token=…`

- **App installed:** Android App Links and iPhone Universal Links open the payment screen.
- **Not installed:** the same address is a web page from the Manager API. The customer can pay
  there. "Get the app" is offered only once the store listings are live.

Both read the same payment request and follow the same contract.

## Why

- Most callers want one repair. Some will not install an app to pay a one-off fee.
- The Manager API already serves customer pages by token (`/invoice-view`, `/quote-approval`),
  so the page is a known pattern there.
- The page can go live before either store approves the app. The business gets the benefit first.
- If a store rejects or removes the app, payments continue.

## The alternative: app only

| For | Against |
|---|---|
| One screen to build and secure | A customer without the app meets a store page, not a payment page |
| Every payer has the app | Nothing works until both stores approve |
| | An iPhone customer cannot pay until the Apple account, which needs a D-U-N-S number, exists |

If the owner chooses this, `/pay` becomes a page with store buttons and the phone number.
How many customers would drop out is **not known**; no figure is claimed.

## Consequences

- `api.ramsatelec.co.za` must serve `/.well-known/assetlinks.json` and
  `/.well-known/apple-app-site-association`. Both need values that exist only after the store
  accounts do (signing fingerprint, Apple Team ID).
- Only `/pay` is claimed by the app. Invoice and proforma links keep opening in the browser.
- Apple rejects apps that are only "a repackaged website" (guideline 4.2, below). The app needs
  native screens. It must also work with no sign-in (5.1.1(v)), which it does.
- Universal Links cannot be tested in Expo Go. They need a development build.

## Sources

- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), last
  updated 16 October 2026, read 23 December 2026. 4.2: "Your app should include features, content,
  and UI that elevate it beyond a repackaged website."
- [Expo: Android App Links](https://docs.expo.dev/linking/android-app-links/) and
  [iOS Universal Links](https://docs.expo.dev/linking/ios-universal-links/). Read 23 December 2026.
