# CLAUDE.md — Rams @Elec customer app

Read this before changing anything. **Update it in the same commit as the change**: it is the only thing that
survives between sessions. If something here is stale, fix it; do not append a correction.

## What this is

A phone app for customers of Rams @Elec (Pty) Ltd, a real electrical and refrigeration company in Gauteng and
Limpopo. **Version 1 pays the call-out fee from a link sent by SMS.** On 28 December 2026 the owner asked for the
later features, each its own pull request: **Request a call-out** (decision 0007), customer accounts with an SMS
code, the customer's documents, and push notifications. Anything beyond those: propose it, do not build it unasked.

Two audiences: the company decides **what** is built; recruiters influence **how** (evidence over claims). When
they conflict, the company wins, and we write that down.

Say "the owner" (the engineer) and "the client" (the company's director). Do not guess titles or pronouns.

## Honesty over impressiveness

- No invented fees, prices, response times, ratings, reviews or customer counts.
- Tag claims **WIRED**, **CONFIGURED**, **DOCS ONLY** or **PLANNED**. WIRED and CONFIGURED name a file that
  proves it (ALL-1).
- Rules are never called AI. Designed is never called deployed.
- The fee's terms are the client's words. We leave a placeholder that blocks a release; we do not write them.

## The repositories

| Repository | Role |
|---|---|
| `rams-elec-manager-app` (private) | System of record, production, real data. **Owns the contract**: `docs/integration/customer-app.md` |
| `rams-elec-intelligence-platform-deployment` (public) | Website. Source of the brand and company facts |
| this one (**public**, decision 0005) | The customer app. Knows only the contract, never the Manager's tables |
| a private deployment repository (**PLANNED**) | Release settings only, made just before the first release. No copy of the code |

Order of any change: contract, then API, then app.

## This repository is public: what never goes in it

Git history is public too, and deleting a file later does not take it back. Read the diff before each push.

- Any key, password, token, certificate or `.env` file, **test keys included**. `.env.example` has names only.
- Production state: outages, server addresses, hosting account, backups.
- The client's bank, contracts or anything they told us in confidence. Any real customer, job or invoice.
- File names, code or weak points of the private Manager app.

All of that goes in the Manager repository, `docs/integration/customer-app-private-notes.md`.

## Rules that must not break

1. Only the server says "paid". The return from the gateway proves nothing.
2. The amount is never sent by the app. It is shown, not calculated. It is a string.
3. No key in the app. Anything in an app is public.
4. The gateway opens in the system browser sheet, never in a web view or frame.
5. On a 5xx or no answer: show the phone number, and never say whether a payment went through.
6. Nothing personal is stored on the phone. The one thing kept is the sign-in session token, in secure storage
   (`src/lib/secureSession.ts`), for this phone only. Never the name, the number or a document.
7. No sign-in is needed to pay. Accounts add to the app; they never gate a payment link.
8. Never link to a store listing that is not live.

## What an assistant may not do here

Merge or push to `main`; touch production, DNS, Cloudflare or AWS; handle a live key, real card or real
customer's details; create merchant, store or Expo accounts; send a real SMS, email or payment request.
Demo data is obviously invented: `+27000000NNN`, `@example.com`, "Sample Street".

## Company facts and brand

Mirror these in **one constants module each**, with a comment naming the source.

- Phone +27 71 101 8493, email ramsatelec@gmail.com. **Never** `info@ramsatelec.co.za`: it receives nothing.
- Hours, areas and services: website repository, `frontend/src/lib/company.ts` and `services.ts`. On 23 December
  2026 those were on branch `feat/public-site-redesign`, **not on `main`**.
- Logo: `frontend/public/brand/re-logo.svg`, same branch. Never draw a substitute.
- Gold `#FFC529` on dark grounds only. Ground `#12131B`, cards `#222736`, secondary text `#A5AEBE`. Red
  `#E31B38` for the logo and danger only. Fonts: Inter and Archivo, self-hosted.
- The staff app is `za.co.ramsatelec.app`. This one must be different: proposed `za.co.ramsatelec.customer`.

## Silent-failure log

Things that looked fine and were not. Add to it.

| Date | What | Lesson |
|---|---|---|
| 2026-12-23 | The first drafts here passed the secret scan and still held private facts about production | A scanner finds keys, not confidences. Read the diff |
| 2026-12-23 | In the Manager app, any payment on a proforma rejects the job's other proformas | A call-out fee needs its own proforma, and that rule needs an exception (decision 0004) |
| 2026-12-23 | 546 unit tests passed on a webhook that would have refused every real notification: the web framework had already read the body | Test a webhook over real HTTP, with the content type the gateway really sends |
| 2026-12-23 | A webhook that answers 404 when payments are "off" would lose money already in flight | The switch stops new payments, not confirmations |
| 2026-12-28 | `npm audit --omit=dev` reported jest as shipped: `expo-router` lists the testing library as an optional peer | Audit what can ship by walking the lock file (`scripts/audit-shipped.mjs`), not by npm's dev flag |
| 2026-12-28 | The React Native test preset replaces `fetch` with a stub, so a "live" test against a real API got `undefined` and read as "server down" | The live contract test talks HTTP itself and hands the app's functions a real `Response` |
| 2026-12-28 | TypeScript 6 no longer loads `@types/*` by itself, so `tsc` passed on the app and failed on every test file | Two configs: `tsconfig.json` (app, no globals) and `tsconfig.test.json` (jest, node). `npm run typecheck` runs both |
| 2026-12-28 | On GitHub, the first test of `PayScreen.test.tsx` once hit jest's 5-second limit: three screen-rendering files start together, and each file's first render pays the cold start (9.7 s for the file that run, 7.5 s the next; about 1 s here) | `testTimeout` is 20 s in `package.json`. The tests wait on no network, so a slow first render is the only cost |
| 2026-12-28 | A second live run within minutes failed with 429 and looked like a broken app | The API's per-visitor checkout limit working. Fresh links, and a pause between runs (`docs/testing.md`) |
| 2026-12-28 | The live test of "Request a call-out" found a retry's 200 reading back a different `receivedAt` from the 201 (seventh decimal): PostgreSQL keeps microseconds | Fixed in the Manager API. Only a test against the real database could see it; the app's own tests use answers we wrote |
| 2026-12-28 | Call-out requests allow five per visitor per 10 minutes, so a second live run soon after the first gets 429 | Same as the payment limit above: wait between runs |

## Checks

```bash
npm ci
npm run lint                      # eslint, warnings fail
npm run typecheck                 # the app, then the tests
npm test                          # jest
node scripts/audit-shipped.mjs    # any advisory in a package the app can ship fails
npm audit --audit-level=critical  # the test and lint tools (decision 0006)
node --test scripts/*.test.mjs
node scripts/check-docs.mjs
gitleaks git --no-banner --redact .
```

CI (`.github/workflows/ci.yml`) runs all of these on every pull request and every `claude/` branch, plus
`npx expo export` for both phones. `check-docs.mjs` fails if the app job loses lint, type-check, tests or audit.
No scheduled jobs without asking.

`node --test scripts/*.test.mjs` also checks the store text against each store's limits and the honesty
rules, and that the release gate refuses an unready store build.

`npm run test:contract` runs the app's own code against a **local** Manager API with its fake gateway
(`docs/testing.md`). It is skipped in CI and refuses any address not on this machine.

## How the app is laid out

| Path | What |
|---|---|
| `src/app/pay.tsx` | The `/pay?token=` route. Checks the token's shape, then hands over to the screen |
| `src/components/PayScreen.tsx` | Every state of a payment. Its outside world comes in as `PayDeps`, so tests drive it |
| `src/lib/payApi.ts` | Contract sections 2 and 3. Anything outside the contract counts as "unavailable" |
| `src/lib/poll.ts` | After the gateway: re-read every 3 s for 2 min. Only `status: "paid"` ends it as paid |
| `src/lib/checkoutUrl.ts`, `src/lib/config.ts` | Which checkout pages may open; release vs development |
| `src/constants/` | Company facts, services and brand, each naming its source in the website repository |
| `src/app/index.tsx` | Opening the app without a link: how to get one, "Request a call-out", hours, services. No prices, no badges |
| `src/app/request.tsx`, `src/components/RequestScreen.tsx` | "Request a call-out" (decision 0007): the website's enquiry form, natively. Nothing typed is saved |
| `src/lib/enquiryApi.ts`, `src/constants/enquiry.ts` | The website enquiry contract, version 1.1, with `source: "app"`; the form's words and consent version |
| `src/app/account.tsx`, `src/components/AccountScreen.tsx` | "Your account" (decision 0008): phone, code by SMS, who is signed in, sign out. A 401 forgets the token |
| `src/lib/accountApi.ts`, `src/lib/session.ts`, `src/lib/secureSession.ts` | Customer contract 1.1, section 10; the session token in secure storage, the one thing kept |
| `src/components/DocumentsList.tsx`, `src/lib/documentsApi.ts` | Contract 1.2, section 11: the signed-in customer's invoices, receipts and warranty letters, each opening its own page; links outside three pages on the API's address are dropped (decision 0009) |
| `src/components/NotificationsCard.tsx`, `src/lib/pushApi.ts`, `src/lib/phoneNotifications.ts` | Contract 1.3, section 12: two fixed service notices; permission asked only on the tap; the choice per sign-in; a tapped notice opens Your account only (decision 0010) |
| `src/app/demo.tsx`, `src/demo/` | Invented-data screens for store screenshots. **Development builds only**; a release redirects home |
| `store/` | Listing text and the release gate's answers. Not secret; the owner fills them in |
| `eas.json`, `scripts/release-gate.mjs` | Build profiles; a production build is refused until `store/release-gate.json` holds |

Decisions about this layout are in [0006](docs/decisions/0006-how-the-app-is-built.md).

## State, 28 December 2026

Decisions 0001–0005 are accepted by the owner; 0006 is for review. **Phase 1, the server side, is merged** into the
Manager repository's master (private), with a fake gateway, and is **not deployed**. **Phases 2 and 3 are merged**
into `main` here (pull requests #1 and #2): the link opens the payment screen, pays through the gateway's page,
shows "paid" only from the server, and handles expired, cancelled, offline and server-down; icons, splash, listing
and privacy drafts, EAS profiles and a release gate that refuses a store build until the people-only steps are done
(`docs/store/release-checklist.md`). Checked by tests, and against the real Manager API with its fake gateway
(8 of 8). **Nothing has run on a phone, and no build has run**: a store build needs the owner's Expo account. The
owner can try it in Expo Go now (`docs/testing.md`); test builds show a "Try the demo" button on the start screen.

## The later features, 28 December 2026

- **Request a call-out: built.** Manager pull request #10 (website contract 1.1, `source`) and this repository's
  pull request. Not deployed. Checked by tests and live against a local Manager API.

- **Customer accounts: built.** Manager pull request #11 (contract 1.1, section 10) and this repository's pull
  request. Off by default; in Development the codes go to a fake sender. Checked by tests and live (code, sign-in,
  who, sign-out, the same answer for a stranger's number). **No staff screen to block a customer yet** (question 11).

- **The customer's documents: built.** Manager pull request #12 (contract 1.2, section 11) and this
  repository's pull request. Checked by tests and live: a call-out paid on the fake gateway appears as a paid
  invoice with its receipt, and its page opens.

- **Push notifications: built, never sent to a phone.** Manager pull request #13 (contract 1.3, section 12) and
  this repository's pull request. Off by default; in Development the server's pushes go to a fake. Android builds
  need `google-services.json` from the private deployment repository (question 13).

- **The website's chatbot in the app: not built.** It depends on the website's open pull requests and a Manager
  chat endpoint that does not exist yet. Nothing here touches them.

## Still open

- From the client: the gateway account, the fee's wording and the largest amount, and the store accounts (`docs/open-questions.md`).
- From the owner: the bot check for "Request a call-out" once Turnstile goes on, and its consent wording (questions 9 and 10).
- Production readiness: see the private notes. Nothing here can go live until that is settled.
- Gateway: Peach recommended (0002). Items marked **(s)** there are search extracts, not read at the source.
- CI first passed on GitHub on 23 December 2026. DSO-2: each scan must also be shown failing on a planted problem **on GitHub**. So far shown locally only.
- On a phone: the link opening the app needs a development build (an Expo account) and the store fingerprints on the server (decision 0001). Screen readers and the largest text sizes are checked in tests only.
- Store screenshots: none taken (no emulator here). The shot list is `docs/store/screenshots.md`.
- How App Review tries a payment-only app, and where the privacy policy is published: the owner and client decide (`docs/store/release-checklist.md`).
- Test-tool advisories (jsdom, parse5, glob, minimatch under jest) wait for `jest-expo` to move (decision 0006).
