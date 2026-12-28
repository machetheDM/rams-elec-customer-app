# Store screenshots: the shot list

**Not taken yet.** No phone, emulator or browser can run here, and a drawing of the app would not be the
app. The shots come from a real build with invented data, by the owner or by the next session that has an
emulator.

## How

1. Install a **preview** build on an emulator or phone (`release-checklist.md`, step 4), or run a development
   build with `npx expo start`.
2. Press **Try the demo** on the start screen (development builds and Expo Go only; a release has no button,
   and its `/demo` address goes home). Each line opens one screen with invented data. Nothing there contacts a server, a gateway or a phone (`src/demo/demoDeps.ts`,
   tested in `__tests__/demo.test.tsx`).
3. Take the shots below. Keep the status bar clean (full battery, no notifications).

| # | Screen | Open | Shows |
|---|---|---|---|
| 1 | The link opened | `demo?state=open` | R650.00, "Call-out fee", reference PAY-2026-0042, the fee's wording, Pay |
| 2 | Paid | `demo?state=open`, then Pay | "Paid. Thank you", with the time and reference |
| 3 | Not confirmed yet | `demo?state=unconfirmed`, then Pay | "If money left your account, do not pay again", phone number |
| 4 | A link that has run out | `demo?state=gone` | "This link is no longer valid", phone number |
| 5 | Without a link | the app's start screen | How to get a link, hours, services |

The demo's fee wording says **DEMO TEXT** on purpose: the client's real wording must not appear until the
client has written it.

## Sizes the stores ask for

Confirm in each console when uploading; they change.

- **Google Play:** at least 2 phone screenshots.
- **App Store:** the console names the iPhone display sizes it needs on the day.
