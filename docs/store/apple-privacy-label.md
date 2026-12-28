# Apple App Privacy ("nutrition label"): DRAFT answers

**DRAFT for the owner, 28 December 2026.** From the code on this date and Apple's
[App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) page, read on 28 December 2026.
The owner enters these in App Store Connect. Recheck them whenever the app or the server changes.

## Apple's definitions that decide the answers (quoted)

- "'Collect' refers to transmitting data off the device in a way that allows you and/or your third-party
  partners to access it for a period longer than what is necessary to service the transmitted request in real
  time."
- Payment info: "If your app uses a payment service, the payment information is entered outside your app, and
  you as the developer never have access to the payment information, it is not collected and does not need to
  be disclosed."
- "'Third-party partners' refers to analytics tools, advertising networks, third-party SDKs, or other external
  vendors whose code you've added to your app." The app has none.

## Proposed answers

**Does this app collect data? Yes**, only the items below, and only to provide the app's function.

| Data type | Collected? | Why | Linked to the person? | Used for tracking? |
|---|---|---|---|---|
| Purchases → **Purchase History** | **Yes.** Our server records that the fee on a link was paid, against the customer the link was made for | App Functionality | **Yes**: the payment request belongs to a known customer | No |
| Contact Info → **Email Address** | **Only if** the gateway needs one (`needsEmail`). Peach, as planned, does not, so **No** today. Passed to the gateway, not kept by us; the gateway keeps it | App Functionality | — | No |
| Financial Info → **Payment Info** | **No**: entered on the gateway's page, never available to us (Apple's own exception above) | — | — | — |
| Contact Info → **Name**, **Phone Number**, **Email Address** (optional) | **Yes**, typed into "Request a call-out" | App Functionality (we contact them) | **Yes** | No |
| Contact Info → **Physical Address** | Suburb or town typed into the same form. **Owner to check** against Apple's wording | App Functionality | Yes | No |
| User Content → **Other User Content** | What is wrong, typed into the same form | App Functionality | Yes | No |
| Identifiers → **User ID** | **Owner to check.** Signing in links the app to the customer record; the phone number is the only identifier, declared above | App Functionality | Yes | No |
| Identifiers → **Device ID** | **Owner to check.** The push token goes to our server only if a signed-in customer turns notifications on. Apple's page lists "Device ID" for identifiers such as the advertising identifier; whether a push token counts is not stated there | App Functionality | Yes | No |
| Location (measured), Contacts, Usage Data, Diagnostics, Browsing History | **No** | — | — | — |

The internet address that our server uses for rate limiting is held in memory for minutes and not stored, so
by Apple's definition of "collect" it is not collected. **Owner to confirm** with the Manager repository's
logging settings before answering.

**Tracking: No.** No data is linked with third-party data for advertising, and nothing is shared with a data
broker.

## If something changes

- A gateway that needs an email: declare Email Address, App Functionality, linked.
- Crash reporting or analytics added: declare Diagnostics or Usage Data, and update this file.
