# WealthTracker

WealthTracker is a React 19 + Vite personal finance tracker with Google sign-in, Cloud Firestore sync, Material 3 Obsidian-Slate glassmorphism (with toggleable Pixel Live / Market Grid / Matte M3 backgrounds and privacy blur), and an opt-in read-only AI assistant powered by Firebase AI Logic.

| Section | What works today |
| --- | --- |
| Overview | 2-column bento Dashboard, net worth & allocation charts, cash flow summary, manual snapshots |
| Wealth | Fractional positions, deposit estimates, liability balances, EMI schedules, stock/MF price updates (`mfapi.in`, Twelve Data, Frankfurter), net worth history |
| Money | Income, expenses, accounts, transfer exclusions, refunds, recurring schedules, monthly insights |
| Plan | Goal contributions, withdrawals, asset links, completion bursts, saved allocation targets |
| Tools | Bank & broker statement imports (CSV, XLSX, PDF), profile backup/compare/restore, local report export |
| AI Assistant | Opt-in read-only explanations in **Money → Insights** via Firebase AI Logic + App Check (rounded aggregate JSON only) |

## Key behavior

- **Currencies & valuation:** Net worth and new snapshots use INR; Assets, Liabilities, and Allocation display INR and USD separately without silent conversion. Net Worth uses ECB reference rates via Frankfurter (or an in-memory manual rate) for separate converted estimates. Fixed deposits can use a recorded balance or a quarterly estimate; loans track saved outstanding balances separately from EMI schedules.
- **Cash flow & transfers:** Dashboard and Money share a cash flow currency. Use **Include in reports as** to mark own-account transfers (excluded from totals) or refunds (reduce spending in the month received).
- **Goals:** Manual/savings goals record contributions and withdrawals under **Update savings**. Asset-linked goals track their holding value and flag broken links if an asset is deleted.
- **Backups & restore:** **Tools → Prepare backup** downloads a plain-text `wealthtracker-profile-v1` JSON snapshot. **Compare JSON** inspects diffs locally; reviewed restore requires typing `RESTORE` and verifying a fresh recovery copy. See [docs/BACKUP.md](docs/BACKUP.md).
- **Imports:** Supports HDFC bank statements, Angel One holdings, and standard CSV/XLSX/PDF formats with preview, running-balance checks, conflict handling, and batch undo. See [docs/IMPORTS.md](docs/IMPORTS.md).
- **Navigation & drafts:** Workspace back/forward history restores pages, tabs, and scroll offsets in memory and closes open dialogs first (with discard warnings for edited forms or reviews).
- **Offline PWA shell:** Production builds generate a scoped service worker caching static shell assets only; private API and Firestore responses are never cached. Syncing requires connectivity.
- **Price updates:** `mfapi.in` NAVs (daily) and Twelve Data stock quotes (EOD for INR, delayed for USD) show source and observation dates. User Twelve Data keys stay in memory only and are sent in the `Authorization` header (never URLs, logs, errors, or backups). See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).
- **Optional read-only AI assistant:** Opt-in per session with a free-tier privacy notice. Sends only rounded totals, counts, currency codes, and percentages from [summaryPayload.js](src/features/assistant/summaryPayload.js) — never names, account numbers, tickers, notes, or transactions. Requires App Check configured in the build.

## Run locally

Use Node.js 22+ and the root lockfile:

1. Run `npm ci` (use a dedicated dev Firebase project for authenticated work).
2. Enable Google sign-in and Cloud Firestore with owner-only rules matching [firestore.rules](firestore.rules).
3. Copy `.env.example` to `.env.local` and fill in the 6 core `REACT_APP_FIREBASE_*` settings (plus optional `REACT_APP_FIREBASE_APPCHECK_SITE_KEY`, `REACT_APP_FIREBASE_APPCHECK_PROVIDER`, and `REACT_APP_FIREBASE_AI_MODEL` for AI). Never put a Gemini API key in client code.
4. Run `npm start` and open `http://localhost:3000` (or Vite's reported local URL).

## Data, appearance & controls

- **Firestore path:** `wealthtrackerUsers/{uid}` (single owner-scoped document; transactional initial load/create, conflict review UI when two devices edit the same record group). See [docs/architecture/0001-backend.md](docs/architecture/0001-backend.md).
- **Appearance:** Top-bar controls provide **Pixel Live | Market Grid | Matte M3** background modes, the **Privacy Blur** eye toggle (visual masking of displayed amounts), and the palette picker (System / Light / Dark / AMOLED, HCT accents, custom hex or local image extraction, Roboto Flex or system font).
- **Controls & motion:** Overflow row menus (`⋮`), mobile swipe-left to open confirmation, 1.2s hold-to-delete with keyboard confirmation, skeleton cross-fades, and lazy-loaded GSAP animations honoring `prefers-reduced-motion`. See [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).

## Verification

- `npm run lint` — ESLint (including React Hooks and `jsx-a11y`).
- `TZ=Asia/Kolkata npm test -- --silent` (and `TZ=America/Los_Angeles`) — Jest unit and component suites.
- `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` — Vite production build + shell worker.
- `node qa/dashboard-size.cjs "$BUILD_PATH"` & `node qa/pwa.cjs "$BUILD_PATH"` — bundle budget and offline PWA shell checks.
- `node qa/reconcile.cjs` — synthetic account reconciliation checks.
- `npm ci --prefix qa && npm --prefix qa run check -- --workspace` — Playwright + axe-core visual/accessibility checks across widths and themes.
- `npm --prefix qa run firestore` — isolated demo Firestore emulator rules suite using `qa/firestore.rules`.

See [docs/VERIFICATION.md](docs/VERIFICATION.md) for current results and [AGENTS.md](AGENTS.md) for contributor guidelines.

## Firebase & GitHub Pages deployment

Production Firestore rules live at [firestore.rules](firestore.rules) (owner-only `get`/`create`/`update` on `wealthtrackerUsers/{userId}`, `list` and `delete` denied, schema/type/size bounds, server-enforced `updatedAt`, verified email binding, explicit catch-all deny). Active release on `karthick-wealth-tracker/(default)`: ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa`.

The [Pages workflow](.github/workflows/deploy-pages.yml) builds and publishes to GitHub Pages (`https://katboykarthi.github.io/WealthTracker/`). Configure these GitHub Actions secrets:

- **Required:** `REACT_APP_FIREBASE_API_KEY`, `REACT_APP_FIREBASE_AUTH_DOMAIN`, `REACT_APP_FIREBASE_PROJECT_ID`, `REACT_APP_FIREBASE_STORAGE_BUCKET`, `REACT_APP_FIREBASE_MESSAGING_SENDER_ID`, `REACT_APP_FIREBASE_APP_ID`
- **Optional (enables AI assistant):** `REACT_APP_FIREBASE_APPCHECK_SITE_KEY`, `REACT_APP_FIREBASE_APPCHECK_PROVIDER` (`v3` or `enterprise`), `REACT_APP_FIREBASE_AI_MODEL` (default `gemini-3.5-flash-lite`)

## License

Private Project - Karthick Wealth-tracker
