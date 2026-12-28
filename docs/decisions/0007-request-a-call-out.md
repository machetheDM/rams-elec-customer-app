# 0007. "Request a call-out" posts to the website's enquiry endpoint

**Status:** PROPOSED, 28 December 2026, for the owner's review. Built on the owner's request of 28 December 2026
for the later features. Rule ARC-1.

## The question

A customer who opens the app without a payment link may want to ask for work. Where does that request go, and
what does the app need from the Manager app for it?

## Decision

A native form in the app posts to the **website's enquiry endpoint** (`POST /api/website/enquiries`), the
contract the Manager repository already owns (`docs/integration/website.md`). The app sends the same body as the
website, plus one optional field the Manager repository added for this, **`source: "app"`** (contract version
1.1). Staff see these requests in the same list as website enquiries, marked "from the app".

- No sign-in is needed, as on the website.
- The form asks for what the website asks for and nothing more: name, phone, optional email, suburb or town, the
  kind of work, what is wrong, how to reply, and consent.
- The consent wording is the website's, with "enquiry" changed to "request" (`src/constants/enquiry.ts`). It is
  sent with a version, `app-2026-12-28`, so the server records which words were agreed to.
- Nothing typed is saved on the phone. Leaving the screen forgets it (rule 6).
- Emergencies are pointed to the phone first: the form is not watched around the clock.

## Why not the alternatives

| Option | Why not |
|---|---|
| **A new endpoint just for the app** | A second public write endpoint to defend, with the same fields, limits and staff screens. The existing one already has the rate limits, the hourly cap, the switch and the staff workflow |
| **Open the website's form in the app** | The website's form is in an open pull request on the website repository, not live. Even once live, a web view is what this app refuses for payments (rule 4); a page in the browser sheet would leave the app for a one-screen form |
| **No `source` field** | Staff would not know which form a request came from, so a call-back could not say "about your request in the app". Adding an optional field is a minor contract change; nothing the website sends changes |

## What `source` is not

It is a **label for staff**, not a credential. Anyone can send `"app"`. In particular it never skips the
website's bot check (Cloudflare Turnstile), and a test in the Manager repository pins that.

## Open: the bot check, for the owner

Turnstile is **off by default** on the server. The app cannot show the Turnstile widget, so **if the owner switches Turnstile on,
requests from the app are refused** (403) and the app tells the customer to phone. The options, for the owner to
choose before Turnstile goes on:

1. **Leave Turnstile off.** The endpoint still has five per visitor per 10 minutes, 60 an hour in all, a switch,
   and staff who call each request back. Cheapest; spam costs staff time.
2. **Turnstile inside the app**, in a page made for it. Cloudflare documents this for mobile apps, but it means a
   web view for that page, and a second site key.
3. **Google Play Integrity and Apple App Attest**: the phone proves the request comes from the real app. Strongest,
   and the most work: both need store accounts and server-side checks.

Recommendation: **1 until spam is seen**, then **3**, because it adds no web view and protects the later features too.

## Consequences

- The Manager API must be deployed with contract 1.1 before a released app uses this screen. On an older server
  the request is refused with a 400 about `source`, which the app shows as "phone us".
- The store privacy answers now include contact details and the message the person types
  (`docs/store/`).
- Until the website's form is merged, the consent wording is copied from an unmerged branch; if the website's
  wording changes before it merges, the owner decides whether the app follows.
