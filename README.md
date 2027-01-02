<div align="center">

# WealthTracker

**Calm, multi-currency personal finance & net worth workspace — built for clarity, privacy, and accuracy.**

<br />

<a href="https://katboykarthi.github.io/WealthTracker/?demo=1">
  <img src="https://img.shields.io/badge/%E2%96%B6%20TRY%20ME%20%E2%80%94%20INTERACTIVE%20DEMO-0F766E?style=for-the-badge&labelColor=134E4A&logo=rocket&logoColor=white" alt="Try Me — Launch Interactive Demo" height="44" />
</a>
&nbsp;&nbsp;
<a href="https://katboykarthi.github.io/WealthTracker/">
  <img src="https://img.shields.io/badge/OPEN%20APP%20(GOOGLE%20SIGN--IN)-1E293B?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Open WealthTracker App" height="44" />
</a>

<br />
<br />

![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=flat-square&logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-DD2C00?style=flat-square&logo=firebase&logoColor=white)
![Material 3](https://img.shields.io/badge/Design-Material%203-0F766E?style=flat-square)
![Recharts](https://img.shields.io/badge/Charts-Recharts-22B5BF?style=flat-square)
![GSAP](https://img.shields.io/badge/Motion-GSAP-88CE02?style=flat-square&logo=greensock&logoColor=black)
![PWA](https://img.shields.io/badge/PWA-Offline%20Shell-334155?style=flat-square)

<br />

*No account needed for Demo Mode — explore a full INR + USD showcase portfolio, edit and save changes locally in your browser, and reset anytime.*

</div>

---

## Try Interactive Demo

Click **[Try Me — Interactive Demo](https://katboykarthi.github.io/WealthTracker/?demo=1)** above, or select **Try interactive demo** directly on the sign-in screen.

| Feature | How Demo Mode behaves |
| --- | --- |
| **Full sample portfolio** | Preloaded synthetic **INR + USD** holdings, loans with EMI/rate schedules, 6 months of cash flow, refunds, transfers, linked bank accounts, budgets, recurring templates, goals, allocation targets, and 12 net worth snapshots |
| **Updates & saving** | Create, edit, transfer, reconcile, import, and take snapshots — changes persist across reloads in `localStorage` (`wealthtracker.demo.v1`) |
| **Full one-click reset** | Use **Reset data** in the demo banner (or **`Ctrl+K` / `⌘K` → Reset demo data**) to restore the original sample portfolio behind a confirmation modal |
| **Works without Firebase** | Available even when cloning locally without `.env.local` — ideal for previews and code reviews |
| **Complete isolation** | Zero Firestore reads/writes, zero `readCache` contamination, zero Twelve Data key entry/polling, and AI requests disabled (rounded aggregate JSON preview remains readable). Demo backups carry owner `"demo-local"` and cannot be restored into a real account |

> [!NOTE]
> Demo data stays only inside your current browser. Do not enter real bank statements or personal credentials while exploring Demo Mode.

---

## What's Inside

| Section | What works today |
| --- | --- |
| **Overview** | Editorial Dashboard, net worth & allocation charts with collapsible value tables, cash flow summary, manual snapshots, **`Ctrl+K` / `⌘K`** quick jump |
| **Wealth** | Fractional positions, deposit estimates, liability balances, EMI schedules, stock/MF price updates (`mfapi.in`, Twelve Data, Frankfurter), net worth history |
| **Money** | Compact income, expenses, accounts, transfer exclusions, refunds, recurring schedules (weekly & multi-month), category limits, monthly insights |
| **Plan** | Goal contributions, withdrawals, asset links, completion bursts, saved allocation targets, geography exposure, monthly contribution plans |
| **Tools** | Bank & broker statement imports (CSV, XLSX, PDF), profile backup/compare/restore, local report export, read-only Gmail import (Phases 1–2: connect/sync + deterministic HDFC Bank, HDFC RuPay CC, Millennia CC/DC & Amazon ICICI CC alert review; see [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md)) |
| **AI Assistant** | Opt-in read-only explanations in **Money → Insights** via Firebase AI Logic + App Check (rounded aggregate JSON only, strictly excluding all Gmail-derived records; preview readable in Demo Mode) |

---

## Key Behavior

- **Currencies & valuation:** Net worth and new snapshots use INR; Assets, Liabilities, and Allocation display INR and USD separately without silent conversion. Net Worth uses ECB reference rates via Frankfurter (or an in-memory manual rate) for separate converted estimates. Fixed deposits can use a recorded balance or a quarterly estimate; loans track saved outstanding balances separately from EMI schedules.
- **Cash flow & transfers:** Dashboard and Money share a cash flow currency. Use **Include in reports as** to mark own-account transfers (excluded from totals) or refunds (reduce spending in the month received).
- **Goals:** Manual/savings goals record contributions and withdrawals under **Update savings**. Asset-linked goals track their holding value and flag broken links if an asset is deleted.
- **Backups & restore:** **Tools → Prepare backup** downloads a plain-text `wealthtracker-profile-v1` JSON snapshot. **Compare JSON** inspects diffs locally; reviewed restore requires typing `RESTORE` and verifying a fresh recovery copy. See [docs/BACKUP.md](docs/BACKUP.md).
- **Imports:** Supports HDFC bank statements, Angel One holdings, and standard CSV/XLSX/PDF formats with preview, running-balance checks, conflict handling, and batch undo. See [docs/IMPORTS.md](docs/IMPORTS.md).
- **Navigation & drafts:** Workspace back/forward history restores pages, tabs, and scroll offsets in memory and closes open dialogs first (with discard warnings for edited forms or reviews).
- **Offline PWA shell:** Production builds generate a scoped service worker caching static shell assets only; private API and Firestore responses are never cached. Syncing requires connectivity; Demo Mode runs offline inside the shell.
- **Price updates:** `mfapi.in` NAVs (daily) and Twelve Data stock quotes (EOD for INR, delayed for USD) show source and observation dates. User Twelve Data keys stay in memory only and are sent in the `Authorization` header (never URLs, logs, errors, or backups). See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).
- **Optional read-only AI assistant:** Opt-in per session with a free-tier privacy notice. Sends only rounded totals, counts, currency codes, and percentages from [summaryPayload.js](src/features/assistant/summaryPayload.js) — never names, account numbers, tickers, notes, or transactions. Requires App Check configured in the build.

---

## Run Locally

Use Node.js 22+ and the root lockfile:

1. Run `npm ci`.
2. *(Optional — skip this to run **Demo Mode** immediately!)* For Google sign-in and cloud sync, copy `.env.example` to `.env.local`, fill in the 6 core `REACT_APP_FIREBASE_*` settings (plus optional `REACT_APP_FIREBASE_APPCHECK_SITE_KEY`, `REACT_APP_FIREBASE_APPCHECK_PROVIDER`, and `REACT_APP_FIREBASE_AI_MODEL` for AI), and enable Google Auth + Cloud Firestore with rules matching [firestore.rules](firestore.rules). Never put a Gemini API key in client code.
3. Run `npm start` and open `http://localhost:3000` (or Vite's reported local URL). Click **Try interactive demo** or append `?demo=1`.

---

## Data, Appearance & Controls

- **Firestore path:** `wealthtrackerUsers/{uid}` (single owner-scoped document; transactional initial load/create, conflict review UI when two devices edit the same record group). See [docs/architecture/0001-backend.md](docs/architecture/0001-backend.md).
- **Appearance:** Top-bar controls provide **Pixel Live | Rose-Espresso | Night Window | Teal & Mustard | Market Grid | Matte M3** background modes, the **Privacy Blur** eye toggle, and the palette picker (System / Light / Dark / AMOLED, HCT accents, Roboto Flex or system font).
- **Controls & motion:** **`Ctrl+K` / `⌘K`** quick jump, overflow row menus (`⋮`) with Back-button dismissal, mobile swipe-left to open confirmation, 1.2s hold-to-delete with keyboard confirmation, skeleton cross-fades, and lazy-loaded GSAP animations honoring `prefers-reduced-motion` and `prefers-reduced-transparency`. See [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).

---

## Verification

- `npm run lint` — ESLint (including React Hooks and `jsx-a11y`).
- `TZ=Asia/Kolkata npm test -- --silent` (and `TZ=America/Los_Angeles`) — Jest unit and component suites.
- `BUILD_PATH=/tmp/wealthtracker-build npm run build -- --manifest` — Vite production build + shell worker.
- `node qa/dashboard-size.cjs "$BUILD_PATH"` & `node qa/pwa.cjs "$BUILD_PATH"` — bundle budget and offline PWA shell checks.
- `node qa/reconcile.cjs` — synthetic account reconciliation checks.
- `npm ci --prefix qa && npm --prefix qa run check -- --workspace` — Playwright + axe-core visual/accessibility checks across widths and themes.
- `npm --prefix qa run firestore` — isolated demo Firestore emulator rules suite using `qa/firestore.rules`.

See [docs/VERIFICATION.md](docs/VERIFICATION.md) for current results and [AGENTS.md](AGENTS.md) for contributor guidelines.

---

## Firebase & GitHub Pages Deployment

Production Firestore rules live at [firestore.rules](firestore.rules) (owner-only `get`/`create`/`update` on `wealthtrackerUsers/{userId}`, `list` and `delete` denied, schema/type/size bounds, server-enforced `updatedAt`, verified email binding, explicit catch-all deny). Active release on `karthick-wealth-tracker/(default)`: ruleset `a03af970-d97f-404f-98f2-e0d69c8338aa`.

The [Pages workflow](.github/workflows/deploy-pages.yml) builds and publishes to GitHub Pages (`https://katboykarthi.github.io/WealthTracker/`). Configure these GitHub Actions secrets:

- **Required:** `REACT_APP_FIREBASE_API_KEY`, `REACT_APP_FIREBASE_AUTH_DOMAIN`, `REACT_APP_FIREBASE_PROJECT_ID`, `REACT_APP_FIREBASE_STORAGE_BUCKET`, `REACT_APP_FIREBASE_MESSAGING_SENDER_ID`, `REACT_APP_FIREBASE_APP_ID`
- **Optional (enables AI assistant):** `REACT_APP_FIREBASE_APPCHECK_SITE_KEY`, `REACT_APP_FIREBASE_APPCHECK_PROVIDER` (`v3` or `enterprise`), `REACT_APP_FIREBASE_AI_MODEL` (default `gemini-3.5-flash-lite`)

---

## License

Private Project — Karthick Wealth-tracker
