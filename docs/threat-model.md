# Threat model: paying the call-out fee

**Version 1, 23 December 2026, written before any app code (rule ALL-2); app side updated 28 December 2026.**
The server's controls are built in the private Manager repository and not deployed; the app's are in
"The app's part" below. Nothing is live. Notes about the live system are kept in the private Manager repository. Review it when the gateway is chosen, before the first deploy,
and after any change to the contract.

## What we protect

1. **Customers' money.** Nobody pays a criminal thinking it is us, and nobody pays twice.
2. **The company's money.** Nothing shows as paid unless the gateway holds the money.
3. **Customers' personal information**, under POPIA.
4. **The company's name.** A fake payment SMS in its name costs trust even if no system was touched.

## Who would attack, realistically

| Who | Wants | Skill |
|---|---|---|
| **SMS fraudster** | To send a look-alike message and collect money or card details | Low. **The most likely by far** |
| **Dishonest payer** | The work without paying: a fake "paid" screen or a changed amount | Low |
| **Opportunist with a forwarded link or found phone** | Someone's details | Low |
| **Bot** | To guess tokens, test stolen cards, or run up SMS costs | Medium |
| **Insider or stolen staff phone** | To send requests, hide a payment, or redirect money | Medium |
| **Someone with a stolen gateway or server key** | Refunds, payouts, false confirmations | Medium, highest damage |

## Where trust changes hands

```
Customer's phone ──(1)── Manager API ──(3)── database
       │                     │
      (2)                   (4)
       └────── Gateway ──────┘        Staff app ──(5)── Manager API
```

(1) and (2) are fully untrusted. (4) is trusted only after a signature **and** a lookup. (5) is a signed-in
person, limited by role.

## Threats and answers

| # | Threat | Answer | Left over |
|---|---|---|---|
| T1 | **Look-alike SMS**: "Rams @Elec: pay your call-out fee" with a criminal's link | Staff say on the call that a link is coming, how much, and that it starts `api.ramsatelec.co.za`. The SMS names the exact amount. The page always shows the phone number. We never ask for card details by phone or SMS | **High.** No code stops someone else sending an SMS. The spoken warning is the main defence, so staff must do it |
| T2 | A look-alike **app** in the stores | Publish under the company's name. Report copies to the stores | Medium |
| T3 | **Token guessing** | 192 random bits, as the Manager app's other customer links already use, a rate limit, and the same 404 for "wrong" and "off" | Very low |
| T4 | **Link forwarded, photographed or read from a lost phone** | It shows an amount and no name, number or address. It expires, and staff can cancel it. The worst a holder can do is pay | Low |
| T5 | **Token leaks** through logs, previews or the gateway's page | Header instead of address on API calls, `no-referrer`, `no-store`. Request logging must drop the query string of `/pay` | Low. The gateway sees the return address, token included |
| T6 | **Forged "paid" notification** | Signature over raw bytes in constant time, then our server asks the gateway itself | Very low without the key |
| T7 | **Replayed notification** | Unique index on the gateway's event id; a second one records nothing | Very low |
| T8 | **Amount tampering** | The amount is never accepted from outside. The confirmed amount, currency and reference must equal ours | Very low |
| T9 | **Fake success**: a screenshot, or opening the return address by hand | Returning proves nothing. Technicians check the staff app, **never the customer's phone** | Medium: depends on people |
| T10 | **Test payment accepted as real** | Live or test mode is part of the match. Production refuses to start with a test key or the fake gateway | Low |
| T11 | **Paid twice**: two checkouts, or cash as well | A warning before a second try. The second payment is kept and flagged for refund, never dropped | Low |
| T12 | **Paid but never confirmed**: our server was down | The gateway retries, and our own hourly check asks about every open checkout for 3 days | Low. An outage longer than 3 days needs a person to compare with the gateway's list |
| T13 | **Card testing** with stolen cards | A checkout needs a valid token; 10 per request; the gateway's own fraud checks | Low |
| T14 | **SMS pumping** | Only signed-in staff can send. A cap on resends | Low |
| T15 | **Stolen staff phone** | The staff app holds no gateway key. A password reset ends sessions, as the Manager app already does. Amount ceiling. Refunds are not possible from the app | Medium: they could send requests, but the money still reaches the company |
| T16 | **Stolen gateway key** | Only in the server's `.env`, typed by the owner. Never in a repository or an app. Two-factor sign-in on the gateway account. Know how to replace the key before going live | Medium, **highest damage** |
| T17 | **Payout account changed** at the gateway | Only the client holds that login, with two-factor. Changes alert the client's own email | Medium |
| T18 | **Poisoned dependency** in the app | Lock file, few packages, dependency and secret scans that block (DSO-2), actions pinned by commit (DSO-3) | Medium |
| T19 | **Refund fraud**: "I paid twice", or a refund to another account | Refund only through the gateway, to the original card or account, by one named person | Low |

