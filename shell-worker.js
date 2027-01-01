const version = "022a711bd16d6548";
const files = ["index.html","manifest.webmanifest","wallet-192.png","wallet-512.png","wallet-maskable.png","static/media/roboto-flex-latin-wght-normal.CLrrlM-j.woff2","static/media/pdf.worker.min.yatZIOMy.mjs","static/css/index.C7QAvq2T.css","static/css/AppWorkspace.CYx2fhl7.css","static/css/Dashboard.Bx7ZZT80.css","static/css/AssetAllocation.DDkhMzS9.css","static/css/Assets.CyFS9q_E.css","static/css/performance.CIHGg8tJ.css","static/css/CashRecords.MXztViF6.css","static/css/debt-history-goals.WbImkIb1.css","static/css/Insights.B8xSU0k0.css","static/css/Import.BepQrQVQ.css","static/css/Records.Uy51eSCn.css","static/css/AccountPage.w_037Ocw.css","static/css/BalancePreviewCard.CG6jh5kA.css","static/css/portfolio-review.BAlarQQ9.css","static/css/Tabs.CGyrS2rR.css","static/css/StatusPill.BQcCkbNw.css","static/css/Chips.B7B6qO-a.css","static/css/Checkbox.jBQRliZ2.css","static/css/AssistantPanel.88cnPfCx.css","static/js/react.BCMO2SX1.js","static/js/main.CQeI1Y9-.js","static/js/AppWorkspace.CjeKoJng.js","static/js/Dashboard.BDsAENNH.js","static/js/emotion-styled.browser.esm.BsFgJ6lW.js","static/js/AssetAllocation.rcrWCQT1.js","static/js/Assets.VrDwyxHh.js","static/js/holdingFilters.Cn6wIpM8.js","static/js/performance.B9gKN-Qu.js","static/js/Liabilities.EgF-xrsd.js","static/js/CurrencyView.nXNNWIx7.js","static/js/Income.D3EWjJde.js","static/js/Expenses.DH0iaqnR.js","static/js/CashRecords.DDvxUWRS.js","static/js/NetWorth.DCX7wLBf.js","static/js/ValuationNotes.BTQKFMPd.js","static/js/useReferenceRates._RA5fKmM.js","static/js/referenceRates.C-M2OoYa.js","static/js/Goals.wX91PgR_.js","static/js/Insights.BghCZOSg.js","static/js/Period.DDEu0VWs.js","static/js/Import.4R2ppeaG.js","static/js/TradeAccounts.HS9gFbqz.js","static/js/RecoveryStatusBanner.D7Nhc4sU.js","static/js/Records.DcgMwYS9.js","static/js/formatting.BTbtXACc.js","static/js/AccountPage.Ry5wbg9Q.js","static/js/BalancePreviewCard.BChgp0bI.js","static/js/ReportExport.DbFkHoWv.js","static/js/MoneyValue.tn2g2JMV.js","static/js/Tabs.gAqOjgak.js","static/js/StateView.DzkM9ldD.js","static/js/StatusPill.6No3MaeI.js","static/js/Chips.hwlTP4iP.js","static/js/Checkbox.BviMFzVh.js","static/js/cloud.D-pdxZDW.js","static/js/statementPairs.C3v1-w9h.js","static/js/restore.lQZugAyK.js","static/js/geography.Bo4BCj9K.js","static/js/tradeCash.Cbzg44sg.js","static/js/loanRates.DOCJTcG2.js","static/js/contributions.BXV2uMry.js","static/js/loanExpenseReview.B9SzPppX.js","static/js/transferCorrection.CggEo-N7.js","static/js/gsap.BmURElnN.js","static/js/image.BKOmm5Ot.js","static/js/TrendChart.hesC0Wbm.js","static/js/AllocationChart.DWHtIAvw.js","static/js/PieChart.DV-evu27.js","static/js/useDrawOnce.K96iYjz_.js","static/js/AssistantPanel.B9azzfax.js","static/js/useOffline.M1C-Ep07.js","static/js/readStatementPdf.BOUm8Ptw.js","static/js/fileWorker.CRv3_aKY.js","static/js/spreadsheet.Bwq_OsSL.js","static/js/index-native.Bjg9ZLmK.js","static/js/index.esm.DrYYJYWE.js","static/js/index.esm.DSYsok94.js","static/js/import.worker.BK_9cjhf.js"];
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
