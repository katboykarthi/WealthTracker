const version = "43d97de925810bda";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wght-normal.CLrrlM-j.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.BnVTPWyZ.css","static/css/Dashboard.ns9DA6cd.css","static/css/AssetAllocation.DaQycw-G.css","static/css/Assets.DEC-RQtB.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.av_Dw2x-.css","static/css/Import.BnC2UABv.css","static/css/Records.ChQCADZy.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/Chips.CzuqtyGG.css","static/js/react.BCMO2SX1.js","static/js/main.rhxB6nok.js","static/js/Dashboard.CtG5DUfH.js","static/js/AssetAllocation.MUpdQ5Mt.js","static/js/Assets.CzAU4loj.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.CZ1Y8u-H.js","static/js/Liabilities.Ca5Qs95B.js","static/js/CurrencyView.BONFkE1R.js","static/js/Income.CcZwQidq.js","static/js/Expenses.DZhvn6S9.js","static/js/CashRecords.DXRSon9Q.js","static/js/NetWorth.B0q5MkCK.js","static/js/ValuationNotes.C65J8d36.js","static/js/useReferenceRates.CAq9OZQC.js","static/js/referenceRates.B_89irY5.js","static/js/Goals.B5ezaUPv.js","static/js/Insights.DlocU0Lm.js","static/js/Period.DLfazWA7.js","static/js/useReducedMotion.Dm9KU6IO.js","static/js/Import.BQxX52M0.js","static/js/TradeAccounts.D_P5yC5j.js","static/js/RecoveryStatusBanner.Cs7AYz4M.js","static/js/Records.BSZICwPT.js","static/js/AccountPage.B6bJQj8E.js","static/js/BalancePreviewCard.B3GZMSKo.js","static/js/ReportExport.bpGUmOc_.js","static/js/MoneyValue.DDDPnoB_.js","static/js/Chips.B-Zr24zK.js","static/js/cloud.Djq0PMZ7.js","static/js/statementPairs.DYfDsv0a.js","static/js/restore.0pL1UiVn.js","static/js/geography.CKszYcrq.js","static/js/tradeCash.DCyEL3bm.js","static/js/loanRates.B5FAl3IT.js","static/js/contributions.C-1PGC5h.js","static/js/loanExpenseReview.DwXOJdxh.js","static/js/transferCorrection.DAZsHtrE.js","static/js/image.CjiYM1NZ.js","static/js/TrendChart.B4NeTU4q.js","static/js/AllocationChart.DSBF6jjI.js","static/js/PieChart.DxNaKtZK.js","static/js/Tooltip.D-WBYUbr.js","static/js/CategoricalChart.WD0lM67M.js","static/js/readStatementPdf.COsg0mBN.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/import.worker.BK_9cjhf.js"];
// Only the static files in this build can enter this cache. Never write
// runtime responses, query strings, credentials or auth redirects to it.
const base = self.registration.scope;
const prefix = "wealthtracker-shell:" + base + ":";
const cacheName = prefix + version;
const urls = new Set(files.map(file => new URL(file, base).href));
const index = new URL("index.html", base).href;

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    [...urls].map(url => new Request(url, { cache: "reload", credentials: "omit", redirect: "error" }))
  )));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization")) return;
  const navigation = request.mode === "navigate" && (request.url === base || request.url === index);
  if (!navigation && !urls.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(navigation ? index : request.url);
    return saved || fetch(request);
  })());
});
