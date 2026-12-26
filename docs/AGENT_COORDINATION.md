# Parallel development

## Next parallel assignments

Follow the [priority addendum](MASTER_PLAN.md#priority-addendum) and the open [acceptance checklist](PROGRESS.md#automatic-prices-and-account-imports).

- **Codex** owns quote lookup and refresh, valuation, account IDs, statement parsing, Angel One report classification, AI consent and validation, reconciliation, persistence and tests. Publish UI contracts with synthetic fixtures before handing over mixed components.
- **Antigravity** owns presentation for price freshness, manual overrides, account setup, upload previews, mapping corrections and reconciliation differences. Start with isolated components and synthetic states. Request shared files before editing. Verify keyboard use and narrow layouts.
- **Integration** for changes spanning account setup, imports and pricing covers a full flow from a new account through a reviewed statement, a repeated upload and an imported stock valuation. Verify failure paths with mock services and document evidence before release.

## Workspace ownership

Read AGENTS.md, MASTER_PLAN.md section 41 and PROGRESS.md before selecting work.
Use D:\Projects\WealthTracker as the common folder prefix.

| Suffix | Branch | Owner and responsibility |
| --- | --- | --- |
| (none) | rebuild/wealthtracker-v2 | Codex, verified integration only |
| -codex | dev/codex-core | Codex, finance, data, hooks, security, dependencies, QA and contracts |
| -ui | dev/antigravity-ui | Antigravity, design system, CSS, presentational components and component tests |
| -integration | dev/integration | Codex, merge and verify both branches |

## Antigravity assignment

Work only in the UI checkout. Use Helium for implementation and Hydrogen for independent review if available. Start with a read-only audit of the design system and Assets screen. Record reproducible findings in UI_PROGRESS.md. Address the first confirmed accessibility or responsive defect in src/design-system and add a regression test. Preserve workflows, use Material Symbols Rounded, logical CSS and reduced motion. Check keyboard focus, narrow and desktop widths and light, dark and black themes. Use synthetic data only. Record screenshots locally, test results, changed paths and outstanding requests. Hand off the reviewed UI changes as a patch. Leave them uncommitted. Do not push to rebuild, deploy, change dependencies or edit financial code.

## 2026 Wrapped integration

Antigravity supplied the presentation through `290ba02`. Codex owns the live summary, Insights wiring and the data-dependent states in `Wrapped2026.jsx` for this integration. The development preview uses synthetic data. Keep follow-up styling and component tests in the UI checkout after syncing the verified baseline.

## Handoff

1. Use a common verified baseline. Share agreed contracts and fixtures as reviewed patches for dependent work. Keep each update uncommitted. Include new files explicitly and exclude unrelated edits.
2. One writer per file. Mixed components including Assets and monthly dialogs stay with Codex until split. Request additional paths in UI_PROGRESS.md. Codex records transfers here before edits.
3. Codex checks and applies the Core and UI patches once each in dev/integration. Resolve overlaps before applying. Choose [checks by change](VERIFICATION.md#personal-use-checks). Record results in VERIFICATION.md and update PROGRESS.md. When the entire phase passes its checks, inspect the staged diff and create one phase commit in dev/integration. Fast-forward rebuild to that commit without a merge commit. Sync clean feature branches from that baseline.
4. Follow section 41 in reviewable slices. Audit foundation and shell first, then dashboard, investments, personal finance, integrations and quality. Skip already verified work. Require explicit approval for release or main.

Install with npm ci and npm ci --prefix qa in each fresh checkout. Use an external unique BUILD_PATH. Run browser and emulator suites serially to avoid port conflicts. Never copy live credentials to another checkout.
