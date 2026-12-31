const version = "621015d5fd563eb9";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wght-normal.CLrrlM-j.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.CvAQei0P.css","static/css/Dashboard.De5NFHap.css","static/css/AssetAllocation.CHbyHPsP.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/Import.Dk2Z5Wes.css","static/css/Records.D05V1JSY.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.H8rIdC7W.js","static/js/Dashboard.Cnkzz8su.js","static/js/AssetAllocation.CU34bAHw.js","static/js/Assets.BW2SYjou.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.ClS1nk5H.js","static/js/Liabilities.CMN0ztHR.js","static/js/CurrencyView.DBIGJH67.js","static/js/Income.BCXeKyw7.js","static/js/Expenses._YO_6sxN.js","static/js/CashRecords.BYK-KY9X.js","static/js/NetWorth.BrgRdbCx.js","static/js/ValuationNotes.uHdzGJK0.js","static/js/useReferenceRates.CkwLlXgx.js","static/js/referenceRates.C6uRgQ-u.js","static/js/Goals.Dm7aUZmP.js","static/js/Insights.DMMEc3QO.js","static/js/Period.DoiVQUbE.js","static/js/Import.DUlVLhHa.js","static/js/TradeAccounts.CIQkjjt0.js","static/js/RecoveryStatusBanner.DMwncRzR.js","static/js/Records.D3z-Wiov.js","static/js/AccountPage.Ba4w2xyI.js","static/js/BalancePreviewCard.BPJfNTwi.js","static/js/ReportExport.Bx_yUvdK.js","static/js/MoneyValue.BVlNYr2C.js","static/js/StateView.BONGaQBs.js","static/js/StatusPill.CTRgNBzK.js","static/js/Chips.Bt0DUqYc.js","static/js/cloud.025g1SEX.js","static/js/statementPairs.BI6iBTFG.js","static/js/restore.8ySPOu5z.js","static/js/geography.BrcqwrIc.js","static/js/tradeCash.De0z4EMa.js","static/js/loanRates.SSO-sxs8.js","static/js/contributions.CtvDWQ7p.js","static/js/loanExpenseReview.Br-r9bQS.js","static/js/transferCorrection.Nx2J1Vdv.js","static/js/gsap.BmURElnN.js","static/js/TrendChart.wLhkilf4.js","static/js/AllocationChart.Cej5-uky.js","static/js/PieChart.DPqVcmAJ.js","static/js/useDrawOnce.DaVIryPB.js","static/js/AssistantPanel.DoIOl4VF.js","static/js/readStatementPdf.bEi9BIGG.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.XJaDad5a.js","static/js/index.esm.DeUbe67R.js","static/js/import.worker.BK_9cjhf.js"];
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
