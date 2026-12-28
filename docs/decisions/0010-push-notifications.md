# 0010. Push notifications: two service notices, asked for on a tap, sent by our own server

**Status:** PROPOSED, 28 December 2026, for the owner's review. Built on the owner's request of 28 December 2026
for the later features. Rule ARC-1. The server side is the Manager repository's contract, version 1.3, section 12.

## The question

A signed-in customer would like to know when their payment has arrived or a warranty letter is ready, without
opening the app to look. What do we send, who sends it, and when is the phone asked?

## Decision

- **Two notices, with fixed words**, and nothing else: "Payment received" and "Your warranty letter is ready".
  **No name, amount or invoice number**: a lock screen is read by whoever is nearby. Tapping one opens Your
  account, and only that screen (`screenFor` in `src/lib/pushApi.ts`).
- **Service messages, never marketing** (POPIA section 69). There is no path in the code for any other kind.
- **The phone is asked only when the customer taps "Turn on notifications"** in Your account, under words that
  say exactly what they will get. Never at start-up, never before signing in.
- **The choice belongs to one sign-in.** It is remembered as a hash of that session, so a new sign-in on the
  same phone starts with notifications off. Signing out, or staff ending the session, forgets the phone on the
  server.
- **Our server talks to Google (FCM) and Apple (APNs) itself**, with the phone's device token. No Expo push
  service, and no third party that sees who is notified or when.
- **Android:** the app makes a quiet channel, "Payments and letters" (no vibration, no badge), before asking,
  because Android 13 asks only once a channel exists. **iPhone:** alerts and sound only.

## Why not the alternatives

| Option | Why not |
|---|---|
| **Expo's push service** | One more company that sees which phone gets which notice, and one more account and key. Our server already has to hold the FCM and APNs keys for a store app |
| **Ask at start-up** | Most people refuse a request they do not understand, and the payment link (the app's main job) needs no notifications |
| **Amounts or names in the notice** | Lock screens are public. The app shows the details once opened |
| **Offers, reminders, "rate us"** | Marketing: needs its own consent and opt-out (POPIA section 69). Not asked for |
| **Keep the choice across sign-ins** | A phone passed to someone else, or a second person signing in, would inherit notices about the first |

## Consequences

- Android builds need the Firebase project's `google-services.json`. It identifies the Firebase project, so it
  belongs in the **private deployment repository** (decision 0005), not here. A build without it still works;
  "Turn on notifications" then says notifications are not available yet.
- New on Android: the notification permission (`POST_NOTIFICATIONS`), and what Firebase Messaging adds when the
  build merges its libraries. `RECEIVE_BOOT_COMPLETED` is removed (the app schedules nothing). New on iPhone: the
  push entitlement (`aps-environment: production`).
- The store privacy answers change: Apple and Google may count the push token as a device identifier (drafts
  updated, owner to check).
- **Nothing has been sent to a real phone.** The server's FCM and APNs code is built from Google's and Apple's
  documents and tested against recorded requests only.
