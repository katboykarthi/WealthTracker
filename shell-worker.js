const version = "6f6d3ed668d0e885";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wght-normal.CLrrlM-j.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.DgHGy3pH.css","static/css/AppWorkspace.CYx2fhl7.css","static/css/Dashboard.v1_XbrHQ.css","static/css/AssetAllocation.DbNuI8BI.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/distribution.C33_WhPf.css","static/css/Import.BepQrQVQ.css","static/css/Records.BxB-QEQF.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/money-compact.Dc3Ff3so.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.BI-L7JFk.js","static/js/AppWorkspace.BrH4NFjz.js","static/js/Dashboard.DircExDv.js","static/js/emotion-styled.browser.esm.DF1UOmUk.js","static/js/AssetAllocation.D8hxs12t.js","static/js/Assets.CKp8Vw3I.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.DRpHSl3J.js","static/js/Liabilities.D4TtVRWC.js","static/js/CurrencyView.BDGH2TAr.js","static/js/Income.BYdzMdIW.js","static/js/Expenses.C6U8o8hE.js","static/js/CashRecords.bdTx3lpa.js","static/js/NetWorth.Fx3kiQyO.js","static/js/ValuationNotes.C7_m9DQJ.js","static/js/useReferenceRates.BhySSvW5.js","static/js/referenceRates.DMEJu98a.js","static/js/Goals.kOgpBvO_.js","static/js/Insights.D29-wQQ2.js","static/js/FinancialRow.jTuwzyiF.js","static/js/distribution.Cghpx5Fj.js","static/js/Period.BUw7GlrK.js","static/js/Import.XVbPUOkg.js","static/js/TradeAccounts.CEiFB7Ju.js","static/js/RecoveryStatusBanner.CkvsA4Iu.js","static/js/readableDescription.3NUXp8mn.js","static/js/Records.ClUagcYb.js","static/js/formatting.eMjEqVUP.js","static/js/AccountPage.DzI83gQC.js","static/js/BalancePreviewCard.BfH8UZjD.js","static/js/ReportExport.BW3hmu_F.js","static/js/MoneyValue.DBRpvKfm.js","static/js/Tabs.BDxTjHab.js","static/js/StateView.B34oci7Z.js","static/js/StatusPill.DGyNz9sS.js","static/js/Chips.C7orV4fg.js","static/js/Checkbox.CPB7cWSG.js","static/js/cloud.Ddy486iQ.js","static/js/statementPairs.CZN5KomR.js","static/js/restore.BmfKozmM.js","static/js/geography.CQaV7pmZ.js","static/js/tradeCash.BMktFQeI.js","static/js/loanRates.CsUvntsr.js","static/js/contributions.w248l412.js","static/js/loanExpenseReview.5WZvNKHe.js","static/js/transferCorrection.i9dT1j2w.js","static/js/gsap.BmURElnN.js","static/js/image.yvy7TZs9.js","static/js/TrendChart.DS2NhHgL.js","static/js/AllocationChart.C0sfNLOf.js","static/js/PieChart.Bj8WFpTd.js","static/js/useDrawOnce.Bqtdf3xw.js","static/js/AssistantPanel.CMWZQiQy.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.DP--E-6V.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.DixNVZZ5.js","static/js/index.esm.DhQ6IWV2.js","static/js/import.worker.BK_9cjhf.js"];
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
