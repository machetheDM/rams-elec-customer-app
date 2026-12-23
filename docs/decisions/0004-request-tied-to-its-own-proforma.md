# 0004. Each payment request has its own call-out proforma

**Status:** PROPOSED, 23 December 2026. The owner decides (question 3). Rule ARC-1.

## The question

Staff set the fee per job. What does the payment attach to in the Manager app?

## Recommendation

**Send payment link** on a job makes two things in one step: a proforma with one line, the call-out fee,
and the payment request for exactly that proforma. When the gateway confirms, the proforma is paid,
becomes an invoice, and the customer gets a receipt.

## Why not the other two

**Part-payment on the repair proforma.** This looks natural and does harm. In the code today:

- any money on a proforma closes its approval, so the customer could no longer accept or refuse the repair;
- any money on a proforma also **rejects the job's other proformas** as "not taken".

Paying a call-out fee would settle a repair the customer has not agreed to.
(The code is private; the proof is in the Manager repository's own notes.)

**A standalone request with no document.** The money would have no home. Receipts are made from invoices, and
the revenue charts count paid invoices only. The fee would be missing from both.

## Consequences

- The "other options" rule must learn that a call-out proforma is not an option. Otherwise paying the fee
  still rejects the repair proforma on the same job, and accepting the repair cancels an unpaid fee.
- Proforma payments need a payment method, which they do not have today.
- Each call-out uses one proforma number and one invoice number.
- **If the client credits the fee against the job**, staff enter the repair proforma with that already
  taken off. Doing it automatically waits for the client's answer.

The code changes are listed in the contract, which the private Manager repository owns.