## The app's part (Phase 2, 28 December 2026)

WIRED means built and tested here, not yet run on a phone (rule ALL-1).

| Threat | What the app does | Status |
|---|---|---|
| T1 look-alike SMS | Any address other than `/pay` gets "This isn't one of our links … don't pay it". Every error screen shows the phone number from the app's own constants, never one from a server answer | WIRED: `src/app/+not-found.tsx`, `src/components/ui.tsx` |
| T5 token leaks | The token goes in a header, is never logged (lint refuses `console`), and is never stored | WIRED: `src/lib/payApi.ts`, `eslint.config.js` |
| T8 amount tampering | The app never sends an amount; it shows the server's string as it is | WIRED: `src/lib/payApi.ts`, `__tests__/payApi.test.ts` |
| T9 fake success | "Paid" appears only from the server's `status: "paid"` with a time. Coming back from the gateway only starts a re-read; after 2 minutes the screen says not to pay again and to phone | WIRED: `src/components/PayScreen.tsx`, `__tests__/PayScreen.test.tsx` |
| T11 paid twice | A warning, and a second press to confirm, before another try while a payment is being confirmed. One idempotency key per press, reused on a retry | WIRED: `src/components/PayScreen.tsx` |
| A look-alike checkout page | The app opens only `https://secure.peachpayments.com` in a release, in the system browser sheet with its address bar | WIRED: `src/lib/checkoutUrl.ts` |
| T18 poisoned dependency | Lock file, `npm ci`, a blocking audit of shipped packages, actions pinned by commit | WIRED: `.github/workflows/ci.yml`, `scripts/audit-shipped.mjs` |

## Request a call-out (decision 0007, 28 December 2026)

The app posts to the website's enquiry endpoint. Its threats are the website form's, already answered in the
Manager repository; this is what changes with the app.

| # | Threat | Answer | Left over |
|---|---|---|---|
| T20 | **Spam or a bot** through the app's path | The same endpoint and limits as the website: five per visitor per 10 minutes, 60 an hour in all, a switch, a 16 KB limit. `source: "app"` skips nothing | Medium while the bot check is off: the app cannot show Turnstile (decision 0007 lists the options) |
| T21 | **A request in someone else's name**, to annoy them or waste a call-out | Staff phone the number back before anything is booked. Nothing becomes a customer or a job by itself | Low |
| T22 | **Personal details left on a shared phone** | Nothing typed is saved; leaving the screen forgets it | Very low |

| Threat | What the app does | Status |
|---|---|---|
| T20 | Never claims a request was sent unless the server answered 201 or 200; on no answer, says it cannot tell and that sending again is safe (same key) | WIRED: `src/components/RequestScreen.tsx`, `__tests__/RequestScreen.test.tsx` |
| T22 | The form's state lives in the screen only | WIRED: `src/components/RequestScreen.tsx` |

## Customer accounts (decision 0008, 28 December 2026)

| # | Threat | Answer | Left over |
|---|---|---|---|
| T23 | **SMS pumping**: bots ask for codes to run up SMS costs | Codes go only to numbers on file. One a minute and five a day per number, five requests per visitor per 10 minutes, and an hourly cap across everyone | Low: the hourly cap is the most it can cost |
| T24 | **Finding out who is a customer** by asking for codes | The same answer for every number, the SMS sent after the answer, one refusal message for everything | Very low |
| T25 | **Guessing a code** | Six digits, five tries per code, ten minutes, one use, ten sign-in tries per visitor per 10 minutes. Guesses sent together each count | Very low: five in a million per code |
| T26 | **A recycled number**: the network gives a former customer's number to someone new | Staff block the customer, which ends every session. The SMS goes only to the number on the record | **Medium** until staff have a screen for it (PLANNED) and update numbers they learn have changed |
| T27 | **"Read me the code"**: a caller pretends to be the company | The SMS and the screen both say the company never asks for it | Medium: depends on people |
| T28 | **Stolen or shared phone**, still signed in | The session ends after 30 days unused. Staff can sign a customer out everywhere. What it shows is the customer's own documents | Medium for an unlocked phone |
| T29 | **Session token stolen** from the phone or the database | On the phone: secure storage, this device only, while unlocked. On the server: only a hash is stored. Never in a log | Low |
| T30 | **A customer session used as staff**, or the reverse | Different header and table; tests over HTTP check both directions | Very low |

