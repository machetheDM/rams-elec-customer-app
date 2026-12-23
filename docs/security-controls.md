# Security controls: the app and who is responsible

**23 December 2026. No app code exists, so every app control is PLANNED.** When one is built, its status
changes to WIRED and names the file that proves it (rule ALL-1).

## The app against OWASP MASVS

Target: the L1 testing profile. Group names are from MASVS version 2.

| Group | What this app will do | Status |
|---|---|---|
| **MASVS-STORAGE** | Stores no customer data. The token stays in memory. Nothing personal in logs, backups or crash reports | PLANNED |
| **MASVS-CRYPTO** | No home-made cryptography and no keys. Uses the phone's own TLS | PLANNED |
| **MASVS-AUTH** | No accounts in version 1. The link's token is the only credential, and it can only show or pay one request | PLANNED |
| **MASVS-NETWORK** | HTTPS only; plain HTTP blocked on both systems. No certificate pinning: Cloudflare rotates certificates, and a stale pin would stop every payment | PLANNED |
| **MASVS-PLATFORM** | Accepts only `/pay` on our own domain and checks the token's shape. The gateway opens in the system browser sheet, from a fixed list of hosts. No web views | PLANNED |
| **MASVS-CODE** | Pinned dependencies with a lock file, blocking scans, checked input, current SDKs | PLANNED |
| **MASVS-RESILIENCE** | **Left out on purpose.** The app holds no secret and cannot mark anything paid, so a tampered copy gains nothing | — |
| **MASVS-PRIVACY** | No analytics, no advertising ID, no tracking, no contacts or location permission | PLANNED |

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
