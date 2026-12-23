# Rams @Elec customer app

A customer who phones Rams @Elec for a repair gets a link by SMS, taps it, sees what the call-out fee covers,
and pays. The office sees the payment without checking a bank statement.

**Status, 23 December 2026.** The app itself is PLANNED: this repository holds decisions and security design.
The server side is built and tested with a fake gateway, in a private repository. It is not deployed. Nothing
here takes money.

| Read | For |
|---|---|
| [docs/open-questions.md](docs/open-questions.md) | What was decided, and what is still open |
| [docs/decisions/](docs/decisions/) | The five main choices, with the alternatives |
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