| Threat | What the app does | Status |
|---|---|---|
| T24 | The code screen says "If that number is on our records…", whatever the answer | WIRED: `src/components/AccountScreen.tsx` |
| T27 | "We will never phone or message you to ask for this code" on the code screen | WIRED: `src/components/AccountScreen.tsx` |
| T28, T29 | The token alone is kept, in secure storage (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`); a 401 forgets it; signing out tells the server and forgets it | WIRED: `src/lib/secureSession.ts`, `__tests__/secureSession.test.ts`, `__tests__/AccountScreen.test.tsx` |

## The customer's documents (decision 0009, 28 December 2026)

| # | Threat | Answer | Left over |
|---|---|---|---|
| T31 | **Someone else's documents**: a signed-in customer asks for another's | The request carries no customer id; the server reads only the session's own customer. Checked over HTTP in the Manager repository | Very low |
| T32 | **A redirected link**: a confused or tampered answer points "Open" at a look-alike page | The app opens only the three document pages on the API's own address, with a token and nothing after it | Very low |
| T33 | **More shown than the customer had**: drafts, cancelled invoices, withdrawn letters | The server lists only what was issued; the app shows only what it is sent | Low |

| Threat | What the app does | Status |
|---|---|---|
| T32 | Links outside the allow-list are dropped; the document stays listed without an Open button | WIRED: `src/lib/documentsApi.ts`, `__tests__/documentsApi.test.ts` |
| T28 | Documents are read each time and never kept; a 401 while reading them signs the app out | WIRED: `src/components/DocumentsList.tsx`, `__tests__/AccountScreen.test.tsx` |

## Push notifications (decision 0010, 28 December 2026)

| # | Threat | Answer | Left over |
|---|---|---|---|
| T34 | **A lock screen tells a stranger** what someone paid or owes | Two fixed notices with no name, amount or number; the details are in the app after opening | Very low |
| T35 | **Notices reach the wrong person**: a phone passed on, or another person signs in | One phone per session; signing out, staff ending sessions and the block forget the phone; the choice is per sign-in; a token moved to another session leaves the first | Low |
| T36 | **A notice as a lure**: a tapped notice opens an address of someone's choosing | The app opens only Your account, from a fixed list, whatever the notice carries | Very low |
| T37 | **Push keys stolen from the server** let someone send notices that look like ours | Keys only in the server's `.env`, one made for this job (SEC-3); the app trusts nothing in a notice except which screen to open | Medium if the server is taken; the keys can be withdrawn at Google and Apple |
| T38 | **Marketing slipping in** through the notification path | Only two kinds exist in the server's code; any new kind is a contract change and a decision | Very low |

| Threat | What the app does | Status |
|---|---|---|
| T36 | A tapped notice opens `/account` only when it says `screen: "account"`; anything else opens nothing | WIRED: `src/lib/pushApi.ts`, `__tests__/pushApi.test.ts` |
| T35 | The choice is kept as a hash of the session; a new sign-in starts with notifications off | WIRED: `src/lib/phoneNotifications.ts`, `__tests__/phoneNotifications.test.ts` |
| T34 | No permission is asked until the tap; the card says what will be sent | WIRED: `src/components/NotificationsCard.tsx`, `__tests__/NotificationsCard.test.tsx` |

## Refunds and disputes: who does what

PLANNED, for the client to confirm.

| Step | Who |
|---|---|
| Customer asks for a refund by phone and quotes PAY-… | Staff note it on the request |
| Decide, using the client's refund wording | The client |
| Make it in the gateway's dashboard, to the original card or account | The client, or one named person |
| Close the case in the Manager app with a note | An admin |
| A card dispute reaches the gateway | The client answers. The request's history (sent, opened, terms version shown, confirmed) is the evidence |

## Before anything goes live

- [ ] A forged, a replayed and a wrong-amount notification are each shown to be refused, on a running copy
- [ ] A payment made while the server is stopped is picked up when it returns
- [ ] Two confirmations at the same moment record one payment
- [ ] The owner has replaced the gateway key once, as practice
- [ ] Staff have the words for T1 and the rule for T9
- [ ] The client's terms are in place; the build refuses to go out without them
