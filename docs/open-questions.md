# Questions for the owner: end of Phase 0

23 December 2026. No app code is written until these are answered. Write each answer and its date here.

| # | Question | Recommendation | Answer |
|---|---|---|---|
| 1 | **Link:** web page plus app, or app only? | Both ([0001](decisions/0001-what-the-link-opens.md)) | |
| 2 | **Gateway:** which one? The client signs up in the company's name | Peach Payments, after one call to the company's own bank ([0002](decisions/0002-payment-gateway.md)) | |
| 3 | **Fee:** per job, or a standard amount? What does it cover? Refundable, or credited to the job? The client writes the exact wording | Per job, on its own proforma ([0004](decisions/0004-request-tied-to-its-own-proforma.md)) | |
| 4 | **Store accounts:** will the company own them? Does it have a D-U-N-S number? | Yes, the company. Apply for the number now | |
| 5 | **Stack:** Expo? | Yes ([0003](decisions/0003-app-stack.md)) | |
| 6 | **Production:** is the hosting ready to take payments? | Settle it before any release. Details are in the private Manager repository | |

## Store accounts: what is known

- **Apple:** 99 USD a year. An organisation needs a D-U-N-S number, a work email on its own domain and a
  working public website. ([Apple](https://developer.apple.com/support/enrollment/), read 23 December 2026.)
  The company needs all three before it applies.
- **Google Play:** 25 USD once. An organisation account needs a D-U-N-S number, which can take up to 30 days.
  A new **personal** account must first run a test with 12 people for 14 days.
  ([Google](https://support.google.com/googleplay/android-developer/answer/13628312), read 23 December 2026; the 25 USD
  and the 12-person test are search extracts.)
