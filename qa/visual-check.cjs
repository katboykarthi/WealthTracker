// Build an isolated copy in memory. Neither the app bundle nor Firebase gets a test login.
const fs = require("node:fs/promises");
const path = require("node:path");
const { build } = require("esbuild");
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");

const root = path.resolve(__dirname, "..");
const baseline = process.argv.includes("--baseline");
const out = path.join(root, "artifacts", "v2", baseline ? "before" : "current");
const widths = [320, 360, 390, 412, 768, 1024, 1440, 1920];
const sections = {
  Overview: ["Dashboard"], Wealth: ["Assets", "Liabilities", "Net Worth"],
  Money: ["Income", "Expenses", "Insights"], Plan: ["Goals", "Allocation"], Tools: ["Import"]
};
const fixture = `
  import { useEffect } from "react";
  export const isFirebaseConfigured = true;
  export function useTrackerCloudSync(state) {
    useEffect(() => {
      state.setPhase("app");
      state.setAssets([{ id: 1, name: "Example savings", typeId: "cash", value: 45000, currency: "INR" }]);
      state.setLiabilities([{ id: 2, name: "Example loan", value: 12000, currency: "INR" }]);
      const date = new Date().toISOString().slice(0, 10);
      state.setIncomes([{ id: 3, name: "Salary", amount: 25000, date }]);
      state.setExpenses([{ id: 4, name: "Groceries", amount: 2400, date }]);
    }, []);
    return { authUser: { uid: "fixture", displayName: "Example User" }, cloudHydrated: true };
  }
`;

async function bundle() {
  const result = await build({
    absWorkingDir: root, entryPoints: ["src/index.js"], outdir: "out",
    bundle: true, write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    loader: { ".svg": "dataurl", ".woff2": "dataurl", ".png": "dataurl" },
    plugins: [{
      name: "synthetic-account",
      setup(builder) {
        builder.onResolve({ filter: /\/(firebase|useTrackerCloudSync)$/ }, () => ({
          path: "fixture", namespace: "mock"
        }));
        builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: fixture, resolveDir: root }));
      }
    }]
  });
  const files = new Map(result.outputFiles.map(file => ["/" + path.basename(file.path), Buffer.from(file.contents)]));
  files.set("/", '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Preview</title><link rel="stylesheet" href="/index.css"></head><body><div id="root"></div><script src="/index.js"></script></body></html>');
  return files;
}

async function run() {
  await fs.mkdir(out, { recursive: true });
  const files = await bundle();
  const browser = await chromium.launch({ channel: process.env.QA_BROWSER || "chrome" });
  const results = [];
  const errors = [];
  try {
    const context = await browser.newContext({ serviceWorkers: "block", colorScheme: "light", reducedMotion: "reduce" });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      const file = files.get(url.pathname);
      if (url.origin !== "https://fixture.test" || !file) return route.abort();
      const types = { ".css": "text/css", ".js": "text/javascript" };
      return route.fulfill({ body: file, contentType: types[path.extname(url.pathname)] || "text/html" });
    });
    for (const width of widths) {
      const page = await context.newPage();
      page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
      page.setDefaultTimeout(10000);
      await page.setViewportSize({ width, height: width < 768 ? 844 : 960 });
      await page.goto("https://fixture.test/", { waitUntil: "domcontentloaded" });
      const nav = page.locator("nav").filter({ hasText: "Overview" });
      await nav.getByText("Tools", { exact: true }).waitFor();
      const boxes = await nav.locator("button").evaluateAll(buttons => buttons.map(button => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return { x, y, width, height };
      }));
      const aligned = boxes.length === 5 && boxes.every(b =>
        b.width >= 44 && b.height >= 44 && b.x >= 0 && b.x + b.width <= width &&
        (width < 768 ? b.y === boxes[0].y : b.height <= 64 && b.x === boxes[0].x)
      );
      if (!baseline) {
        const masks = await nav.locator('button [aria-hidden="true"]').evaluateAll(nodes =>
          nodes.map(node => getComputedStyle(node).maskImage)
        );
        if (masks.length !== 5 || masks.some(mask => !mask.startsWith("url("))) {
          errors.push("Missing navigation glyphs at " + width);
        }
        if (await nav.locator('[aria-current="page"]').count() !== 1) {
          errors.push("Missing current section at " + width);
        }
        await page.getByRole("button", { name: "Open theme settings" }).click();
        const dialog = page.getByRole("dialog", { name: "Theme settings" });
        const bounds = await dialog.boundingBox();
        if (!bounds || bounds.x < 0 || bounds.x + bounds.width > width) {
          errors.push("Theme picker clipped at " + width);
        }
        for (const name of ["Dark", "Amoled", "Light"]) {
          const mode = dialog.getByRole("button", { name, exact: true });
          await mode.click();
          await dialog.locator('[aria-pressed="true"]').filter({ hasText: name }).waitFor();
        }
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
      }
      results.push({ width, aligned, boxes });
      if (!aligned && !baseline) errors.push("Primary navigation layout at " + width);
      if ([390, 1440].includes(width)) {
        for (const [section, pages] of Object.entries(sections)) {
          const button = nav.getByRole("button", { name: section, exact: true });
          // The legacy Tools label wraps below the viewport. Capture that page via the keyboard.
          if (baseline && width < 768 && section === "Tools") await button.press("Enter");
          else await button.click();
          for (const label of pages) {
            if (pages.length > 1) await page.getByRole("tab", { name: label, exact: true }).click();
            await page.waitForTimeout(700);
            await page.screenshot({ path: path.join(out, width + "-" + label.replace(" ", "") + ".png") });
            if (label === "Dashboard") {
              const report = await new AxeBuilder({ page }).analyze();
              results.at(-1).dashboard = report.violations.map(v => ({
                rule: v.id, impact: v.impact, count: v.nodes.length
              }));
            }
          }
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
    await fs.writeFile(path.join(out, "report.json"), JSON.stringify({ results, errors }, null, 2));
  }
  console.table(results.map(({ width, aligned, boxes, dashboard }) => ({
    width, aligned, height: boxes[0]?.height, axeRules: dashboard?.length
  })));
  if (errors.length) throw Error(errors.join("\n"));
}
run().catch(error => { console.error(error); process.exitCode = 1; });
