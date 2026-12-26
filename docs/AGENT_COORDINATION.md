# Parallel development

## Next parallel assignments

Phase 2 starts from `13c4839` in every checkout. Use the [money management sequence](MASTER_PLAN.md#phase-2---money-management) and [controlled views](UI_CONTRACTS.md#phase-2-money-management). The original Phase 1 assignments are complete. Live provider checks remain separate.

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
