# Baseline and verification

23 December 2026 · Windows · Node 24.14.0 · npm 11.9.0. WealthTracker started at `9613109`. Tests below use synthetic records only. No production Firebase connection, real bank statement or private third-party account was used for QA.

| Check | Entry baseline | After `63a75b5` |
|---|---|---|
| Dependency tree | npm ls --depth=0 passed | Added @material-symbols/svg-400 0.51.0, with Apache 2.0 notice. Browser tooling stays in qa/. |
| Build | npm run build passed, 477.07 kB main JS and 1.36 kB CSS gzip | CI=true build passed, 470.19 kB JS and 1.36 kB CSS gzip, excluding secondary assets. |
| Lint | npm run lint missing. Direct CRA rules found five conditional Hook errors. | npm run lint passed with zero lint errors or warnings. |
| Unit and integration | npm test reported no test specified and exited 1 | npm test passed two suites, 14 tests. |
| Primary navigation | Five controls occupied two rows below 768 px. Rail controls grew to about 171 px at 960 px viewport height. | All eight widths passed. Mobile controls are 62 px tall. Desktop controls are 52 px tall. |
| Accessibility | Dashboard axe detected label-content-name-mismatch and page-has-heading-one at 390 and 1440 px. | Zero axe violations on those two synthetic light dashboards. Other screens and states still require testing. |

Builds used a temporary external BUILD_PATH, leaving tracked output untouched. The build reports Node's fs.F_OK deprecation and old Browserslist data. These remain maintenance tasks. The size comparison is a bundle metric only. There are no real-user or network performance results.

## Reproduce

From the repository root on a clean checkout, use PowerShell with local Node and Chrome installed.

```powershell
npm ci
npm ci --prefix qa
npm run lint
npm test
npm --prefix qa run check
$env:BUILD_PATH = Join-Path ([System.IO.Path]::GetTempPath()) ([System.IO.Path]::GetRandomFileName())
$env:CI = "true"
npm run build
```

- `src/utils/finance.test.js` covers allocation grouping, the adjustment tolerance, legacy liability balances, the zero floor on an interest-free example, duplicate dates and final-day range inclusion. These are regression examples. No interest-bearing amortization, FX, XIRR or tax implementation has been validated.
- `src/hooks/useTrackerCloudSync.test.js` mounts the real state and cloud hooks with mocked Firebase calls. It covers offline and denied reads, invalid collection shape, initialization and onboarding, read-only navigation, changed groups, out-of-order accounts, sign-out during initialization and failed-save retry. A mock cannot certify deployed access rules or real transaction behavior.
- `qa/visual-check.cjs` uses a separate esbuild bundle and a synthetic account. Only local in-memory fixture URLs resolve. External network requests and service workers are blocked. Font rendering may differ from a connected browser. This bundle is never published.
- Chrome checks 320, 360, 390, 412, 768, 1024, 1440 and 1920 px, with reduced motion. It checks primary target count, size and alignment, selected destination, icon mask presence and theme popover bounds. It selects Dark, AMOLED and Light and dismisses the popover with Escape. This exercises mode controls, without validating every generated contrast pair.
- At 390 × 844 and 1440 × 960 the run navigates the ten existing routes, saves viewport PNGs and collects axe findings on the dashboard. Reports are under ignored `artifacts/v2/current/`. The legacy run used `--baseline` before UI changes and saved 20 PNGs in `artifacts/v2/before/`. One unused invalid Insights import was removed for that bundle. Keyboard Enter was needed to access the clipped mobile Tools button in the baseline. The current run uses ordinary clicks. The baseline flag changes checks and destination only. It does not check out old source.
- During review, a solid-square SVG rendering defect passed geometry checks. Escaping embedded double quotes in SVG mask URLs corrected it. Inspect the actual glyphs and charts in addition to the automated report. The current checks do not perform pixel diffs.
- Reviewing all ten screens at both sizes exposed low-contrast Allocation and Import content and an empty Insights report for today's date in India. Semantic colors and calendar-day handling corrected these cases. The current synthetic report includes ₹25,000 income and ₹2,400 expenses. Verified that both images load for each of the 20 screen and size pairs.

Open the local [comparison page](../qa/compare.html) in a browser to inspect the two sets side by side. Select a screen and viewport. The PNGs remain in this checkout and are excluded from version control.

### Unverified areas

Real Google sign-in, Firestore rules and restore, offline conflict resolution, production environment, full keyboard and screen reader checks, landscape, custom palette contrast, all dialog states, touch devices, long lists, broker file variants, external market contracts, deployment, service worker and integrations remain open. Test any future backend against an emulator or an isolated test project before a production rollout.

## Release and rollback

1. Use the [phase checklist](PROGRESS.md). Keep development commits on the rebuild branch. Review rules and data migration evidence before enabling writes to a new schema. Verify real project settings privately. Example fallback values only show that a string exists.
2. Run the checks above, review all changed screens, and confirm the intended Pages origin is an authorized Firebase domain. Use the configured project subpath `/WealthTracker/` for assets and routes. Validate the hosting constraints in the [backend decision](architecture/0001-backend.md).
3. When the feature and release gates are met, open a PR into main. Wait for required checks and repository permission. Use the existing Pages workflow after merge. Verify workflow revision and published assets at [the configured URL](https://katboykarthi.github.io/WealthTracker/). Check Google sign-in, sign-out, reload, routing, owned synthetic test records and rollback readiness. Record the deployed SHA and verification timestamp. Verify backend health, market providers, PWA updates and migrations when those features exist.
4. For a faulty frontend release, stop publication and revert the release through a reviewed commit on main. Rebuild from the last verified source with the same environment and workflow. Check the published revision and repeat smoke tests. Do not restore old generated files over local changes. If a data migration has happened, isolate writes, reconcile new entries and follow the [migration rollback boundary](architecture/0001-backend.md#migration-and-rollback-boundary) separately.

This phase changed application code only with respect to Firebase. No production data or rules were modified and no database rollback is needed.
