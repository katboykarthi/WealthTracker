// Package only the sample component and theme for a local, offline review.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { build } = require("esbuild");
const { chromium } = require("playwright");

async function preview() {
  const root = path.resolve(__dirname, "..");
  const outdir = path.join(root, "artifacts", "v2", "accounts");
  const { outputFiles, metafile } = await build({
    absWorkingDir: root, outdir, write: false, metafile: true, bundle: true, jsx: "automatic",
    minify: true, legalComments: "inline",
    loader: { ".svg": "dataurl", ".woff2": "dataurl", ".png": "dataurl" },
    stdin: { resolveDir: root, loader: "jsx", contents: [
      'import "./src/background.css";',
      'import "./src/styles/variables.css";',
      'import "./src/styles/globals.css";',
      'import { createRoot } from "react-dom/client";',
      'import { ThemeProvider } from "./src/design-system/theme/ThemeProvider";',
      'import AccountPreview from "./src/features/accounts/AccountPreview";',
      'createRoot(document.getElementById("root")).render(<ThemeProvider><AccountPreview /></ThemeProvider>);',
    ].join("\n") },
  });
  const blocked = Object.keys(metafile.inputs).filter(file => /firebase|services\/database\/ledger|useTrackerCloudSync/i.test(file));
  assert.deepEqual(blocked, []);
  const css = outputFiles.find(file => file.path.endsWith(".css")).text;
  const js = outputFiles.find(file => file.path.endsWith(".js")).text;
  const html = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; font-src data:; img-src data: blob:">',
    "<title>Account review · WealthTracker sample</title><style>", css, "</style></head>",
    '<body><div id="root"></div><script>', js.replace(/<\/script/gi, "<\\/script"), "</script></body></html>",
  ].join("\n");
  await fs.mkdir(outdir, { recursive: true });
  const file = path.join(outdir, "AccountReview.html");
  await fs.writeFile(file, html);
  const browser = await chromium.launch({ channel: process.env.QA_BROWSER || "chrome" });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => { if (/^https?:/.test(request.url())) errors.push("External request"); });
    await page.goto(pathToFileURL(file).href);
    await page.getByRole("button", { name: "Try updated refund" }).click();
    await page.getByText("2 records need accounts").waitFor();
    await page.getByRole("combobox", { name: "Account for groceries" }).selectOption("everyday");
    await page.getByRole("combobox", { name: "Account for refund" }).selectOption("everyday");
    await page.getByText("Both statements match").waitFor();
    const history = page.getByRole("region", { name: "Account history" });
    const finalBalance = history.locator(".wt-history-summary strong");
    assert.equal(await finalBalance.innerText(), "₹54,650");
    await history.getByText("−₹300", { exact: true }).waitFor();
    await history.getByRole("radio", { name: "Rainy day" }).check();
    assert.equal(await finalBalance.innerText(), "₹85,000");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await page.getByText("1 record needs an account").waitFor();
    await page.getByRole("button", { name: "Open theme settings" }).click();
    await page.getByRole("radio", { name: "Dark", exact: true }).check();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    console.log("Offline account preview passed", file);
  } finally {
    await browser.close();
  }
}
preview().catch(error => { console.error(error); process.exitCode = 1; });
