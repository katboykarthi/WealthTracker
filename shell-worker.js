const version = "bfbc72890071c1a2";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wdth-normal.B8X330ej.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.BcatFxNT.css","static/css/AppWorkspace.Bi8BVseR.css","static/css/Dashboard.Cv9MMAA9.css","static/css/AssetAllocation.D7K3SW9u.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/distribution.C33_WhPf.css","static/css/Import.BepQrQVQ.css","static/css/Records.CLf46ZJu.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/money-compact.BUiBOD0f.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/css/GmailConnectionPanel.CtJWVp57.css","static/js/react.BCMO2SX1.js","static/js/main.BhAL6B11.js","static/js/AppWorkspace.DWQTJYnk.js","static/js/Dashboard.B8p3CzAU.js","static/js/emotion-styled.browser.esm.Bx6aydUc.js","static/js/AssetAllocation.DwJcek_V.js","static/js/Assets.CF5k68Yv.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.DGpC8Lig.js","static/js/Liabilities.DcPnEQLn.js","static/js/CurrencyView.CLtWZfso.js","static/js/Income.UnyIWmy1.js","static/js/Expenses.CLPt75cq.js","static/js/CashRecords.pYY3v_WK.js","static/js/NetWorth.CI0ak9t8.js","static/js/ValuationNotes._ZfCyn3A.js","static/js/useReferenceRates.DV19zRwS.js","static/js/referenceRates.CHMLDrGq.js","static/js/Goals.CxNr380J.js","static/js/Insights.D3uxiWBc.js","static/js/FinancialRow.DD62UA7C.js","static/js/distribution.DbxU6e8L.js","static/js/Period.CYl5hJWC.js","static/js/Import.DEDzmbPw.js","static/js/TradeAccounts.BaSwoFrh.js","static/js/RecoveryStatusBanner.DKAu4No-.js","static/js/readableDescription.3NUXp8mn.js","static/js/Records.DAFms0bh.js","static/js/formatting.mEHucrLr.js","static/js/AccountPage.lu1H10oJ.js","static/js/BalancePreviewCard.CBHRnpo6.js","static/js/ReportExport.BdY3o-Uj.js","static/js/MoneyValue.DIqeTdWh.js","static/js/Tabs.8HV0Ek9Y.js","static/js/StateView.BFowYib_.js","static/js/StatusPill.CZEfp0zp.js","static/js/Chips.DL5n4kN1.js","static/js/Checkbox.M4b7fh9l.js","static/js/demoData.CNuvd2gZ.js","static/js/cloud.CM2d9dyq.js","static/js/gsap.BmURElnN.js","static/js/image.BDoyiLHx.js","static/js/TrendChart.Co5l0KDZ.js","static/js/AllocationChart.C_QHDpCP.js","static/js/PieChart.D2nQVYwl.js","static/js/useDrawOnce.9uChTpFS.js","static/js/AssistantPanel.BeXATWOR.js","static/js/GmailConnectionPanel.Ddg_6Ep9.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.BOIUXgAg.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.Dt1kYcPz.js","static/js/index.esm.CUG4a89D.js","static/js/import.worker.BK_9cjhf.js"];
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
