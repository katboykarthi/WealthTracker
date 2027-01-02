const version = "87ba5abdcde0e2e2";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wdth-normal.B8X330ej.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.BcatFxNT.css","static/css/AppWorkspace.Bi8BVseR.css","static/css/Dashboard.Cv9MMAA9.css","static/css/AssetAllocation.D7K3SW9u.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/distribution.C33_WhPf.css","static/css/Import.BepQrQVQ.css","static/css/Records.CLf46ZJu.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/money-compact.BUiBOD0f.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/css/GmailConnectionPanel.BqN9VedN.css","static/js/react.BCMO2SX1.js","static/js/main.BksYGMsD.js","static/js/AppWorkspace.C57Fc7Ht.js","static/js/Dashboard.C85UDS2r.js","static/js/emotion-styled.browser.esm.DbTcHWza.js","static/js/AssetAllocation.B3B3BZiu.js","static/js/Assets.BD6CkszX.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.CCMSuqJt.js","static/js/Liabilities.DalAhVZi.js","static/js/CurrencyView.B1fA1zRK.js","static/js/Income.78zPV3pt.js","static/js/Expenses.DI7GCzxR.js","static/js/CashRecords.DqPiIOJQ.js","static/js/NetWorth.C_tDfgM5.js","static/js/ValuationNotes.BZZlgcz-.js","static/js/useReferenceRates.D2Cy-GLv.js","static/js/referenceRates.DQReElVa.js","static/js/Goals.C1qduSZn.js","static/js/Insights.BxAqmwvp.js","static/js/FinancialRow.DJGX9GoN.js","static/js/distribution.Cf9evFyI.js","static/js/Period.D-RRq9Mm.js","static/js/Import.CvTbJusX.js","static/js/TradeAccounts.JSFsLNKM.js","static/js/RecoveryStatusBanner.C-eUtC64.js","static/js/readableDescription.3NUXp8mn.js","static/js/Records.Cvwc_R9d.js","static/js/formatting.BBYIPcCD.js","static/js/AccountPage.B8LsrfQ-.js","static/js/BalancePreviewCard.Dj6adyfG.js","static/js/ReportExport.BelfB0Dx.js","static/js/MoneyValue.CHQRz5at.js","static/js/Tabs.CPtMlGy2.js","static/js/StateView.DJAtwH7e.js","static/js/StatusPill.CaMNd3Oh.js","static/js/Chips.DfQiDass.js","static/js/Checkbox.DL1u8Fk-.js","static/js/demoData.Bo33Npei.js","static/js/cloud.-0zfazXy.js","static/js/gsap.BmURElnN.js","static/js/image.BGsyJXtx.js","static/js/TrendChart.ChkkktP6.js","static/js/AllocationChart.Bvee8PRI.js","static/js/PieChart.Cwoi2oyJ.js","static/js/useDrawOnce.BdszTJLp.js","static/js/AssistantPanel.qRes6J43.js","static/js/GmailConnectionPanel.urZUc37s.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.8irOFKpy.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.CB6g08xF.js","static/js/index.esm.21kfPeiZ.js","static/js/import.worker.BK_9cjhf.js"];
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
