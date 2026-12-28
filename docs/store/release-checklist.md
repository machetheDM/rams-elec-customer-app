# Getting the app into the stores: who does what

**28 December 2026.** Everything an assistant could prepare without an account is in this repository. Each
item below needs a person and an account in the company's name. In order:

| # | Step | Who | Needs |
|---|---|---|---|
| 1 | Settle production: the server is reachable and takes payments with the client's own fee wording | Owner, client | The Manager repository's own setup notes |
| 2 | Create the **Expo account** (ideally the company's), run `npx eas-cli@latest init` here, commit the project id it adds to `app.json` | Owner | — |
| 3 | **Google Play Console** (one-time fee) and **Apple Developer Program** (yearly; an organisation needs a D-U-N-S number, a mailbox on its own domain and a working website) | Client, owner | `docs/open-questions.md`, question 4 |
| 4 | **Internal test build**: `npx eas-cli@latest build --profile preview` (Android APK; iPhone needs each test phone registered) | Owner | Steps 2 and 3 |
| 5 | Put the Android signing **SHA-256 fingerprint** and the Apple **Team ID** in the server's settings, so `/pay` links open the app | Owner | Step 4. The Manager repository names the settings |
| 6 | Take the screenshots (`screenshots.md`) | Owner | Step 4 |
| 7 | Publish the privacy policy (`privacy-policy.md`, with the client's answers) at a public https address | Owner, client | — |
| 8 | Fill in `store/release-gate.json` | Owner | Steps 1, 5, 7 and the client's yes to the listing |
| 9 | Store build: `npx eas-cli@latest build --profile production`. The release gate refuses it until step 8 is done | Owner | Step 8 |
| 10 | Submit: Google Play internal track first (`eas submit`), then App Store review | Owner | Step 9 |
| 11 | Only once both listings are live: "Get the app" on the payment page and the website | Owner | The server setting and a website pull request |

## What exists now

| Part | Status | Proof |
|---|---|---|
| Icons and splash from the real logo | CONFIGURED, seen only as images, not on a phone | `assets/`, `app.json` |
| Build profiles (preview, production) | CONFIGURED, never run: no Expo account | `eas.json` |
| Release gate | WIRED and tested; refuses a production build today | `scripts/release-gate.mjs`, `scripts/release-gate.test.mjs` |
| Listing text | DRAFT for the client | `store/listing.json`, `listing.md` |
| Privacy policy, Data safety, Apple privacy | DRAFT | `privacy-policy.md`, `google-play-data-safety.md`, `apple-privacy-label.md` |
| Demo screens for screenshots | WIRED, development builds only | `src/app/demo.tsx`, `__tests__/demo.test.tsx` |

## App review: two things to decide before submitting

1. **Payments for a real-world service.** Apple's guideline 3.1.3(e), read on 28 December 2026 (last updated
   16 October 2026): "If your app enables people to purchase physical goods or services that will be consumed
   outside of the app, you must use purchase methods other than in-app purchase to collect those payments".
   A call-out fee is such a service, so the gateway's page is the required route, not Apple's in-app
   purchase. Google's payments policy could not be read from here; **check it in the Play Console**.
2. **How the reviewers try it.** The app does nothing without a payment link, and a release talks only to
   production. Reviewers need a real link, or a video and an explanation. **The owner and the client decide**:
   for example, a small request that staff cancel after review. Never a live card in the review notes.
