# 0002. Payment gateway: Peach Payments recommended, the client chooses

**Status:** ACCEPTED by the owner as the plan, 23 December 2026: build against a fake gateway first, then
Peach. The client still opens the account and can choose another provider. Rule ARC-1.

> **How far to trust the figures.** Read at the providers' own pages on 23 December 2026, except items
> marked **(s)**, which are search extracts. Every fee is "as published on 23 December 2026, confirm
> with the provider". **?** means not found.

## What it must do

1. Its own hosted payment page, so card details never touch our code.
2. A signed server-to-server notification, and a way for our server to ask "was this really paid?".
3. A sandbox with published test cards.
4. Card **and** instant EFT, because not every customer pays by card.
5. Refunds, including part of an amount.

## Comparison

Fees exclude VAT, except that Ozow's page did not say. The last column is plain arithmetic on an
**invented R500**, not the company's fee.

| | Card (local) | Instant EFT | Payout to the bank | Notification signing | Refunds | Card fee on R500 |
|---|---|---|---|---|---|---|
| **Peach Payments** | 2.95% + R1.50 | 1.5% + R1.50 | Next business day, free. Daily only after 2 weeks of trading | HMAC-SHA256 with a timestamp and an ID | API takes an amount. Part refunds not stated outright | R16.25 |
| **Paystack** | 2.9% + R1 | 2% (s) | T+2, free | HMAC-SHA512 (s) | Full and part (s) | R15.50 |
| **Yoco** | 2.95% + R2 (s) | Invoices only, not Checkout | 1–2 business days, free (s) | HMAC-SHA256 (s) | Full only in Checkout (s) | R16.75 |
| **Payfast** | 3.2% + R2 | Page contradicts itself: "2.0% (min R2.00)", but its R500 example is R12 | R8.70 each | **MD5** with a passphrase, plus source, amount and server checks | Full and part, R2 each. Some need the payer's bank details | R18.00 |
| **Ozow** | 2.85%, minimum R1 | 1.5%, minimum R1 | Next day | ? | R3 each | R14.25 |

Sandbox: confirmed for Peach and Payfast at the source, for Paystack and Yoco by search extract. Not
found for Ozow.

## Recommendation: Peach Payments

- Card, instant EFT and Capitec Pay on **one** hosted page. No setup or monthly fee.
- Its EFT fee is lower than Paystack's or Payfast's: R9.00 on R500.
- Its notifications are signed with a timestamp and an ID, so an old one cannot be replayed. It retries a
  failed notification for **30 days**, which matters if our server is ever down. Our server can also
  ask for a payment's status.
- An **email address is optional**. Most customers on file have none.
- Its documents could be read and checked. Paystack's could not (next section).

**What to confirm with Peach before signing:** that part refunds work for card and EFT; which documents it
wants (not found); and whether to build on Hosted Checkout V2 or its newer "Orchestration" checkout, which
its own page recommends for new work.

**For Phase 1:** notifications must be switched on in the dashboard. They arrive form-encoded, except the
first set-up message, which is JSON. A checkout page can be opened only **once**, so we create one
when the customer taps Pay and never send it by SMS.

**Close second: Paystack.** Its card fee on R500 is R0.75 lower. It pays out a day later, it needs an
email address (s), and its main site refuses automated reading, so its signing and refund rules here
are unchecked. If the client already prefers it, it is a sound choice. Its South African list asks for a CIPC
certificate and number, a bank confirmation letter no older than 6 months, and one director's details.

**Not first choice:** Payfast costs more per card payment, charges for each payout and signs with MD5, an
outdated hash. Yoco's hosted checkout has no EFT. Ozow is cheapest, but its signing was not found.

**Ask the company's own bank first anyway.** If it offers a hosted page, a signed notification and a
sandbox at a better rate, it deserves a second look. That is a phone call only the client can make.

Whichever is chosen, the client gives company documents to the gateway, **never to us**.

## Card security (PCI DSS)

The page redirects to the gateway, and the app opens the gateway's page in the system browser. Card
details never reach our code, so the expected self-assessment questionnaire is **SAQ A**, the smallest.
PCI SSC's FAQ 1588 says the script-attack criterion does not apply to a merchant whose page
redirects to the processor. It does apply to an embedded form, which is why we never frame the page.
**The gateway or the acquiring bank confirms the questionnaire**, not this document.

## The stores' rules on payments

- **Apple 3.1.3(e)**, read 23 December 2026: "If your app enables people to purchase physical goods or
  services that will be consumed outside of the app, you must use purchase methods other than in-app
  purchase to collect those payments, such as Apple Pay or traditional credit card entry."
- **Google Play Payments policy**, read 23 December 2026: Play billing "must not be used" where payment is
  mainly for physical goods or physical services.

A call-out fee pays a person to come to a building, so in-app purchase is not allowed for it.

## Consequences

- The Manager API gets one gateway interface with a fake for tests, so the choice can change later.
- The fake and test keys are refused in production.
- The contract keeps `needsEmail`, so choosing Paystack later would not change it. With Peach it is false.
- Before Phase 1: settle every **?** and **(s)** for the chosen provider.

## Sources

Read at the source, 23 December 2026:
[Peach fees](https://www.peachpayments.com/fees?country=za) ·
[Peach notifications](https://developer.peachpayments.com/docs/checkout-webhooks) ·
[Peach hosted checkout](https://developer.peachpayments.com/docs/v2-checkout-hosted) ·
[Peach checkout fields](https://developer.peachpayments.com/reference/post_v2-checkout) ·
[Peach status](https://developer.peachpayments.com/docs/v2-checkout-status) ·
[Peach refunds](https://developer.peachpayments.com/docs/checkout-refund) ·
[Paystack SA requirements and card fee](https://support.paystack.com/en/articles/2124418) ·
[Paystack payouts](https://support.paystack.com/en/articles/2125314) ·
[Payfast fees](https://payfast.io/fees) ·
[Payfast developers](https://developers.payfast.co.za/docs) ·
[Yoco online payments](https://www.yoco.com/za/online-payment/) ·
[Ozow pricing](https://ozow.com/pricing) ·
[PCI FAQ 1588](https://www.pcisecuritystandards.org/faqs/1588/) ·
[Apple guidelines](https://developer.apple.com/app-store/review/guidelines/) ·
[Google Play payments](https://support.google.com/googleplay/android-developer/answer/9858738).

Search extracts only (s):
[Paystack pricing](https://paystack.com/za/pricing) ·
[Paystack webhooks](https://paystack.com/docs/payments/webhooks/) ·
[Paystack refunds](https://paystack.com/docs/payments/refunds/) ·
[Paystack transactions](https://paystack.com/docs/api/transaction/) ·
[Yoco Core plan](https://support.yoco.help/en/articles/109451-core-plan) ·
[Yoco refunds](https://developer.yoco.com/guides/online-payments/refunding-a-payment).
