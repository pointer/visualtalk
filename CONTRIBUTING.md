# Contributing to VisualTalk

Thanks for wanting to help. Two things to read first, then the practical bits
are at the bottom.

## 1. The licence, and why the CLA matters

The Community Edition is free software under the **GNU Affero General Public
License v3.0 (AGPL-3.0)** — see `LICENSE` and the additional terms in `EULA`.

VisualTalk is **dual-licensed**: the same code is also published as VisualTalk
Pro under `EULA-PRO`, and a commercial licence is available for closed-source or
rebranded use. That is only possible while the publisher holds, from everyone
who contributes, the right to licence the contribution under terms other than
the AGPL-3.0. So **every contribution needs the CLA in `CLA.md`** — it does not
take away your copyright; it grants the publisher a licence to relicense.

If you are contributing as part of your job, the CLA must be signed for the
organisation that owns the work.

## 2. The rules that decide whether a patch lands

- **Read `Guidance.md` first** — it is the canonical guide, and it is short.
  `AGENTS.md` is its index, and `docs/agent-playbook.md` is the operating manual
  (verification matrix, known baseline noise, trap catalogue).
- **Thin UI, fat core.** Business logic, JWT signing, persistence and secrets
  live in `src-tauri/src/`. The webview renders and invokes commands; it never
  holds a secret.
- **LiveKit stays behind `src/lib/`.** Components must not import
  `livekit-client` directly, and must clean up tracks and participants on unmount.
- **Plain JSX, Solid primitives.** No TypeScript, no `useState`/`useEffect`, no
  CSS modules; Tailwind v4 utilities only.
- **Dependencies are a decision.** Explain why, keep pnpm as the only package
  manager, never hand-edit a lockfile, and run `pnpm notices` afterwards.
- **A design change needs an ADR** in `docs/decisions/` (see its `README.md` for
  the format and the index). Do not re-litigate a settled decision in a PR.
- **Security, privacy and licence claims are not copy.** Words like
  "end-to-end encrypted", "no telemetry" or "open source" describe specific
  behaviour; if a change makes a published claim untrue, fix the claim in the
  same PR.

## 3. Before you open a pull request

```bash
pnpm install
cd src-tauri && cargo check && cargo test     # add --features e2ee only for Pro work
cd .. && pnpm build                            # the frontend must bundle
pnpm test                                      # node tests (vitest)
pnpm i18n:check                                # en/fr/es key parity
pnpm license:check                             # notices are up to date
```

There is no `pnpm lint` or `pnpm format`. Skim `git diff` before pushing: no
debug output, no secrets, no lockfile churn, no unrelated refactor.

## 4. Signing the CLA

Until a signing bot is configured, state this in your first PR description:

> I have read CONTRIBUTING.md and I agree to the CLA in CLA.md.

For an organisation, add the legal entity name and the person authorised to
sign. A maintainer will record it. **Do not open a PR with substantial code
before the CLA is agreed** — large contributions cannot be merged without it.
