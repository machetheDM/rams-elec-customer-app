# Personal information in the payment app (POPIA)

**DRAFT for the owner and the client, 23 December 2026. Not legal advice.** It describes the design. The
store privacy forms and the public privacy policy will be written from the code once it exists.

Rams @Elec (Pty) Ltd is the **responsible party**. The gateway, the SMS provider and the hosting companies
handle information on its behalf or, for card details, under their own duties.

| Information | Why | Where it is kept | Who sees it | How long |
|---|---|---|---|---|
| Name and phone number | To send the link. Already on file from the call | Manager database | Staff | **Client to decide** |
| Fee, reference, date, payment status | Proof of payment, accounting | Manager database | Staff, the accountant | **Client to decide**; tax law sets a minimum |
| Which terms were shown, and when | To answer a dispute | Manager database | Staff | With the payment |
| Email typed on the payment screen, if the gateway needs one | The gateway's receipt | Passed to the gateway, **not kept by us** | The gateway | The gateway's policy |
| Card or bank details | To pay | **Only at the gateway** | The gateway and banks | The gateway's policy |
| Visitor's internet address | To limit abuse | Memory only, for minutes | Nobody | Not stored by the payment code |
| **Request a call-out** (decision 0007): name, phone, optional email, suburb or town, the kind of work, what is wrong, how to reply, and which consent wording was ticked | To answer the request. Typed by the person, with consent | Manager database, with website enquiries | Staff; the office inbox gets an alert | **Client to decide** for requests that never become work (the same open question as website enquiries) |

| **Customer accounts** (decision 0008): which phone number signed in, when, sign-in codes (as a hash only), sessions (as a hash only), and an audit of sign-ins with no number in it | To show customers their own documents, and to stop misuse | Manager database | Staff (sessions and audit) | Codes: days. Sessions: until 30 days unused or 180 days. Audit: **client to decide** |

**On the phone:** nothing personal is saved, apart from the sign-in session (below). No analytics, tracking, location or contacts. What is typed into
"Request a call-out" stays in the screen's memory and is gone when the screen closes.

**Consent wording** for "Request a call-out" is the website form's, with "enquiry" changed to "request"
(`src/constants/enquiry.ts`, version `app-2026-12-28`). **The owner checks it before release.** It is a consent
to answer this request, not to marketing.

**The sign-in session** is a random token in the phone's secure storage, for this phone only. It is not personal
information by itself, but it opens the customer's documents, so it is treated like a key: it is deleted on
sign-out and when the server says the session has ended. The customer's name is never stored on the phone.

**The customer's documents** (decision 0009) are read from the server each time the screen opens and never
stored on the phone. Opening one shows its existing page, the same as its QR code.

**Push notifications** (decision 0010) are service messages only: "Payment received" and "Your warranty letter
is ready", with no name or amount. The customer turns them on with a tap, for that sign-in only, and can turn
them off in the app or the phone's settings. The server keeps the phone's push token while the sign-in lasts,
and a record of each notice (kind, when, whether it went) for 30 days. Google or Apple carries each notice to the
phone; neither is told what it is about beyond the fixed words.

**The sign-in code by SMS** is a service message to a number the customer typed, and costs the company a credit.

**A customer who wants their information seen, corrected or removed** phones +27 71 101 8493 or writes to
ramsatelec@gmail.com. Payment records the law requires must stay for as long as it says.

## Service message or marketing?

- **The payment link is a service message.** It goes to someone who phoned for work, about that work. It
  contains the company, the amount and the link, and nothing else.
- **"Get the app", "rate us", offers and news are marketing.** POPIA section 69 needs consent, or an existing
  customer who was given the chance to refuse, and an opt-out in every message.
- **Push notifications are service messages**: two fixed notices about the customer's own payment and letter.
- In the code these are separate paths. **Version 1 has no marketing path at all.** The words "Get the
  app" may appear on the payment page, never in the SMS.

The owner checks the SMS wording before it is used.

## For the client's lawyer or accountant

1. How long payment records and unanswered requests are kept.
2. The fee wording: what it covers, when it is refunded, and whether it is credited to the job. **The app
   cannot be released while this is empty.**
3. The seven-day cooling-off right for electronic transactions (ECT Act, section 44) and its exception for
   services begun with the customer's consent (section 42): does it apply to a call-out, and what should the page say?
4. The supplier details the ECT Act (section 43) wants shown before payment.
5. Whether the gateway stores data outside South Africa, and what that requires.
