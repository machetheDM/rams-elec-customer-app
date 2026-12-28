# Google Play Data safety: DRAFT answers

**DRAFT for the owner, 28 December 2026.** From the code on this date. Google's own help pages could not be
read from this environment (support.google.com is blocked here), so **the category names and the exceptions
below are not confirmed at the source**. The Play Console form explains each question as it asks it: check
each answer there.

## Proposed answers

| Question | Answer | Why, in the code |
|---|---|---|
| Does the app collect or share any of the required user data types? | **Yes** | The payment record on our server (below) |
| Is all user data encrypted in transit? | **Yes** | A release build talks only to `https://api.ramsatelec.co.za` (`src/lib/config.ts`) |
| Do you provide a way for users to request that their data be deleted? | **Yes**: by phone or email (the privacy policy) | No account exists to delete in the app |
| Financial info → **Purchase history** | **Collected**, not shared. Required. Purpose: **App functionality** | Our server records that the fee was paid |
| Financial info → **Purchase history** (again) | Signed-in customers see their own invoices and receipts, read from our server, not kept on the phone. Same category as above | `src/lib/documentsApi.ts` |
| Financial info → User payment info | **Not collected by us.** Card details are typed on the gateway's page | `src/lib/deps.ts` opens the gateway in the system browser |
| Personal info → Email address | **Not collected today.** If a gateway that needs one is chosen, it is passed to the gateway, not kept by us: then check whether Google counts that as "shared" | `needsEmail` in contract section 2 |
| Personal info → **Name**, **Phone number** | **Collected** when someone requests a call-out, not shared. Optional for the app as a whole (only that form). Purpose: **App functionality** (we contact them) | `src/lib/enquiryApi.ts` |
| Personal info → **Email address** (again) | **Collected** if typed into the call-out form; optional | `src/lib/enquiryApi.ts` |
| Personal info → **Address** | Suburb or town typed into the call-out form. **Owner to check** whether Google counts a suburb as "Address" or "Approximate location" (it is typed, not measured) | `src/lib/enquiryApi.ts` |
| App activity → **Other user-generated content** | What is wrong, typed into the call-out form | `src/lib/enquiryApi.ts` |
| Personal info → **User IDs** | **Owner to check.** Signing in links the app to the customer record by the phone number already declared above; no other identifier is made | `src/lib/accountApi.ts` |
| Account creation | **No account is created in the app**: customers already on file sign in with a code. In the form, answer the account-deletion question with the phone and email route | decision 0008 |
| Device or other IDs → **Device or other IDs** | **Owner to check.** If a signed-in customer turns notifications on, the phone's push token goes to our server, to send two service notices. Purpose: **App functionality**. Optional | `src/lib/pushApi.ts`, decision 0010 |
| Location (measured), Contacts, Photos, Files, Crash logs | **Not collected** | The Android manifest asks for the internet and, on a tap, notifications (checked with `npx expo prebuild`, `docs/testing.md`) |

Shared with third parties: the payment itself is processed by the gateway, which the customer uses directly on
its own page. **Owner to confirm** in the form whether Google counts that as sharing by the app.

**Data is not used for advertising or marketing**, and the app has no third-party code that collects data.
