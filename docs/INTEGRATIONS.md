# Optional integrations and local reports

## 2026 Wrapped

Open **Money → Insights → 2026 Wrapped**. Amounts start hidden. Use **Hide amounts** to reveal them. The recap uses the selected cash currency across 2026 through the current day, independent of the Insights period filter. Open it after saving either two net worth snapshots or dated cash activity in that currency.

- Net worth compares the earliest and latest available snapshots in the year. With fewer than two observations the trend stays unavailable. Percentage change requires a positive starting value.
- Transfers are excluded. Refunds reduce expenses. Savings rate is net cash flow divided by positive income. Purchase categories use spending before refunds. Rows without a category appear under **Uncategorized**.
- Allocation and goal progress describe the current portfolio. Historical snapshots contain net worth only. Goal progress is available in the primary currency.
- The recap is calculated locally and uses the tracker’s existing sync settings. Review percentages, counts and holding types before sharing a screenshot. The development preview at `#wrapped-2026` uses synthetic records.

## Automatic stock prices

Open **Wealth → Assets → Automatic stock prices**, enter your own Twelve Data key and choose **Enable automatic prices**. This is optional. Enabling sends exchange and symbol pairs for eligible holdings across currencies, including imported stocks, and new stock lookups. The key stays in the current tab’s memory until you turn off automatic prices, reload or sign out. It is separate from the [manual price dialog](#stock-quotes).

- **New holding.** Under Add asset → Stocks & Equity, choose a suggestion or enter a symbol and exchange. The current price fills after a short pause. Enter the actual units and cost separately. A manual entry wins over a late response. Saving the form records the selected price.
- **Buy stock.** Provide an optional listing such as NSE:INFY or NASDAQ:AAPL. Record the actual execution price. The automatic quote applies to the displayed holding after saving and leaves the trade price unchanged.
- **Existing holdings.** Lookup uses a saved listing or an explicit exchange and symbol. Names alone are insufficient. Mapped Angel One trades can supply a trading symbol and exchange. Check the proposed listing during import. If a mapping is missing, confirm the listing using Update prices and save the reviewed quote. Choose listings pauses all positions for a listing. Refresh now requests fresh quotes subject to quota limits.
- **Valuation.** Session prices feed market value, gain, allocation, net worth and snapshots taken during the session. Automatic refresh does not write holding records. Turning it off shows saved values again. A manual price saved during the session takes precedence for the remainder of that session. Use Update prices to persist a reviewed price.
- **Freshness.** Read the provider date, timing label (`end of day` for INR, `may be delayed` for USD), optional exchange-day `last quote` time (`last_quote_at` in UTC when consistent with the exchange calendar day) and UTC fetch time on the holding. Quote dates are checked against the exchange timezone (`Asia/Kolkata` for INR, `America/New_York` for USD). A saved manual price uses the device calendar even if the exchange is still on the previous day. Older quotes are skipped in both automatic valuation and Update prices. When a provider supplies an observation time, it is also checked against the manual edit time. Where only a date is available, ordering within that day is unknown. The fetch time is not the trade time. Same-day refreshes reject older or undated observations when a prior `last_quote_at` exists. Failed lookups retain the last available quote or saved value. Missing prices are never replaced with zero.

The app checks on enable, on holding changes, when the tab becomes visible and when the connection returns. It reuses quotes for 15 minutes. Visible tabs check Indian listings hourly during a post-close weekday window of 15:30–18:30 in India and US listings every 15 minutes during 09:30–16:00 in New York. Manual **Refresh now** bypasses the hourly gate subject to quota limits. See [BSE continuous trading](https://www.bseindia.com/markets/MarketInfo/DownloadAttach.aspx?attachedId=cb125690-a0f8-452a-ba6b-86cab98004bc&id=20230630-19) and [NYSE core hours](https://www.nyse.com/trade/trading-information). Holidays and special sessions are not modeled. Market coverage and delays depend on the provider plan. Managed credentials and streaming remain open.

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

Open **Wealth → Assets → Update prices → Fetch stock quotes**. Check the listing for each holding, including the exchange. Use `NSE:INFY` or `BSE:INFY` for INR and `NASDAQ:AAPL` or `NYSE:IBM` for USD. Use the provider’s listed ticker symbol rather than a numeric BSE scrip code (the BSE trial succeeded with `BSE:INFY` and failed on the numeric code). Coverage, delays and request limits depend on the provider plan. Clear a listing to skip it. You can always enter a price manually.

Enter your own Twelve Data key in the app and choose **Fetch stock prices**. The app sends the symbol and exchange to the [quote endpoint](https://twelvedata.com/docs/market-data/quote) with the key in an [authorization header](https://twelvedata.com/docs/introduction/libraries). It sends no balances, portfolio files or share counts. The key stays in the price dialog until review or close. Keep it out of source files and backups.

Each distinct listing with a blank price gets one request. Quotes stay in memory for up to 15 minutes while this dialog is open. A rate limit stops the batch. Review the returned date, listing, price and value before saving. Accepted quotes retain the listing for the next lookup, separate from the broker symbol. Changes to the underlying symbol or a replacement statement clear this mapping. This manual dialog does not schedule refreshes.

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
