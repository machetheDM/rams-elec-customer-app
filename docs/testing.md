# Testing the app

## Every change (CI runs the same)

```bash
npm ci
npm run lint        # eslint, warnings fail
npm run typecheck   # the app, then the tests
npm test            # jest: the contract client, the screen's states, contrast
npm audit --omit=dev --audit-level=low
node --test scripts/*.test.mjs && node scripts/check-docs.mjs
```

| What | Where |
|---|---|
| Every status code of contract sections 2 and 3, and bodies that break it | `__tests__/payApi.test.ts` |
| The payment screen: paid only from the server, both phones' ways back, 2-minute wait, 404, expired, cancelled, server down, 409, 502, 429, unsafe checkout address, idempotency keys, a second try | `__tests__/PayScreen.test.tsx` |
| Token shape, money as text, the checkout allow-list, release vs development | `__tests__/lib.test.ts` |
| Waiting for the server's word | `__tests__/poll.test.ts` |
| Every text colour pair at 4.5:1 or more | `__tests__/contrast.test.ts` |
| "Request a call-out": the form's rules, every status code of the enquiry contract 1.1, the body sent | `__tests__/enquiryApi.test.ts` |
| The request screen: every problem at once, the server's 400 beside its field, no answer never read as sent, one key per form | `__tests__/RequestScreen.test.tsx` |
| Accounts: every status code of section 10, its own header, token shape | `__tests__/accountApi.test.ts` |
| Sign-in screen: code steps, the minute before a new code, a 401 forgets the token, server down keeps it, sign-out | `__tests__/AccountScreen.test.tsx` |
| The session in secure storage, this device only | `__tests__/secureSession.test.ts` |
| Documents: section 11's shape, money as text, and the link allow-list (look-alike hosts, other pages, user-info tricks) | `__tests__/documentsApi.test.ts` |
| The documents list: statuses, Open and PDF, no link no button, empty, a 401 hands back to sign-in, server down | `__tests__/DocumentsList.test.tsx` |
| Push: every status code of section 12, the token rule, a tapped notice opens Your account only | `__tests__/pushApi.test.ts` |
| "Turn on notifications": nothing asked before the tap, per-sign-in choice, refused, not available, server off, 401, turning off | `__tests__/NotificationsCard.test.tsx` |
| The phone's side: channel before asking, "current" never asks, a build without Firebase, the choice kept as a hash | `__tests__/phoneNotifications.test.ts` |

## On a phone, today, with Expo Go

No Expo account is needed. On a computer with Node 22.13 or later: `npm ci`, then `npx expo start`, and scan the
QR code with the Expo Go app on a phone on the same Wi-Fi. The start screen shows **Try the demo** in this kind of
build: every payment screen with invented data, no server, no charge (`src/demo/demoDeps.ts`). A store build has
no such button, and its `/demo` address goes home. Payment links opening the app need a real build (decision 0001).

## Against a real Manager API (by hand)

`__tests__/contract.live.test.tsx` runs the app's own code against the Manager API in Development, with its
fake gateway. It is skipped unless pointed at an address on this machine.

1. In `rams-elec-manager-app`, start a throwaway PostgreSQL and the API in Development, as that repository's
   own documentation describes.
2. Make four payment links there (staff app, Swagger, or the staff endpoint) with invented data.
3. Run, with the four tokens:

```bash
CONTRACT_API_BASE=http://127.0.0.1:5601 CONTRACT_TOKENS=t1,t2,t3,t4 npm run test:contract
```

It reads, starts a checkout, presses the fake gateway's buttons (paid, declined, R1 short), and checks the
app's reading of each result. The last test renders the payment screen and pays end to end.

"Request a call-out" needs no links: with `CONTRACT_API_BASE` alone, it sends a request twice with one key and
expects the same answer, and checks a 400 by field. Five requests per visitor per 10 minutes are allowed, so
leave ten minutes between runs.

Accounts need one invented customer on the local API first (added by staff there, with a number such as
`+27 00 000 0301`), then `CONTRACT_ACCOUNT_PHONE="+27 00 000 0301"` beside `CONTRACT_API_BASE`. In Development the
API's codes go to a fake sender, which the test reads; nothing is sent. One code a minute per number, so wait a
minute between runs. Add `CONTRACT_ACCOUNT_INVOICE=INV-…` to check that one of that customer's invoices is listed
and its page opens (pay a call-out fee for them on the fake gateway first, and start the API with
`Payments__DevelopmentBaseUrl` set to its own address, so its links match `CONTRACT_API_BASE`).

The API limits how many checkouts one visitor may start in a while. Run it once with fresh links, and wait
about ten minutes before a second run; otherwise the second run's checkouts are refused with 429, which is
the API doing its job, not the app failing.

## The generated native projects

`npx expo prebuild` was run once in a scratch copy on 28 December 2026 (not committed; Expo generates them at
build time). The Android manifest asked for the internet only once vibration was blocked, claimed
`https://api.ramsatelec.co.za/pay` with `autoVerify`, and allowed plain HTTP in debug builds only. The iPhone
project had the `applinks:api.ramsatelec.co.za` entitlement and refused arbitrary plain HTTP. After Phase 3's
icons, a second run produced the splash logo for each Android density on the `#12131B` ground, and an opaque
1024 × 1024 iPhone icon (Apple refuses icons with transparency).

With `expo-secure-store` added for accounts (decision 0008), a third run on 28 December 2026 again asked for the
internet only on Android, and set the plugin's backup rules (`fullBackupContent`, `dataExtractionRules`) so the
session is not restored onto another phone. The iPhone project gained no Face ID permission text
(`faceIDPermission: false`: the app never asks for Face ID).

With `expo-notifications` added (decision 0010), a fourth run on 28 December 2026: the app's own Android manifest
still asks for the internet only, removes vibration and start-at-boot, and points Firebase at the `service`
channel and a monochrome icon. `POST_NOTIFICATIONS` comes from the library when the build merges it, with what
Firebase Messaging adds; **the merged manifest was not seen** (no Android SDK here). The iPhone entitlements gained
`aps-environment: production`; no background modes.

## Not testable here

- The link opening the installed app (App Links, Universal Links). That needs a development build on a phone
  and the store fingerprints on the server (decision 0001).
- The browser sheet itself, and coming back to the app on a real phone.
- Any notification on a real phone: asking, the token, a notice arriving, a tap opening Your account. Needs a
  build with the Firebase file and Apple key, which needs the owner's accounts (question 13).
- Screen readers and very large text on a real phone. The tests check labels, roles and contrast only.
- Peach Payments, even its sandbox: there is no account yet.
