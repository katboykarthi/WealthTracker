const version = "98f1d7c444884cfb";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wght-normal.CLrrlM-j.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.CTxERhW1.css","static/css/Dashboard.Bx7ZZT80.css","static/css/AssetAllocation.DDkhMzS9.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/Import.BepQrQVQ.css","static/css/Records.Uy51eSCn.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.NB-xVd6K.js","static/js/Dashboard.z2wY9KPS.js","static/js/AssetAllocation.DeYrtH_f.js","static/js/Assets.q4zMGGJ6.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.BBXVOz_E.js","static/js/Liabilities.C5z1z3Z9.js","static/js/CurrencyView.BjSzdDtF.js","static/js/Income.DoJTMA_S.js","static/js/Expenses.Cp0cWtwj.js","static/js/CashRecords.M3xx7-ci.js","static/js/NetWorth.BM-2kk2j.js","static/js/ValuationNotes.DmgREc3o.js","static/js/useReferenceRates._-YerNNt.js","static/js/referenceRates.DRnAQFYM.js","static/js/Goals.B55EPS5Q.js","static/js/Insights.MSjForWC.js","static/js/Period.Cde74-Mw.js","static/js/Import.dqRapnL1.js","static/js/TradeAccounts.H4ZHfX6A.js","static/js/RecoveryStatusBanner.DGZY-zk3.js","static/js/Records.DNZ-rARv.js","static/js/AccountPage.8dRvK8g6.js","static/js/BalancePreviewCard.rLizyY8_.js","static/js/ReportExport.DR14e_bG.js","static/js/MoneyValue.DyxhitCE.js","static/js/StateView.Tks_FfoV.js","static/js/StatusPill.DZZGyRJV.js","static/js/Chips.BTuK_dZ_.js","static/js/cloud.BkfJmPfl.js","static/js/statementPairs.DkeJwcKU.js","static/js/restore.C7JzVdW5.js","static/js/geography.4rYoPJ40.js","static/js/tradeCash.CtN0EBfW.js","static/js/loanRates.Bhb1nE3W.js","static/js/contributions.A6YodlEd.js","static/js/loanExpenseReview.BmbktVIY.js","static/js/transferCorrection.BUMCNCXt.js","static/js/gsap.BmURElnN.js","static/js/image.D_FM681d.js","static/js/TrendChart.BP2n3RVp.js","static/js/AllocationChart.ycHdrSkU.js","static/js/PieChart.CaSC_Jzx.js","static/js/useDrawOnce.Cg6qXNC9.js","static/js/AssistantPanel.DNXld7RD.js","static/js/readStatementPdf.BmK92J2L.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.DXTBT9j7.js","static/js/index.esm.CHzosWwa.js","static/js/import.worker.BK_9cjhf.js"];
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
