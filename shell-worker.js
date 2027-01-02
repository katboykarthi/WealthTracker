const version = "ab095d5df31baf73";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wdth-normal.B8X330ej.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.BcatFxNT.css","static/css/AppWorkspace.DcLpV4IO.css","static/css/Dashboard.Cv9MMAA9.css","static/css/AssetAllocation.D7K3SW9u.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/distribution.C33_WhPf.css","static/css/Import.BepQrQVQ.css","static/css/Records.CLf46ZJu.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/money-compact.BUiBOD0f.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.CXmqIgBR.js","static/js/AppWorkspace.CuRh8_fE.js","static/js/Dashboard.uoEv0aF4.js","static/js/emotion-styled.browser.esm.LChEqYmE.js","static/js/AssetAllocation.F3DVefUM.js","static/js/Assets.aEVEEGn1.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.BfXvgjRi.js","static/js/Liabilities.Cuxe12gq.js","static/js/CurrencyView.BsncuyCC.js","static/js/Income.BnmxT7pj.js","static/js/Expenses.Bs1TA1pv.js","static/js/CashRecords.up9rInEy.js","static/js/NetWorth.IEUU7hP8.js","static/js/ValuationNotes.DbyD7xU9.js","static/js/useReferenceRates.GRidZXqR.js","static/js/referenceRates.hL8u_FbJ.js","static/js/Goals.CcIV4fvC.js","static/js/Insights.6eCTHUSi.js","static/js/FinancialRow.wUIUjZ0J.js","static/js/distribution.DVWGSrcI.js","static/js/Period.CFl-obIg.js","static/js/Import.C1n72PYx.js","static/js/TradeAccounts.AVUxemYw.js","static/js/RecoveryStatusBanner.CphmMU5l.js","static/js/readableDescription.3NUXp8mn.js","static/js/Records.CHVqZXpl.js","static/js/formatting.CkJs1BnI.js","static/js/AccountPage.J99MZiGN.js","static/js/BalancePreviewCard.DBHhaNZ_.js","static/js/ReportExport.DW74nKw7.js","static/js/MoneyValue.CGVYuqzm.js","static/js/Tabs.DCTQhAar.js","static/js/StateView.BczLal-E.js","static/js/StatusPill.CSUEBzmn.js","static/js/Chips.DGyjCUth.js","static/js/Checkbox.CxjsTBIl.js","static/js/cloud.Cd9-2lFJ.js","static/js/statementPairs.CCc0NL3e.js","static/js/restore.B8wrAncK.js","static/js/geography.C6c_kM5j.js","static/js/tradeCash.SDVhnXc2.js","static/js/loanRates.DllaNLCh.js","static/js/contributions.DG1dxAMI.js","static/js/loanExpenseReview.l6ofuEF5.js","static/js/transferCorrection.dbZAMs-M.js","static/js/gsap.BmURElnN.js","static/js/image.BgaIyaPA.js","static/js/TrendChart.hDJBWm_U.js","static/js/AllocationChart.D5bIki0Z.js","static/js/PieChart.BpB6p-3V.js","static/js/useDrawOnce.Dm_C56BI.js","static/js/AssistantPanel.BI9nCOWw.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.DBkgeD3g.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.kextJtGM.js","static/js/index.esm.wL7rWaj-.js","static/js/import.worker.BK_9cjhf.js"];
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
