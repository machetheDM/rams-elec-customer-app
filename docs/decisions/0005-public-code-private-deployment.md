# 0005. Public code, and a private repository for deployment

**Status:** ACCEPTED by the owner, 23 December 2026. The details below are PROPOSED. It replaces the brief's
"private repository". Rules DSO-1, DSO-2, SEC-3.

## What the owner chose

Build in public. Finish with a public repository to show and a private one to deploy from.

## How we do it

| | This repository | Deployment repository |
|---|---|---|
| Visibility | Public, **and it stays public** | Private from its first commit |
| Made | Now | Just before the first release |
| Holds | App code, tests, CI, decisions, threat model | Release workflow, store settings, names of the secrets |
| Secrets | **None, test keys included** | In a protected environment, never in a file |
| Gets the code by | — | Checking out one reviewed commit of this repository |

## Why not switch this one to private at 90%

- **It does not undo anything.** Clones stay out there, and GitHub keeps public forks public.
- The showcase would vanish and need a second copy of the code. Two copies drift, and then the code on show
  is not the code that runs.
- On a free plan, a private repository loses protected branches and free code scanning, just before release.

## Is it safe?

The app is public anyway: anyone can unpack one from a store. The design already assumes that: no key in
the app, and only the server can say "paid". What must stay private is the live system, so facts about it go
in the private Manager repository.

## Cost

Standard GitHub runners are free for public repositories. A private repository is free to **have**. Only its
CI time is limited, by a monthly free allowance. The deployment repository runs only on a release, so it
should use little of it.

## Consequences

- Every push is a publication. The diff is read for private facts, not only scanned for keys.
- GitHub's secret scanning and push protection are on for this repository (checked 23 December 2026).
- CI here never uses a secret, so a pull request from a stranger cannot reach one.
- The client should know the company's name is on a public project.

## Sources

Search extracts, 23 December 2026:
[Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) ·
[Repository visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) ·
[Protected branches](https://docs.github.com/articles/about-protected-branches).
