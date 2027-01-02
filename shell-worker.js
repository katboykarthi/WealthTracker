const version = "91d329e3c4ee4df1";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wdth-normal.B8X330ej.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.BcatFxNT.css","static/css/AppWorkspace.DcLpV4IO.css","static/css/Dashboard.Cv9MMAA9.css","static/css/AssetAllocation.D7K3SW9u.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/distribution.C33_WhPf.css","static/css/Import.BepQrQVQ.css","static/css/Records.CLf46ZJu.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/money-compact.BUiBOD0f.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.Svy5MCKW.js","static/js/AppWorkspace.BOB7X3UY.js","static/js/Dashboard.C9vsAmrN.js","static/js/emotion-styled.browser.esm.CU2oKgtO.js","static/js/AssetAllocation.CMulp3Bm.js","static/js/Assets.BmjAuE1F.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.CB7a2HLR.js","static/js/Liabilities.1DUCT1eJ.js","static/js/CurrencyView.Ct4RLeM8.js","static/js/Income.CF5zccDv.js","static/js/Expenses.C_Hze474.js","static/js/CashRecords.Sq016Unb.js","static/js/NetWorth.D-ogC7Em.js","static/js/ValuationNotes.7v11hNif.js","static/js/useReferenceRates._uYCkf65.js","static/js/referenceRates.O396pjcr.js","static/js/Goals.CaNy2qry.js","static/js/Insights.CtWbLuFD.js","static/js/FinancialRow.BoW_2Fo2.js","static/js/distribution.B8oGvVSj.js","static/js/Period.BXIlfWhn.js","static/js/Import.pFdXmGpM.js","static/js/TradeAccounts.CoH_mER9.js","static/js/RecoveryStatusBanner.qYyVVWA0.js","static/js/readableDescription.3NUXp8mn.js","static/js/Records.CncSDPQP.js","static/js/formatting.DVYnYDSX.js","static/js/AccountPage.NmoVGDFd.js","static/js/BalancePreviewCard.BcAWV97R.js","static/js/ReportExport.Dgrjb7xQ.js","static/js/MoneyValue.CpjB-bA0.js","static/js/Tabs.B8-Y3HLG.js","static/js/StateView.DlMr1oDS.js","static/js/StatusPill.CZVHuRp8.js","static/js/Chips.CFk1SI1j.js","static/js/Checkbox.i1RltFwK.js","static/js/cloud.BtA_NVAI.js","static/js/statementPairs.CRp1xtP-.js","static/js/restore.DKVmeNw1.js","static/js/geography.CGOIeq7d.js","static/js/tradeCash.VGowCNaC.js","static/js/loanRates.Ai-bdp-5.js","static/js/contributions.CkDyoSD6.js","static/js/loanExpenseReview.BxwlCvM8.js","static/js/transferCorrection.BLjig6_E.js","static/js/gsap.BmURElnN.js","static/js/image.C56Wgjkx.js","static/js/TrendChart.BWrzyYSB.js","static/js/AllocationChart.BQ6YPaln.js","static/js/PieChart.CyvxMwIg.js","static/js/useDrawOnce.BQ3C8bNP.js","static/js/AssistantPanel.D1sdJlir.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.BGp7Jm5g.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.CB1-3LPB.js","static/js/index.esm.BZ-Wnogo.js","static/js/import.worker.BK_9cjhf.js"];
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
