# Security controls: the app and who is responsible

**28 December 2026. The app's controls are built and tested (Phase 2), not yet on a phone.** WIRED names the
file that proves it (rule ALL-1). Nothing is released.

## The app against OWASP MASVS

Target: the L1 testing profile. Group names are from MASVS version 2.

| Group | What this app will do | Status |
|---|---|---|
| **MASVS-STORAGE** | Stores no customer data. The payment token stays in memory. The one thing kept is the sign-in session token, in the phone's secure storage for this device only, while unlocked (decision 0008). Nothing personal in logs, backups or crash reports. The only storage package is `expo-secure-store`, used for that token and a hash saying which sign-in turned notifications on, and lint refuses `console` in the app | WIRED: `src/app/pay.tsx`, `src/lib/secureSession.ts`, `eslint.config.js` |
| **MASVS-CRYPTO** | No home-made cryptography and no keys. Uses the phone's own TLS. Idempotency keys come from the system's random UUID | WIRED: `src/lib/deps.ts` |
| **MASVS-AUTH** | A payment link's token can only show or pay one request. Accounts (decision 0008): a one-time code by SMS to a number on file, checked on the server; a session token sent in its own header, never in an address, never the staff one. The server decides everything; the app never decides who is signed in | WIRED: `src/lib/payApi.ts`, `src/lib/accountApi.ts` |
| **MASVS-NETWORK** | A release build talks only to the production API over https and ignores any override. Android's release manifest leaves plain HTTP off (Expo turns it on for debug builds only). iPhone refuses plain HTTP except to the local network, Expo's default, which the release never uses because its address is fixed. No certificate pinning: Cloudflare rotates certificates, and a stale pin would stop every payment | WIRED: `src/lib/config.ts` |
| **MASVS-PLATFORM** | Android claims only `https://api.ramsatelec.co.za/pay`. The token's shape is checked before use. The gateway opens in the system browser sheet, from a fixed list of hosts. Document links open only when they are one of three pages on the API's own address (`src/lib/documentsApi.ts`). A tapped notice opens only Your account (`src/lib/pushApi.ts`). No web views (lint refuses the package) | WIRED: `app.json`, `src/lib/token.ts`, `src/lib/checkoutUrl.ts` |
| **MASVS-CODE** | Lock file, `npm ci`, a blocking audit of shipped packages, lint and type-check with warnings failing, current SDK 58 | WIRED: `.github/workflows/ci.yml`, `scripts/audit-shipped.mjs` |
| **MASVS-RESILIENCE** | **Left out on purpose.** The app holds no secret and cannot mark anything paid, so a tampered copy gains nothing | — |
| **MASVS-PRIVACY** | No analytics, no advertising ID, no tracking, no contacts or location permission. The generated Android manifest asks for the internet, and notifications once the customer turns them on (decision 0010); storage, overlay, vibration and start-at-boot are removed | WIRED: `app.json`, `package.json` |

## Who looks after each layer (rule SEC-2)

| Layer | Patching | Encryption | Logging | Backup |
|---|---|---|---|---|
| Customer's phone | Customer, Apple or Google | The phone | — | No data to back up |
| The app | This repository | TLS from the phone | None on the phone | Git |
| App stores and Expo builds | Apple, Google, Expo | Theirs; signing keys in the owner's accounts | Their consoles | The owner keeps the Android upload key safe |
| Gateway: card details, payment page | The gateway | The gateway | The gateway | The gateway |
| Cloudflare: domain, tunnel | Cloudflare | TLS to the visitor | Cloudflare | The owner holds the account |
| Manager API and its payment code | Manager repository | TLS via the tunnel | Payment audit rows (built, not deployed) | Git |
| Server and PostgreSQL | The owner | Manager repository (private) | Manager repository (private) | Manager repository (private) |
| Merchant account, refunds, payout details | The client | — | Gateway dashboard | — |

## One key per job (rule SEC-3)

| Key | Lives | Can do |
|---|---|---|
| Gateway key and webhook secret | Server `.env` only | Start and look up payments. Use a restricted key if the provider offers one |
| App signing keys | Expo and the stores | Sign releases |
| CI token | GitHub, read-only, per run | Read this repository |
| Release and store keys | The private deployment repository's protected environment, or Expo ([0005](decisions/0005-public-code-private-deployment.md)) | Build and submit a release |
| In the app itself | — | **No key at all.** Anything in an app is public |
