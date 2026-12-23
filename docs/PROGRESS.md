# WealthTracker V2 progress

Work on `rebuild/wealthtracker-v2`. Follow [the master plan](MASTER_PLAN.md) §41. The summary roadmap groups phases 3 and 4 together. Keep this file updated in each implementation session.

## Phase checklist

- [x] 1. Discovery and risk reduction. Audit source, public documentation, architecture, build, calculations and visual baseline.
- [ ] 2. Foundation (started). Shared design tokens, theme, icons, motion, components, showcase and feature boundaries.
- [ ] 3. Application shell (targeted fixes only). Adaptive navigation, authentication, onboarding, layout and accessibility.
- [ ] 4. Existing screens. Preserve workflows and validate calculations and visual parity across all ten routes.
- [ ] 5. Financial expansion. Ledger, accounts, portfolio, planning, imports, market data, automation and sharing.
- [ ] 6. Advanced integrations. Consent-based AI providers, MCP, PWA and offline support.
- [ ] 7. Quality. Cleanup, security, accessibility, visual coverage and performance.
- [ ] 8. Release. Production build, PR, checks, merge, deployment, live verification and rollback evidence.

## 2026-12-23

Fetched both origins. WealthTracker starts from the previously pushed redesign at `96131094212bbf486ad193711d7119771fc8b3d1`. Default branch `main` was `94359b476e2b73f16bac9b603eb795ef69b7444d`. Essentials was inspected at `origin/main` without touching the local conflict. Saved the complete attachment in [MASTER_PLAN.md](MASTER_PLAN.md).

### Evidence and decisions

- [x] [Audit and cleanup findings](AUDIT.md) cover ten active routes, calculations, hooks, deployment and known risks.
- [x] [Essentials source map](ESSENTIALS.md) identifies 18 Compose references at `6dce7cd` and web translations.
- [x] [Workflow inventory](WORKFLOWS.md) compares 36 publicly documented workflows, tier evidence, gaps and acceptance tests. No private access.
- [x] [ADR 0001](architecture/0001-backend.md) retains Firebase Auth and Firestore, records the legacy schema, proposes profile-scoped ledger migration, and compares costs, hosting and market data. No migration, billing or provider enrollment.
- [x] [Verification](VERIFICATION.md) records the baseline, 14 passing tests, clean lint, production build, 20 before and 20 current viewport captures, eight navigation widths and two dashboard axe scans. Screenshots remain local under `artifacts/v2/`.

### Commits on the development branch

| Commit | Scope |
|---|---|
| `0d58b13` | Original prompt, contributor instructions and progress checklist |
| `f253659` | Isolated visual fixture, financial tests, lint, Hook cleanup |
| `e31a00c` | Cloud hydration guard, stale-session isolation and retryable changed-field saves |
| `63e6f31` | Shared rounded icons, five aligned destinations, theme controls, selected foreground and reduced dashboard motion |
| `985020c` | Local calendar-day filtering and end-of-day regression test |
| `63a75b5` | Allocation and Import contrast, accessible inputs and [local screenshot viewer](../qa/compare.html) |

### Resume with phase 2

1. Start from origin/rebuild/wealthtracker-v2 and check for local changes. Use [the design map](ESSENTIALS.md) and master sections 7–12, 32–33. The partial shell fixes do not complete the redesign.
2. Replace manual color mixing with a tested HCT generator, paired role contrast tests, device-local image extraction, validated hex entry and existing preference migration. Cover light, dark, AMOLED, system changes and reset.
3. Introduce typography, spacing, shape and motion tokens, a development-only showcase and connected list, switch, field, dialog, sheet and progress primitives. Migrate page icons incrementally. Extend the visual fixture to compare themes, landscape and focus states.
4. Carry the import date and duplicate issues, concurrent edits and rules verification forward as high-priority data work. Avoid adding more imports on top of the current name-based merging.

Pending release work includes the broader feature set, accounts and schema tests, AI configuration and MCP/API contracts, security review, full visual validation, PR, merge and deployment verification. Main and the live application are unchanged by this session.
