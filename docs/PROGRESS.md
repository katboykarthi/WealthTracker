# WealthTracker V2 progress

Work on `rebuild/wealthtracker-v2`. Follow [the master plan](MASTER_PLAN.md) §41. The summary roadmap groups phases 3 and 4 together. Keep this file updated in each implementation session.

## Phase checklist

- [x] 1. Discovery and risk reduction. Audit source, public documentation, architecture, build, calculations and visual baseline.
- [ ] 2. Foundation (core implemented). Complete the remaining controls and migrate legacy components and page-local icons.
- [ ] 3. Application shell (implemented in synthetic sessions). Real sign-in, device accessibility and navigation history remain open.
- [ ] 4. Existing screens (underway). Dashboard and HDFC review updated. Continue through all ten routes and validate legacy calculations.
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
| `4cdc4fb` | Phase 1 handoff, audit, research, architecture and verification |
| `3c91086` | Generated palettes, device-local preview and image extraction, type, motion, controls and development gallery |
| `a35d0ab` | Dashboard summaries and charts, keyboard tabs, dialogs and expanded theme checks |
| `cdb162c` | Adaptive rail and dock, sign-in, loading, onboarding and recovery states |
| `48ca574` | HDFC review and undo, calendar-day validation, duplicate matching and deferred spreadsheet loading |

### Continuation on 23 December

Resumed at `63a75b5ac5bcaba1fd4c8035f88d9cc849b8556b` with two unpushed commits and the completed discovery notes. Fetched origin, checked the attached brief against the master plan, preserved the notes in `4cdc4fb` and saved the previous local viewport captures in `artifacts/v2/phase1`. The Essentials checkout still has the original conflict.

- [x] [Design system](DESIGN_SYSTEM.md) documents HCT roles, previous preference keys, local image selection, system font, reduced motion, controls and component locations. The local dashboard uses connected summaries and named tabs. The development gallery uses `#design-system`.
- [x] Entry gates keep loading, failed reads and onboarding separate. The 768 px rail starts compact. Mobile scrolling ends above the dock. Google identity and cloud writes use the existing hook.
- [x] [Statement review](IMPORTS.md) replaces HDFC name-based overwrites with append-only selection and batch undo. Invalid dates stay unposted. Excel processing loads on demand. No historical records or deployed rules were changed.
- [x] [Verification](VERIFICATION.md#foundation-shell-and-statement-review) covers 92 tests, lint, production build, 57 current synthetic captures, eight widths, 36 axe scans and 54 local comparison pairs.

### Resume with screen migration and data integrity

1. Fetch origin and check status on `rebuild/wealthtracker-v2`. Read [the design system](DESIGN_SYSTEM.md), [audit](AUDIT.md) and master sections 7–19, 32–41. Keep checks and generated files outside the tracked build.
2. Finish the legacy financial screens. Prioritize Assets, Liabilities, Net Worth, Income, Expenses and Insights. Replace fixed chart and summary colors, emoji and unlabeled filters. Use shared fields, dialogs, progress and keyboard controls. Verify long balances, real chart states, empty records, keyboard flow, zoom, landscape and reduced motion. Add screen-level regression tests before removing the compatibility styles.
3. Verify owner isolation and simultaneous edits against an isolated Firestore emulator. Prevent competing edits to one array from silently replacing records. Test document size before expanding import workloads. Add durable import history, account identities, transfer review and broker lot matching. HDFC undo currently lasts only until leaving the page.
4. Cross-check debt and goal balances between the dashboard and details. Complete allocation persistence. Remaining shared components include menu, slider, chip, accessible chart alternatives and table patterns. Real OAuth and production Firebase configuration still need isolated verification.

The ledger, remaining financial expansion, market providers, sharing, AI, MCP, PWA, security review, PR, merge and deployment remain pending. Main and production have not changed.
