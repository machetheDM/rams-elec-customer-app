# 0003. Build the app with Expo (React Native, TypeScript)

**Status:** PROPOSED, 23 December 2026. The owner confirms (question 5). Rule ARC-1.

## Recommendation: Expo

The app must ship on iPhone, and nobody here has a Mac to build it on. Expo's cloud service builds and
signs iPhone apps. It shares TypeScript with the website and supports the links in decision 0001.

| Option | For | Against |
|---|---|---|
| **Expo** | iPhone builds with no Mac; same language as the website; store tooling | A second mobile stack; an Expo account |
| .NET MAUI 9 | Same stack as the staff app; could share its data types | iPhone builds need macOS. The staff app is Android only and has never been built for iPhone |
| Flutter | Mature and fast | A third language, with no link to either project |

## Consequences

- Money arrives as a string (`"650.00"`) and is only displayed. The app does no sums.
- The app and the staff app must be **separate installs**. The staff app is `za.co.ramsatelec.app`, so
  this one is proposed as `za.co.ramsatelec.customer`. It cannot change after publishing.
- Expo's free plan includes 15 Android and 15 iPhone builds a month.
  Everyday checks run on GitHub without Expo builds.
- Builds and signing keys live in the owner's or the company's Expo account, not in this repository.

## Sources

[Expo pricing](https://expo.dev/pricing) (read 23 December 2026),
[iOS without a Mac](https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac)
(search extract). Staff app facts come from the private Manager repository.
