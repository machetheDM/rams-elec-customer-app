# Questions for the owner and the client

Asked at the end of Phase 0, 23 December 2026. Write each answer and its date here.

| # | Question | Recommendation | Answer |
|---|---|---|---|
| 1 | **Link:** web page plus app, or app only? | Both ([0001](decisions/0001-what-the-link-opens.md)) | **Both.** Owner, 23 December 2026 |
| 2 | **Gateway:** which one? The client signs up in the company's name | Peach Payments, after one call to the company's own bank ([0002](decisions/0002-payment-gateway.md)) | **Peach planned, a fake one first.** Owner, 23 December 2026. The client still signs up |
| 3 | **Fee:** per job, or a standard amount? What does it cover? Refundable, or credited to the job? The client writes the exact wording | Per job, on its own proforma ([0004](decisions/0004-request-tied-to-its-own-proforma.md)) | **Per job, on its own proforma.** Owner, 23 December 2026. **Still open:** the client's wording, and the most a link may ask for |
| 4 | **Store accounts:** will the company own them? Does it have a D-U-N-S number? | Yes, the company. Apply for the number now | |
| 5 | **Stack:** Expo? | Yes ([0003](decisions/0003-app-stack.md)) | **Yes.** Owner, 23 December 2026 |
| 6 | **Production:** is the hosting ready to take payments? | Settle it before any release. Details are in the private Manager repository | |
| 7 | **App Review:** how do Apple's reviewers try a payment when the app only works from a real link? | A small real request that staff cancel after review, or a video. Never a card in the notes ([release checklist](store/release-checklist.md)) | |
| 8 | **Privacy policy:** where is it published? | On the company website, once its public pull requests are merged | |

## The later features (asked 28 December 2026)

| # | Question | Recommendation | Answer |
|---|---|---|---|
| 9 | **Bot check for "Request a call-out":** the app cannot show Turnstile. If Turnstile goes on, app requests are refused | Leave Turnstile off until spam is seen, then Play Integrity and App Attest ([0007](decisions/0007-request-a-call-out.md)) | |
| 10 | **Consent wording** for "Request a call-out" | The website form's wording, checked by the owner (`src/constants/enquiry.ts`) | |

| 11 | **Blocking a customer's sign-in** (a recycled number, a lost phone): the Manager API can, the staff app has no screen yet | Add the staff screen before accounts are switched on ([0008](decisions/0008-customer-accounts-by-sms-code.md)) | |
| 13 | **Firebase and Apple push keys** for notifications: who makes the Firebase project and the Apple key, and where `google-services.json` lives | The owner, under the client's accounts once they exist; the file in the private deployment repository ([0010](decisions/0010-push-notifications.md)) | |
| 12 | **Apple and accounts:** Apple asks apps that create accounts to let people delete them in the app. This app creates none (customers are added by staff) | Confirm with Apple's current guideline 5.1.1 before submitting; offer "ask us to delete" by phone and email meanwhile | |

## Store accounts: what is known

- **Apple:** 99 USD a year. An organisation needs a D-U-N-S number, a work email on its own domain and a
  working public website. ([Apple](https://developer.apple.com/support/enrollment/), read 23 December 2026.)
  The company needs all three before it applies.
- **Google Play:** 25 USD once. An organisation account needs a D-U-N-S number, which can take up to 30 days.
  A new **personal** account must first run a test with 12 people for 14 days.
  ([Google](https://support.google.com/googleplay/android-developer/answer/13628312), read 23 December 2026; the 25 USD
  and the 12-person test are search extracts.)
