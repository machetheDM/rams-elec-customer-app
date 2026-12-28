# Rams @Elec customer app

A customer who phones Rams @Elec for a repair gets a link by SMS, taps it, sees what the call-out fee covers,
and pays. The office sees the payment without checking a bank statement.

**Status, 28 December 2026.** The app is built and tested against the server with a fake gateway, and is on no
phone or store yet. The server side is built in a private repository and is not deployed. Nothing here takes
money.

What the app does today (WIRED, tested in `__tests__/`):

- The SMS link opens the payment screen, with the amount, what it is for and the client's terms.
- Pay opens the gateway's own page in the phone's browser sheet. Card details never enter the app.
- "Paid" shows only when the server says the gateway confirmed it.
- An expired or cancelled link, no signal, or the server being down each give a plain message and the phone
  number, and never a guess about the payment.

Getting it into the stores is prepared but needs the company's accounts: see
[docs/store/release-checklist.md](docs/store/release-checklist.md).

Run it: `npm ci`, then `npm test`. A phone needs a development build (an Expo account); see
[docs/testing.md](docs/testing.md).

| Read | For |
|---|---|
| [docs/open-questions.md](docs/open-questions.md) | What was decided, and what is still open |
| [docs/decisions/](docs/decisions/) | The six main choices, with the alternatives |
| [docs/testing.md](docs/testing.md) | What is tested, how, and what cannot be tested yet |
| [docs/threat-model.md](docs/threat-model.md) | Who would attack this, and the answer to each |
| [docs/security-controls.md](docs/security-controls.md) | OWASP MASVS, and who is responsible for each layer |
| [docs/popia-note.md](docs/popia-note.md) | Personal information |
| [CLAUDE.md](CLAUDE.md) | How to work here |

Two ideas carry the design. **Card details never touch our code**: customers pay on the gateway's own page.
**The app can never say "paid" by itself**: only the server can, after the gateway confirms it.

The app talks only to the Rams @Elec Manager API, through a written contract that the Manager repository owns.

## Public code, private operations

This code is public on purpose ([decision 0005](docs/decisions/0005-public-code-private-deployment.md)). It holds
no key, no customer information and nothing about the live system. The Manager app and the release settings
are private. Found a security problem? Email ramsatelec@gmail.com; please do not open a public issue.

No licence is given. The Rams @Elec name and logo belong to the company.
