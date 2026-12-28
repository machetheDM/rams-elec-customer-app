# 0008. Customer accounts: a one-time code by SMS, for customers already on file

**Status:** PROPOSED, 28 December 2026, for the owner's review. Built on the owner's request of 28 December 2026
for the later features. Rule ARC-1. The server side is the Manager repository's contract, version 1.1, section 10.

## The question

The next feature shows a customer their own invoices, receipts and warranty letters. That needs to know who is
holding the phone. How does a customer prove it, and who can have an account?

## Decision

- **Who:** only a customer **already on the company's records**, by the phone number on their record. There is
  no sign-up. Nothing becomes a customer by itself, as everywhere else in the Manager app. A number that is on
  two records signs nobody in.
- **How:** the customer types that number; the server sends a **six-digit code by SMS**; the customer types it
  back. Ten minutes, one use, five tries.
- **Then:** the server hands the app a **session token** (256 random bits). The app keeps it in the phone's
  secure storage and sends it in its own header. Thirty days unused, or 180 days in all, and it ends.
- **Paying a link never needs an account** (rule 7). Accounts add to the app; they gate nothing that worked before.

## Why not the alternatives

| Option | Why not |
|---|---|
| **Passwords** | Customers who use the app once a year forget them, so a reset by SMS or email is needed anyway, and a password database is one more thing to lose. The code by SMS is what a reset would be |
| **A link by email** | Most customer records have no email address; every one that matters has a phone number |
| **A link by SMS** instead of a code | A link opened on another phone signs that phone in. A code must be typed into the app that asked for it |
| **Sign in with Google or Apple** | It proves an email address, which the records mostly do not have, so it cannot be matched to a customer |
| **The staff JWT, with a "customer" role** | One key would then sign both staff and customers (rule SEC-3). A customer session lives in its own table and header, and can read only its own customer's things |
| **Store the customer's name on the phone** | Rule 6. The name is read from the server each time the screen opens |

## Costs and risks, and the answers

- **Every code is an SMS credit.** One code a minute and five a day per number, five requests per visitor per
  ten minutes, and a cap per hour across everyone, set on the server. Numbers not on file cost nothing: no SMS goes.
- **"Is this number a customer?"** must not be answerable. Every well-formed number gets the same answer, the SMS
  is sent after the answer, and every refusal uses the same words.
- **Someone reads out the code** to a caller pretending to be the company. The SMS says the company never asks
  for it; so does the screen.
- **A number given to someone new** (South African networks reuse numbers): the new holder could sign in as the
  old customer. Staff can block a customer, which ends every session at once. That needs someone to know. Left
  over: medium until staff have a screen for it and the habit of using it (threat model T26).

## Consequences

- The app depends on one new native package, `expo-secure-store`, from the Expo SDK.
- The store privacy answers now include an account and its sign-in.
- **No staff screen for blocking yet.** The Manager API has it; a staff-app screen is PLANNED. Until then an admin
  uses the API.
- The SMS that carries a code is a service message, not marketing.
