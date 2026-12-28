# 0009. The customer's documents: a list from the server, each opening its own page

**Status:** PROPOSED, 28 December 2026, for the owner's review. Built on the owner's request of 28 December 2026
for the later features. Rule ARC-1. The server side is the Manager repository's contract, version 1.2, section 11.

## The question

A signed-in customer should see their invoices, receipts and warranty letters. How much of each does the app
draw itself, and what does it keep?

## Decision

- The app asks the server for a **list**: each invoice's number, date, total, what has been received, where it
  stands and whether there is a receipt; each warranty letter's number, dates and whether it is in force.
- **"Open" goes to the document's own page**, the same one its QR code opens, in the system browser sheet. The
  receipt is on the invoice's page, as it is on paper. A warranty letter also offers its PDF.
- **Nothing is kept on the phone.** The list is read each time the screen opens (rule 6).
- **The app opens a link only if it is one of the three document pages on the API's own address**, with a token
  and nothing after it (`src/lib/documentsApi.ts`). Anything else is dropped and the document is still listed,
  without an Open button.

## Why not the alternatives

| Option | Why not |
|---|---|
| **Draw each document in the app** | A second rendering of an invoice that must agree with the PDF and the page, line for line. The pages already exist, are read-only, and are what the company has printed QR codes to for months |
| **Download PDFs into the app** | Files on the phone are customer data at rest (rule 6), and the invoice has no public PDF today, only its page |
| **Keep a copy for offline use** | Rule 6, and a stale "Paid" or "To pay" is worse than "we can't reach our system" |
| **List proformas too** | They are offers, not records of work done. The customer gets each one by link already |

## Consequences

- What a customer sees in the app is never more than what the holder of each document's link already sees.
- The list depends on the server's public address. Without it the server sends no links, and the app shows the
  documents without Open buttons, never a dead link.
- No new permission or package.
