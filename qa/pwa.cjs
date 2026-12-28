const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright");
const root = path.resolve(process.argv[2]);
const scope = "/WealthTracker/";
const types = { ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css", ".woff2": "font/woff2",
  ".html": "text/html", ".png": "image/png", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
let update = false;
const server = http.createServer((req, res) => {
  const name = req.url.slice(scope.length) || "index.html";
  const file = path.resolve(root, name);
  if (!req.url.startsWith(scope) || !file.startsWith(root + path.sep) ||
      !Object.hasOwn(types, path.extname(name)) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.setHeader("content-type", types[path.extname(name)]);
  res.setHeader("cache-control", "no-store");
  if (name === "shell-worker.js" && update) return res.end(fs.readFileSync(file, "utf8").replace('const version = "', 'const version = "update-'));
  res.end(fs.readFileSync(file));
});

async function run() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + server.address().port + scope;
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => route.request().url().startsWith(url) ? route.continue() : route.abort());
    await page.goto(url);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const entryResources = () => page.evaluate(() => performance.getEntriesByType("resource").map(r => r.name));
    const online = await entryResources();
    const manifest = await page.evaluate(async () => (await fetch("manifest.webmanifest")).json());
    assert.equal(manifest.display, "standalone");
    assert(manifest.icons.some(icon => icon.sizes === "512x512" && icon.purpose === "maskable"));
    const cacheInfo = () => page.evaluate(async () => {
      const keys = await caches.keys();
      return { keys, urls: (await (await caches.open(keys[0])).keys()).map(r => r.url) };
    });
    const current = await cacheInfo();
    assert.equal(current.keys.length, 1);
    assert(current.urls.some(u => u.includes("/static/js/main.")));
    assert(current.urls.some(u => u.includes("/pdf.worker.min.") && u.endsWith(".mjs")));
    assert(current.urls.every(u => u.startsWith(url) && !u.includes("?") && !u.endsWith(".map")));
    await page.evaluate(async () => { await fetch("profile?private=true"); });
    assert.deepEqual(await cacheInfo(), current);
    await page.context().setOffline(true);
    await page.reload();
    await page.getByText(/Offline\. Reconnect/).waitFor();
    // The entry screen must not execute workspace routes. The shell still
    // caches their modules and CSS for an offline visit after installation.
    const routes = ["Dashboard", "AccountPage", "AssetAllocation", "Assets", "Expenses", "Goals",
      "Import", "Income", "Insights", "Liabilities", "NetWorth"];
    const charts = ["AllocationChart", "TrendChart"];
    const offline = await entryResources();
    for (const name of ["cloud", "fileWorker", "import.worker", "spreadsheet", "index-native"]) {
      const matches = current.urls.filter(src => src.startsWith(url + "static/js/" + name + "."));
      assert.equal(matches.length, 1, name + " should be cached once");
      assert(!online.includes(matches[0]) && !offline.includes(matches[0]), name + " should be deferred");
    }
    const XLSX = require("xlsx");
    const workbook = XLSX.utils.book_new();
    const sample = [["Name", "Value"], ["Synthetic", 12.5]];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(sample), "Sheet1");
    const excel = Array.from(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }));
    const archive = Array.from(await require("./archive.cjs")());
    const workerResults = await page.evaluate(async ({ factory, excel, archive }) => {
      const { createFileWorker } = await import(factory);
      async function parse(file) {
        const worker = createFileWorker();
        try {
          return await new Promise((resolve, reject) => {
            worker.onmessage = event => resolve(event.data);
            worker.onerror = () => reject(Error("Offline worker failed"));
            worker.postMessage(file);
          });
        } finally { worker.terminate(); }
      }
      const file = new File([new Uint8Array(archive)], "locked.zip");
      return Promise.all([parse(new File([new Uint8Array(excel)], "sample.xlsx")),
        parse(new File(["Name,Value\nSynthetic,12.5"], "sample.csv")),
        parse(new File(['"unclosed'], "bad.csv")), parse(file), parse({ file, password: "synthetic test" })]);
    }, { factory: current.urls.find(src => src.startsWith(url + "static/js/fileWorker.")), excel, archive });
    assert.deepEqual(workerResults, [{ rows: sample, date1904: false },
      { rows: [["Name", "Value"], ["Synthetic", "12.5"]] }, { failed: true, code: "text" },
      { failed: true, code: "password" },
      { type: "CSV", rows: [["Date", "Narration", "Amount"], ["2024-01-01", "Bus fare", "-15.75"]] }]);
    console.log("Verified offline Excel, CSV and locked ZIP workers, including invalid input.");
    for (const name of [...routes, ...charts]) {
      const moduleUrl = current.urls.find(u => u.startsWith(url + "static/js/" + name + "."));
      assert(moduleUrl, name + " should be cached");
      assert(!online.includes(moduleUrl), name + " should be deferred on first load");
      assert(!offline.includes(moduleUrl), name + " should be deferred on offline reload");
      assert(await page.evaluate(async src => {
        const chunk = await import(src);
        // Shared chunks can expose the page through a nested module namespace.
        return [chunk, ...Object.values(chunk)].some(value => typeof value?.default === "function");
      }, moduleUrl), name);
      if (name === "Dashboard") {
        const resources = await entryResources();
        for (const chart of charts) {
          assert(!resources.some(src => src.startsWith(url + "static/js/" + chart + ".")),
            chart + " should load only when Dashboard renders chart data");
        }
      }
    }
    const styles = fs.readdirSync(path.join(root, "static/css"));
    for (const file of styles) assert(current.urls.includes(url + "static/css/" + file), file);
    console.log("Verified deferred pages offline", routes.length, "charts", charts.length, "cached styles", styles.length);
    await page.context().setOffline(false);
    update = true;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    page.once("dialog", dialog => dialog.accept());
    await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Update available" }).click()]);
    const latest = await cacheInfo();
    assert.equal(latest.keys.length, 1);
    assert.notEqual(current.keys[0], latest.keys[0]);
    assert.deepEqual(errors, []);
    console.log("Verified scoped offline shell, manifest, private request bypass and accepted service worker update.", latest.urls.length);
  } finally { await browser.close(); }
}
run().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
