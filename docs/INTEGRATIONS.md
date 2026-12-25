# Optional integrations and local reports

## Planned automatic stock prices

Today the [stock quote dialog](#stock-quotes) requires a manual fetch and review. Extend the existing provider adapter. Evaluate coverage, permitted use, quote delay and rate limits before enabling any additional external API. Do not promise real-time coverage for every exchange.

- **New stock.** Once the user chooses a unique listing, fetch by exchange, symbol and currency. Prefill the current price and show quantity × price. Keep purchase price, fees and trade date independent. Discard late responses after a listing change or manual edit.
- **Existing portfolio.** With automatic quotes enabled, refresh eligible saved and imported holdings when the portfolio opens, when it returns to the foreground and every 15 minutes while visible during trading hours. Reuse fresh results across screens. Offer Refresh now and a per-holding manual override. Queue ambiguous or missing mappings for confirmation. Never guess between NSE and BSE.
- **Valuation.** Use the existing decimal and currency helpers. Recompute market value, unrealized gain, allocation and net worth from the same price snapshot. Preserve units, cost basis and recorded trades. Keep currencies separate unless a documented FX rate is available.
- **Trust and recovery.** Show source, exchange, quote time with time zone and freshness. Use the live label only when the feed confirms real-time data. Distinguish delayed prices, previous close and stale data. On missing coverage, invalid price, currency mismatch, quota or offline failure, retain the last valid value and its timestamp. Show unpriced holdings and incomplete totals when there is no fallback. Never substitute zero.
- **Provider access.** Deduplicate requests, respect retry delays and cancel obsolete work. Only transmit the listing fields required by the provider. Preserve session-only key entry. Use a server-side credential for managed access across sessions. Keep secrets out of client builds, backups and logs. No paid subscriptions without approval.

Acceptance tests use mocked quotes for a new listing, an existing manual holding, an Angel One import, duplicate symbols across exchanges, a late response, manual override, market close, offline startup and a partial rate-limited batch. Assert that one failed quote cannot erase a valid valuation or change trade history.

## Dividend returns and monthly income

In **Money → Income**, edit an existing credit or add a payment once. Select **Dividend**, enter the net amount received and the actual payment date, then choose **Stock for returns (optional)**. The list shows stocks in the payment currency with a dated first purchase. A payment can arrive after you sell the shares. Choose **Unlinked** to remove the association. Changing the category to interest, a transfer or a refund also clears it.

Under **Wealth → Assets**, use **Include linked dividends** in **Performance** or **Combined stock returns** to compare XIRR with and without payments. The switch affects the open report only. Review the included payment count. A missing stock, repeated record ID, invalid amount, date before purchase or unavailable position can exclude a payment. Interest stays separate. Linking a payment changes neither the trade history nor the account balance.

In **Money → Income**, select the currency and reporting period. **Investment income** shows the share of reported income from dividends and interest. **Monthly breakdown** compares months with payments against the largest displayed total, including separate lines for dividends and interest. Undated payments appear separately when included in the period.

## USD and INR rates

Open **Wealth → Net Worth** with USD holdings or liabilities to load a dated [ECB reference rate](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) through [Frankfurter](https://frankfurter.dev/). **Refresh rate** checks again. If a refresh fails, the last displayed rate stays visible. **Edit exchange rate** or **Set exchange rate** lets you supply a date, source and rate offline. A manual rate takes priority until you clear it, reload or sign out. **Clear rate** hides estimates for this visit. Choose **Refresh rate** to resume automatic lookup.

The gain estimate converts known cost and current value at the same rate, so it excludes exchange-rate movements. It covers assets with recorded cost and excludes realized sales and debt. Snapshots, transfers and saved holdings stay unchanged.

With USD stock trades, open **Wealth → Assets → Combined stock returns** for historical INR returns. Expand **ECB rates via Frankfurter** to check dates and rates. Each day’s net USD flow, including linked dividends on their payment dates and today’s value of open shares, uses the most recent rate on or before that date. A gap over seven days blocks the calculation. Stocks missing dated trades or current prices are listed separately.

The app requests the [latest rate](https://api.frankfurter.dev/v2/providers/ecb/rate/usd/inr) and, only when you open combined returns, a [fixed historical series](https://api.frankfurter.dev/v2/providers/ecb/rates?base=USD&quotes=INR&from=1999-01-01). Both requests omit credentials and the referrer. No trade dates, symbols, quantities or balances are sent. Public rates are cached in memory for up to 15 minutes for reuse on the same day. These estimates use reference rates and may differ from broker execution rates.

## Stock quotes

Open **Wealth → Assets → Update prices → Fetch stock quotes**. Check the listing for each holding, including the exchange. Use `NSE:INFY` or `BSE:INFY` for INR and `NASDAQ:AAPL` or `NYSE:IBM` for USD. These examples illustrate the format. Coverage, delays and request limits depend on the provider plan. Clear a listing to skip it. You can always enter a price manually.

Enter your own Twelve Data key in the app and choose **Fetch stock prices**. The app sends the symbol and exchange to the [quote endpoint](https://twelvedata.com/docs/market-data/quote) with the key in an [authorization header](https://twelvedata.com/docs/introduction/libraries). It sends no balances, portfolio files or share counts. The key stays in the price dialog until review or close. Keep it out of source files and backups.

Each distinct listing with a blank price gets one request. Quotes stay in memory for up to 15 minutes while this dialog is open. A rate limit stops the batch. Review the returned date, listing, price and value before saving. Accepted quotes retain the listing for the next lookup, separate from the broker symbol. Changes to the underlying symbol or a replacement statement clear this mapping. The app does not run background refreshes.

## Monthly totals

Financial tracking works without these tools. **Money → Accounts → Monthly plan** lets you select a month and currency. Choose **Review report export** to see the exact totals. Check the consent box and download the JSON to a private directory outside this repository. Keep it separate from full profile backups.

The export contains a format identifier, month, currency, scale, income, spending after refunds, net cash flow and the optional budget. Amounts use integer hundredths. It excludes transfers, account names, transactions, notes and owner IDs. A client or a local model can still disclose the totals. Use only software you trust.

## Portfolio totals

Choose **Wealth → Assets → Export portfolio** for the selected INR or USD view. Review the figures, check the consent box, then save the JSON outside this repository. This snapshot includes all holdings in that currency even if the list is filtered. It excludes names, identifiers, notes, cash accounts and transactions. Anyone with the file can read the totals.

The date is the export day. Prices can be older. The report counts estimates and prices marked for review. All monetary values use integer hundredths. Subtracting known cost from the value of holdings with known cost gives the unrealized gain. If coverage is zero, the zero subtotal carries no gain information. Realized gain includes only recorded stock sales, including closed positions. There is no automatic upload or price refresh.

## Read-only MCP

Use Node.js 22 or later. In the repository root, install the pinned integration dependencies with `npm ci --prefix integrations --ignore-scripts`. Run `npm --prefix integrations test` for the synthetic client and server checks.

Configure a trusted local client to launch `node` with the absolute path to `integrations/server.mjs`. Supply two environment variables to that subprocess.

| Variable | Value |
|---|---|
| `WT_SCOPE` | `monthly:read` or `portfolio:read` |
| `WT_REPORT` | Absolute path to one exported JSON file matching the selected scope |

The [stdio transport](https://modelcontextprotocol.io/specification/latest/basic/transports) uses a client-launched process. The operating system user and permission to launch that process with the selected file define the trust boundary. The scope is a required opt-in flag. It is not a password. No network listener, OAuth service or remote multi-user authentication is provided. The [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) client is the only client tested here.

Each launch exposes just one tool. The monthly scope enables `get_monthly_totals` and the portfolio scope enables `get_portfolio_totals`. Neither takes arguments. The process validates the file once and keeps one frozen snapshot until exit. There is no write tool. The server logs the timestamp, scope and allow or limit outcome to standard error, excluding report contents. The process allows twelve accepted reads in a rolling minute. Stop it to revoke access and remove the client configuration. A client may retain data it already read.

## Optional local explanation

Use a trusted local Ollama installation with a model already present. Replace the two quoted arguments with the absolute monthly file path and the exact installed model name.

```sh
node integrations/explain.mjs --allow-local-summary "/private/month.json" "installed-model-name"
```

The command prints the totals and generated explanation to the terminal. It checks the local [model list](https://docs.ollama.com/api/tags) before sending the validated report to [generate](https://docs.ollama.com/api/generate). Requests use loopback port 11434, a fixed prompt, no redirects and a 30-second timeout per request. Missing models, cloud-labelled names, advertised remote models and rate limits stop the request. There is no automatic download, fallback or stored key. The local service controls its own processing and logging. Keep it offline if the data must stay on the device.

Only simulated model responses were used in verification. Review the exported numbers separately. No model output changes records.

## Offline shell

The production build generates a scoped service worker from the static asset manifest. The cache stores public app files only. Reloading offline shows a connectivity notice. Sign-in and cloud reads and writes still need a connection. Save pending edits before accepting an update. Browser installation and update prompts depend on the device.
