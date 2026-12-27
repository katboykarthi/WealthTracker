# Parallel development

## Phase 9 handoff

From `083ec37`, the UI handoff includes only `src/design-system/components/finance.css` and the final review notes in `docs/UI_PROGRESS.md`. Core integrated the skip link size and check, route loading, build ordering and plan compatibility. Gallery whitespace remains separate.

## Phase 7 and 8 handoffs

Phase 7 combined `820479c` with parent color inheritance at `439297a`. Phase 8 integrates `0513367` and the UI test report in `9cdf7ad`. Its storage failure was resolved on the combined branch by `862f4e0`. The [combined verification](VERIFICATION.md#phase-8-verification) supersedes the earlier handoff notes. Core owns the standalone QA scripts. Antigravity owns the Icon component, its test and the loan layout CSS.

## Phase 6 handoff

Integration applied the three-file Phase 6 UI patch to `93ec2ba` and verified it against `5497f06`. The combined icon component also guards against inherited object properties, with tests for invalid names in filled mode. The Phase 7 forced-colors change in `820479c`, gallery and line-ending edits remain separate. Use the combined checkpoint for future changes. The original UI audit in [UI progress](UI_PROGRESS.md) describes its own earlier test run.

## Phase 5 handoff

Core integrated the ten paths from the Antigravity Phase 5 handoff `fa71d29` against `56d5a82`. The combined version clarifies that the privacy switch hides the whole financial page while navigation stays available. The savings action now includes its visible label in the accessible name. Later icon, gallery and UI progress edits are separate work. Keep the UI-only commit archived and use the combined checkpoint for new work.

## Phase 4 handoff

The common starting point was `21929a6`. Codex integrated the eight-file Antigravity handoff `artifacts/v2/phase4-ui/phase4-ui-only.patch` with the five [workflow adapters](MASTER_PLAN.md#phase-4---corrections-and-planning-tools). Keep pre-existing formatting edits out of the handoff. The next work should use the combined checkpoint and preserve the archived Phase 3 UI commit.

## Phase 3b integration

All feature workspaces started from 34e124f. The prior UI commit 55ebf89 is archived locally. The seven-file Phase 3b handoff includes the portfolio review panels, component tests, styles, exports and UI progress. Core owns the adapters and online status hook. Do not reapply either handoff.

## Phase 3 handoff

Phase 2 is integrated at `22823c0`. Work from the [portfolio and history sequence](MASTER_PLAN.md#phase-3---portfolio-and-history) and [review contracts](UI_CONTRACTS.md#phase-3-portfolio-review). Preserve pending changes in older UI checkouts. Core owns cash comparison, receipt eligibility, the shared entry form, history validation and mixed page adapters. UI retains its existing isolated components, styling and tests. For the historical form, cover missing liabilities, negative net, source errors and the same-day warning. For loan matches, include duplicate dates, principal and interest, fees and the existing-expense case. Neither view should manufacture a ledger posting.

### Phase 3 integration

Codex applied the Core changes separately and verified all seven paths against the Antigravity handoff at `artifacts/v2/phase3-ui/phase3-ui-only.patch`. The seven files match the separate UI branch commit `55ebf89`. They are included in the single combined phase checkpoint. Do not apply the UI patch again. Preserve the original worktrees and their pending changes. Use the combined baseline for the next assignment. The instructions below describe the completed handoff.

### Antigravity assignment at 22823c0

Use `D:\Projects\WealthTracker-ui` on `dev/antigravity-ui` at `22823c0`. Phase 2 has already been integrated. The prior staged work is archived in the pre-sync stash. Leave it there. The five modified Core documents are a local handoff snapshot. Exclude them from the UI patch.

1. Work under `src/workflow-ui/debt-history-goals/` and record evidence in `docs/UI_PROGRESS.md`. Keep the existing named exports. Add a sibling `LoanExpenseReview.jsx` with the [controlled props](UI_CONTRACTS.md#loan-expense-review). Use synthetic examples and component tests. Do not edit routes, hooks, financial logic, QA scripts or storage.
2. In HistoricalSnapshotBackfillForm support an optional submitLabel defaulting to the current label. Show source as required and allow the parent to supply a review label. Cover empty source, unknown liabilities, same-day warning and negative net. Core owns final confirmation and persistence.
3. Check keyboard focus, pending and stale states, 320 and 1440 px and light, dark and AMOLED themes. Run lint and related Jest tests on changed and new UI files. Keep work uncommitted. Provide a UI-only patch including new files under ignored artifacts and list the patch path in UI_PROGRESS.md. Do not push or deploy.

## Phase 2 parallel assignments

Phase 2 started from `13c4839` in every checkout. Use the [money management sequence](MASTER_PLAN.md#phase-2---money-management) and [controlled views](UI_CONTRACTS.md#phase-2-money-management). The original Phase 1 assignments are complete. Live provider checks remain separate.

- **Core** works in `D:\Projects\WealthTracker-codex` on `dev/codex-core`. Start with category identity, validation and synthetic persistence tests. Supply computed totals, formatted values, view state, action handlers and route adapters. Review schema compatibility, restore and authorization before enabling writes.
- **UI** works in `D:\Projects\WealthTracker-ui` on `dev/antigravity-ui`. Continue from the local contract snapshot and existing panel drafts. Develop against synthetic props without waiting for a Core commit.
- **Integration** uses `D:\Projects\WealthTracker-integration` on `dev/integration`. Codex checks both diffs against the same baseline, integrates each path once and runs the phase exit checks. The contract Markdown belongs to Core even when present in the UI checkout.

## Workspace ownership

Read the relevant progress entry and contracts. During edits run lint and related Jest tests for changed and new paths. Run the matching browser filter for UI changes. Reserve unfiltered browser QA for release.
Use D:\Projects\WealthTracker as the common folder prefix.

| Suffix | Branch | Owner and responsibility |
| --- | --- | --- |
| (none) | rebuild/wealthtracker-v2 | Codex, verified integration only |
| -codex | dev/codex-core | Codex, finance, data, hooks, security, dependencies, QA and contracts |
| -ui | dev/antigravity-ui | Antigravity, design system, CSS, presentational components and component tests |
| -integration | dev/integration | Codex, merge and verify both branches |

## Antigravity assignment

Implement Phase 2 money management in the UI checkout only. Read AGENTS.md, [progress](PROGRESS.md), [design guidance](DESIGN_SYSTEM.md) and [the contracts and fixtures](UI_CONTRACTS.md#phase-2-money-management). Inspect status before editing. Preserve unrelated work. Use the existing Material controls and original WealthTracker copy, layouts and licensed icons.

1. Continue the panels in `src/workflow-ui/categories-rules/`, `budgets-recurrence/`, `activity-insights/` and `account-options/` under the same root. Use the existing category field in TransactionEntryForm and export completed panels from `src/workflow-ui/index.js`. Keep synthetic fixtures and component tests alongside the views. Use existing shared controls before extending them.
2. Follow [exclusive paths](UI_CONTRACTS.md#exclusive-edit-paths). Keep finance calculations, network access, storage, routes and mixed page JSX with Core. Request missing props in UI_PROGRESS.md and continue independent views.
3. Test keyboard navigation, focus restoration, long names, negative values, large text, reduced motion and light, dark and black surfaces at narrow and desktop widths. Provide a textual alternative for every chart. Use only synthetic examples and keep screenshots under ignored artifacts.
4. Record completed views, changed paths, tests, issues and integration notes in `docs/UI_PROGRESS.md`. Leave work uncommitted. Provide a UI-only patch including new files and excluding the four Core planning documents. No push, deployment or dependency changes.

## 2026 Wrapped integration

Antigravity supplied the presentation through `290ba02`. Codex owns the live summary, Insights wiring and the data-dependent states in `Wrapped2026.jsx` for this integration. The development preview uses synthetic data. Keep follow-up styling and component tests in the UI checkout after syncing the verified baseline.

## Phase 2 handoff record

Antigravity supplied the presentation patch. Codex took responsibility for the combined copy in dev/integration, including the budget action name, schedule calendar styles, rename acknowledgement, rule locks and activity selection. Preserve any later work in the separate UI checkout. The checks follow chore/faster-agent-workflow at e6f4f0a. The workflow cleanup commit remains separate.

## Handoff

1. Use a common verified baseline. Share agreed contracts and fixtures as reviewed patches for dependent work. Keep each update uncommitted. Include new files explicitly and exclude unrelated edits.
2. One writer per file. Mixed components including Assets and monthly dialogs stay with Codex until split. Request additional paths in UI_PROGRESS.md. Codex records transfers here before edits.
3. Codex checks and applies the Core and UI patches once each in dev/integration. Resolve overlaps before applying. Choose [checks by change](VERIFICATION.md#personal-use-checks). Record results in VERIFICATION.md and update PROGRESS.md. When the entire phase passes its checks, inspect the staged diff and create one phase commit in dev/integration. Fast-forward rebuild to that commit without a merge commit. Sync clean feature branches from that baseline.
4. Follow section 41 in reviewable slices. Audit foundation and shell first, then dashboard, investments, personal finance, integrations and quality. Skip already verified work. Require explicit approval for release or main.

Install with npm ci and npm ci --prefix qa in each fresh checkout. Use an external unique BUILD_PATH. Run browser and emulator suites serially to avoid port conflicts. Never copy live credentials to another checkout.
