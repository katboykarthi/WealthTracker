const version = "8a85c08dd7ff76bc";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wdth-normal.B8X330ej.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.BcatFxNT.css","static/css/AppWorkspace.Bi8BVseR.css","static/css/Dashboard.Cv9MMAA9.css","static/css/AssetAllocation.D7K3SW9u.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/distribution.C33_WhPf.css","static/css/Import.BepQrQVQ.css","static/css/Records.CLf46ZJu.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/money-compact.BUiBOD0f.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.DDyDFnuI.js","static/js/AppWorkspace.DX3TgVIK.js","static/js/Dashboard.BfJibOyi.js","static/js/emotion-styled.browser.esm.CVoyJve9.js","static/js/AssetAllocation.CcdjxO9L.js","static/js/Assets.CyAoG_kD.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.Cd85qJgM.js","static/js/Liabilities.DKN4gFou.js","static/js/CurrencyView.B_RXFXGn.js","static/js/Income.D7MKLLDQ.js","static/js/Expenses.BrHBHyXB.js","static/js/CashRecords.BsUOwfDd.js","static/js/NetWorth.BpmkOAT3.js","static/js/ValuationNotes.aVOQ-ijn.js","static/js/useReferenceRates.Dh-TR7sK.js","static/js/referenceRates.3_EgRCwM.js","static/js/Goals.G5SZRyOD.js","static/js/Insights.BwA4SBLh.js","static/js/FinancialRow.DLeuUpSF.js","static/js/distribution.BJICU_K9.js","static/js/Period.CRZurKfk.js","static/js/Import.BW53cf7R.js","static/js/TradeAccounts.DdCABMDB.js","static/js/RecoveryStatusBanner.Cn9bsiag.js","static/js/readableDescription.3NUXp8mn.js","static/js/Records.Bgb1uZ4R.js","static/js/formatting.IqaZRI-D.js","static/js/AccountPage.D4KIkZ7O.js","static/js/BalancePreviewCard.VxSBaqCq.js","static/js/ReportExport.CHxdOrij.js","static/js/MoneyValue.DB2EXULg.js","static/js/Tabs.jbxKSBXI.js","static/js/StateView.Bqp5GK3U.js","static/js/StatusPill.a-aLoJWE.js","static/js/Chips.CiwEvnpQ.js","static/js/Checkbox.9TQmzcg5.js","static/js/demoData.9E7MxrRo.js","static/js/cloud.D5zR_iER.js","static/js/gsap.BmURElnN.js","static/js/image.Bt_xPtcI.js","static/js/TrendChart.8QMA_sEf.js","static/js/AllocationChart.BVp4qVVl.js","static/js/PieChart.D0xFyUf3.js","static/js/useDrawOnce.C4k5rvED.js","static/js/AssistantPanel.MC7PUJxG.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.BHSESbU1.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.DI_yUE9v.js","static/js/index.esm.koPP17Dx.js","static/js/import.worker.BK_9cjhf.js"];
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
