# Optional integrations and local reports

## Read-only AI assistant (Firebase AI Logic + App Check)

Open **Money → Insights → AI assistant (read-only)**. The assistant is **opt-in per session**, **read-only**, and disabled unless App Check is configured in the build.

- **Backend:** Firebase AI Logic using the Gemini Developer API (`GoogleAIBackend`) with **App Check enforced** (`reCAPTCHA v3` or `Enterprise`). No Gemini API key is placed in client code, env vars, or a custom server.
- **Model:** Defaults to `gemini-3.5-flash-lite` (configurable via `REACT_APP_FIREBASE_AI_MODEL` or the panel dropdown). Presets include `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, and `gemini-2.5-flash-lite`, plus validated custom model IDs.
- **Privacy boundary:** [summaryPayload.js](../src/features/assistant/summaryPayload.js) builds a strict allowlist JSON previewed in the UI before sending — **only** rounded totals, counts, currency codes, and percentages. Names, tickers, account numbers, notes, dates, emails, and raw transactions are never included.
- **Opt-in & disclaimers:** Requires checking the explicit free-tier privacy notice (free-tier prompts/responses may be used by Google and reviewed by humans). Displays a not-financial-advice note; app code calculates every figure and the model only explains.
- **Errors & offline:** Handles offline state, quota/429 limits, App Check errors, disabled API errors, missing models, and timeouts cleanly without mutating records.
- **Cloud setup (`karthick-wealth-tracker`):** `firebaseappcheck.googleapis.com`, `firebasevertexai.googleapis.com`, and `generativelanguage.googleapis.com` are enabled. To activate on GitHub Pages, register the Pages origin in Firebase Console → App Check, enforce App Check on Firebase AI Logic, and add `REACT_APP_FIREBASE_APPCHECK_SITE_KEY` (and optional `REACT_APP_FIREBASE_APPCHECK_PROVIDER` / `REACT_APP_FIREBASE_AI_MODEL`) as GitHub Actions secrets.

## Automatic stock prices

Open **Wealth → Assets → Automatic stock prices**, enter your own Twelve Data key, and choose **Enable automatic prices**. This is optional. Enabling sends exchange and symbol pairs for eligible holdings across currencies. The key stays in the current tab's memory until you turn off automatic prices, reload, or sign out. It is separate from the [manual price dialog](#stock-quotes).

- **New holding / Buy stock:** Enter a listing such as `NSE:INFY` or `NASDAQ:AAPL`. Manual values always win over late responses.
- **Valuation & freshness:** Session prices feed displayed market value, gain, allocation, net worth, and snapshots taken during the session without overwriting saved holding records. Each holding shows source, observation day, timing label (`end of day` for INR, `may be delayed` for USD), optional exchange-day `last quote` time (UTC), and UTC fetch time. Older quotes are skipped; failed lookups keep the saved value.
- **Schedule:** Reuses quotes for 15 minutes; checks visible tabs hourly during post-close weekdays for INR (`15:30–18:30 IST`) and every 15 minutes during core hours for USD (`09:30–16:00 ET`).

## Dividend returns and monthly income

In **Money → Income**, edit or add a credit with category **Dividend**, enter net amount and payment date, and optionally link a **Stock for returns**. Under **Wealth → Assets**, toggle **Include linked dividends** in **Performance** or **Combined stock returns** to compare XIRR with and without dividends. Linking changes neither trade history nor account balances.

## USD and INR rates

Open **Wealth → Net Worth** with USD holdings or liabilities to load a dated [ECB reference rate](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) via [Frankfurter](https://frankfurter.dev/). You can refresh or set an in-memory manual override offline. Requests omit credentials and referrer and send no symbols, quantities, or balances. Rates are cached in memory for up to 15 minutes.

## Stock quotes

Open **Wealth → Assets → Update prices → Fetch stock quotes**. Use `NSE:INFY` / `BSE:INFY` for INR or `NASDAQ:AAPL` / `NYSE:IBM` for USD. Your Twelve Data key is sent only in the `Authorization: apikey ...` header (never in URLs, logs, errors, storage, or backups). Blank fields are fetched once per listing; accepted quotes save the listing and reviewed price with [QuoteFreshness](../src/features/wealth/QuoteFreshness.jsx) metadata. Fund NAVs use `mfapi.in` (daily NAV).

## Monthly & portfolio report exports

- **Monthly totals:** **Money → Accounts → Monthly plan → Review report export** downloads integer-minor-unit totals (month, currency, income, spending after refunds, net, optional budget) after explicit consent.
- **Portfolio totals:** **Wealth → Assets → Export portfolio** downloads integer-minor-unit portfolio totals (no names, notes, or account details) after explicit consent.

## Read-only MCP

Requires Node.js 22+ and `npm ci --prefix integrations --ignore-scripts`. Launch `node <abs>/integrations/server.mjs` with `WT_SCOPE` (`monthly:read` or `portfolio:read`) and `WT_REPORT` (absolute path to a matching exported JSON file). Uses stdio transport, read-only single tool (`get_monthly_totals` or `get_portfolio_totals`), 12 reads/minute limit, and logs timestamps/scope/outcome only (never report contents).

## Optional local explanation (Ollama)

```sh
node integrations/explain.mjs --allow-local-summary "/private/month.json" "installed-model-name"
```

Connects strictly to loopback port `11434`, checks the local model list, rejects cloud/remote/redirected endpoints, and applies a 30-second timeout. No model output writes records.

## Offline shell

The production build generates a scoped service worker from the static asset manifest, caching public app files only. Reloading offline shows a connectivity notice; sign-in and Firestore reads/writes still require a network connection.
