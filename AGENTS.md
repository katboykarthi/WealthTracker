# WealthTracker contributor guide

Read [the original brief](docs/MASTER_PLAN.md) and [current progress](docs/PROGRESS.md) before choosing work. The personal-use scope takes priority over the eight-phase backlog. Verify each update and record evidence and remaining gaps in the checklist. Make one commit for the entire phase only after its scope and checks are complete. Check Git status and fetch origin first. Preserve local changes and the separate Essentials worktree. Avoid force pushes. Keep release actions for phase 8 with passing required checks, repository permission and a rollback path.

## Working agreements

- Keep React and existing user workflows working through incremental changes. Use feature folders for new domain logic and shared tokens and accessible primitives for recurring UI. Use Material Symbols Rounded, logical CSS properties and reduced motion. Check narrow screens, keyboard focus, light, dark and black surfaces.
- Treat the financial record as user-owned. Keep existing IDs, dates and auth identities. Use integer minor units with an explicit currency for new ledger amounts and decimal precision for quantities. Test rounding, time zones, imports, duplicate events, transfers and reconciliation with synthetic fixtures.
- Keep authentication, loading, failure and empty records distinct. Never write defaults after failed reads. Enforce ownership or membership on the backend. Require backup, dry run, reconciliation and rollback before migrations. Get explicit approval for paid services, irreversible production changes or removing existing features.
- Keep secrets, real statements, user data, local env files and generated deployments out of commits. Never send financial information to an AI provider by default. Use public reference documentation and independently implemented designs. Record source URLs and distinguish verified capabilities from proposals.
- Keep intermediate updates uncommitted, including across sessions. Inspect the staged diff. Do not amend unrelated changes or publish a preview to production. Update the relevant audit, decision or verification records when behavior changes.

## Local verification

Use the root lockfile with `npm ci` for a fresh checkout. Choose [checks by change](docs/VERIFICATION.md#personal-use-checks). For broad code changes run `npm run lint`, `npm test` and `npm run build`. This repository currently tracks a historical build, so set `BUILD_PATH` to a fresh directory outside the checkout before building. For browser checks, install `npm ci --prefix qa` then run `npm --prefix qa run check` with Chrome installed. This separate QA bundle supplies synthetic data, intercepts network requests and writes ignored screenshots under `artifacts/v2/current`. Inspect affected screens in addition to automated checks. Never use a real account to generate fixtures.

For changes to profile reads, writes or field validation, run `npm --prefix qa run firestore` with the Firebase CLI, Java and the Firestore emulator installed. Use the demo configuration in `qa` only. It is isolated from the live project and is not a deployment configuration.


## Parallel checkouts

Follow [branch ownership](docs/AGENT_COORDINATION.md). Use assigned worktrees for edits and the phase handoff for the single integration commit. Only Codex integrates verified work into rebuild/wealthtracker-v2.
