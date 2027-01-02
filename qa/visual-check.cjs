// Build an isolated copy in memory. Neither the app bundle nor Firebase gets a test login.
const fs = require("node:fs/promises");
const path = require("node:path");
const { build } = require("esbuild");
const { chromium, firefox, webkit } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");

const { checkAppearance, audit } = require("./appearance.cjs");
const { checkStatement } = require("./import.cjs");
const { checkFinance } = require("./finance.cjs");
const { checkSync, firebase } = require("./sync.cjs");
const { checkNavigation } = require("./navigation.cjs");
const { checkControls } = require("./controls.cjs");
const { checkSelection } = require("./selection.cjs");
const root = path.resolve(__dirname, "..");
const baseline = process.argv.includes("--baseline");
const workspaceOnly = process.argv.includes("--workspace");
const financeOnly = process.argv.includes("--finance");
const importOnly = process.argv.includes("--imports");
const syncOnly = process.argv.includes("--sync");
const navigationOnly = process.argv.includes("--navigation");
const controlsOnly = process.argv.includes("--controls");
const selectionOnly = process.argv.includes("--selection");
const engine = process.argv.includes("--firefox") ? firefox : process.argv.includes("--webkit") ? webkit : chromium;
const out = path.join(root, "artifacts", "v2", engine === chromium ? "" : engine.name(),
  workspaceOnly ? "workspace" : selectionOnly ? "selection" : controlsOnly ? "controls" : navigationOnly ? "navigation" : syncOnly ? "sync" : importOnly ? "imports" : financeOnly ? "finance" : baseline ? "before" : "current");
const widths = [320, 360, 390, 412, 430, 768, 1024, 1440, 1920];
const sections = {
  Overview: ["Dashboard"], Wealth: ["Assets", "Liabilities", "Net worth"],
  Money: ["Income", "Expenses", "Insights", "Accounts"], Plan: ["Goals", "Allocation"], Tools: ["Import"]
};
const fixture = `
  import { useEffect } from "react";
  import { useAllocation } from "./src/features/allocation/useAllocation";
  import { importPatch } from "./src/features/imports/patch";
  import { checkImportCapacity, documentLimit } from "./src/services/database/capacity";
  import { makeBackup } from "./src/features/backup/archive";
  const gate = new URLSearchParams(window.location.search).get("entry");
  export const app = null;
  export const isFirebaseConfigured = gate !== "configuration";
  export function useTrackerCloudSync(state) {
    const allocation = useAllocation();
    useEffect(() => {
      if (gate) return;
      const saved = sessionStorage.getItem("fixture.targets");
      allocation.initialize(saved ? JSON.parse(saved) : undefined, async (previous, draft) => {
        const failure = sessionStorage.getItem("fixture.fail");
        sessionStorage.removeItem("fixture.fail");
        if (failure) throw Object.assign(Error("Fixture"), { code: failure, latest: previous });
        sessionStorage.setItem("fixture.targets", JSON.stringify(draft));
      });
      state.setPhase("app");
      const scenario = new URLSearchParams(window.location.search).get("records");
      if (scenario === "empty") return;
      if (scenario === "filters") {
        const holdingImport = { batchId: "sample", account: "Example broker" };
        state.setAssets([
          { id: 1, name: "Maple Fund", typeId: "mutual_funds", holdingImport, value: 25, notes: "Growth" },
          { id: 2, name: "Oak Fund", typeId: "mutual_funds", value: 60, notes: "Income" },
          { id: 3, name: "Pocket", typeId: "cash", value: 10, holdingImport },
        ]);
        const date = new Date().toLocaleDateString("sv-SE");
        state.setIncomes([{ id: 1, name: "Salary", amount: 100, date },
          { id: 2, name: "Interest", amount: 2, statement: { account: "Sample bank" } }]);
        return;
      }
      if (scenario === "cash") {
        const date = new Date().toLocaleDateString("sv-SE");
        state.setIncomes([
          { id: 1, name: "Local interest", date, amount: "0.10" },
          { id: 2, name: "Local credit", date, amount: 0.2, currency: "INR" },
          { id: 3, name: "Overseas work", date, amount: "100.05", currency: "USD" },
          { id: 4, name: "Undated bonus", amount: "1.00", currency: "USD" },
        ]);
        state.setExpenses([
          { id: 5, name: "Local fee", date, amount: "0.31" },
          { id: 6, name: "Train", date, amount: "12.05", currency: "USD" },
          { id: 7, name: "Lunch", date, amount: "9.00", currency: "USD" },
          { id: 8, name: "Hotel", date, amount: null, currency: "EUR" },
        ]);
        return;
      }
      if (scenario === "invalid-amount") {
        state.setAssets([{ id: 1, name: "Unreadable", typeId: "cash", value: "unavailable" }]);
        return;
      }
      if (scenario === "valuation") {
        state.setAssets([
          { id: 1, name: "Sample FD", typeId: "fd", value: 10000, principal: 10000,
            startDate: "2020-01-31", tenureMonths: 12, rate: 8 },
          { id: 2, name: "Sample shares", typeId: "stocks", value: 1.005, shares: 0.5,
            cmp: 2.01, invested: 0, pnl: 1.005, priceUpdatedAt: "2020-02-15T12:00:00.000Z" },
          { id: 3, name: "Foreign cash", typeId: "cash", value: 999, currency: "USD" },
        ]);
        state.setLiabilities([{ id: 4, name: "Local debt", value: 0.33 }, { id: 5, name: "Foreign debt", value: 60, currency: "USD" }]);
        state.setGoals([{ id: 6, name: "Linked deposit", trackBy: "asset", linkedAssetId: 1, target: 21648.64 }]);
        state.setSnapshots([{ id: "original", value: 503.17, date: "2020-01-01" }]);
        return;
      }
      if (scenario === "mixed") {
        state.setAssets([{ id: 1, name: "Foreign", currency: "USD", value: 999, typeId: "cash" },
          { id: 2, name: "Local", currency: "INR", value: 200, typeId: "gold" }]);
        return;
      }
      if (scenario === "many") {
        const date = new Date().toLocaleDateString("sv-SE");
        state.setAssets(Array.from({ length: 12 }, (_, i) => ({
          id: i + 1, typeId: "cash", name: "Example long name " + i + " " + "a".repeat(55),
          currency: "INR", value: 999999999999 - i,
        })));
        state.setIncomes([{ id: "import/1", date: "2023-12-19", name: "Consulting", amount: 123.45,
          statement: { account: "Sample bank", reference: "123" } }, { id: 5, date, name: "Pay", amount: 2000 }]);
        state.setExpenses([{ id: "import/2", name: "Meals", date: "2023-12-21", amount: 105.99 }]);
        state.setSnapshots([{ id: "1", date: "2023-10-11", value: 1000 }, { id: "2", date: "2023-11-11", value: -500 },
          { id: "3", date: "2023-12-11", value: 1200 }]);
        return;
      }
      state.setAssets([{ id: 1, name: "Example savings", typeId: "cash", value: 45000, currency: "INR" }]);
      state.setLiabilities([{ id: 2, name: "Example loan", value: 12000, currency: "INR" }]);
      const date = new Date().toLocaleDateString("sv-SE");
      state.setIncomes([{ id: 3, name: "Salary", amount: 25000, date }]);
      state.setExpenses([{ id: 4, name: "Groceries", amount: 2400, date }]);
    }, []);
    const authUser = { uid: "fixture", displayName: "Example User" };
    if (gate === "checking") return { authLoading: true };
    if (gate === "login") return {};
    if (gate === "busy") return { signInBusy: true };
    if (gate === "failed") return { authError: "Google sign-in failed. Please try again." };
    if (gate === "hydrating") return { authUser, cloudLoading: true };
    if (gate === "denied") return { authUser, authError: "Access denied." };
    async function saveImport(batch) {
      const patch = importPatch(state, batch);
      const fail = sessionStorage.getItem("fixture.import");
      sessionStorage.removeItem("fixture.import");
      if (fail === "conflict") {
        if (batch.undoHoldings) state.setGoals([...state.goals, { id: 73, name: "Emergency fund",
          trackBy: "asset", linkedAssetId: batch.selected[0].id, manualCurrent: 1, target: 10 }]);
        else if (patch.assets) state.setAssets(state.assets.map(row => batch.changes.has(row) ? { ...row, value: 812.75 } : row));
        else state.setExpenses([...state.expenses, batch.expenseEntries[0]]);
        throw Object.assign(Error("Changed"), { code: "tracker-conflict" });
      }
      if (fail === "offline") {
        sessionStorage.setItem("fixture.batch", JSON.stringify(patch));
        throw Object.assign(Error("Offline"), { code: "unavailable" });
      }
      const prior = sessionStorage.getItem("fixture.batch");
      if (prior && prior !== JSON.stringify(patch)) throw Error("Retry changed the batch");
      sessionStorage.removeItem("fixture.batch");
      const profile = { assets: state.assets, incomes: state.incomes, expenses: state.expenses, goals: state.goals,
        snapshots: state.snapshots, liabilities: state.liabilities };
      if (sessionStorage.getItem("fixture.full")) profile.padding = "x".repeat(documentLimit - 13000);
      checkImportCapacity("wealthtrackerUsers/fixture", profile, patch);
      if (patch.assets) state.setAssets(patch.assets);
      if (patch.goals) state.setGoals(patch.goals);
      if (patch.incomes) state.setIncomes(patch.incomes);
      if (patch.expenses) state.setExpenses(patch.expenses);
    }
    const prepareBackup = async () => makeBackup(authUser.uid, { phase: "app", assets: state.assets,
      liabilities: state.liabilities, incomes: state.incomes, expenses: state.expenses, goals: state.goals,
      snapshots: state.snapshots });
    return { authUser, cloudHydrated: true, allocation, saveImport, prepareBackup };
  }
`;

async function bundle(development = false, sync = false) {
  const worker = await build({ absWorkingDir: root, entryPoints: ["src/services/import.worker.js"],
    bundle: true, write: false, format: "esm" });
  const result = await build({
    absWorkingDir: root, entryPoints: ["src/index.js"], outdir: "out",
    bundle: true, write: false, jsx: "automatic",
    define: { "import.meta.url": "location.href", "process.env.NODE_ENV": JSON.stringify(development ? "development" : "production"),
      "process.env.PUBLIC_URL": JSON.stringify("") },
    loader: { ".svg": "dataurl", ".woff2": "dataurl", ".png": "dataurl" },
    plugins: [{
      name: "synthetic-account",
      setup(builder) {
        builder.onResolve({ filter: /pdf\.worker\.min\.mjs\?url$/ }, () => ({
          path: require.resolve("pdfjs-dist/build/pdf.worker.min.mjs"), namespace: "pdf-worker",
        }));
        builder.onLoad({ filter: /.*/, namespace: "pdf-worker" }, async args => ({
          contents: await fs.readFile(args.path), loader: "file",
        }));
        const filter = sync ? /(?:\/firebase|^firebase\/(auth|firestore))$/ : /\/(firebase|useTrackerCloudSync)$/;
        builder.onResolve({ filter }, () => ({
          path: "fixture", namespace: "mock"
        }));
        builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: sync ? firebase : fixture, resolveDir: root }));
      }
    }]
  });
  const files = new Map(result.outputFiles.map(file => ["/" + path.basename(file.path), Buffer.from(file.contents)]));
  files.set("/import.worker.js", Buffer.from(worker.outputFiles[0].contents));
  files.set("/", '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Preview</title><link rel="stylesheet" href="/index.css"></head><body><div id="root"></div><script src="/index.js"></script></body></html>');
  return files;
}

async function run() {
  await fs.mkdir(out, { recursive: true });
  let files = await bundle(false);
  const browser = await engine.launch(engine === chromium ? { channel: process.env.QA_BROWSER || "chrome" } : {});
  const results = [];
  const errors = [];
  try {
    const createContext = () => browser.newContext({ serviceWorkers: "block", colorScheme: "light", reducedMotion: "reduce",
      hasTouch: controlsOnly || selectionOnly });
    const isolate = target => target.route("**/*", route => {
      const url = new URL(route.request().url());
      const file = files.get(url.pathname);
      if (url.origin !== "https://fixture.test" || !file) {
        if (!baseline && url.origin !== "https://fixture.test") errors.push("External request to " + url.origin);
        return route.abort();
      }
      const types = { ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript" };
      return route.fulfill({ body: file, contentType: types[path.extname(url.pathname)] || "text/html" });
    });
    let context = await createContext();
    await isolate(context);
    if (!workspaceOnly && !baseline && !importOnly && !financeOnly && !syncOnly && !navigationOnly && !controlsOnly) {
      const selection = {};
      const original = files;
      files = await bundle(false, true);
      await checkSelection(context, isolate, out, errors, selection, selectionOnly);
      files = original;
      await fs.writeFile(path.join(out, "selection.json"), JSON.stringify(selection, null, 2));
      console.log("Selection scans:", Object.keys(selection).length);
      if (selectionOnly) {
        if (errors.length) throw Error(errors.join("\n"));
        return;
      }
    }
    if (!workspaceOnly && !baseline && !importOnly && !financeOnly && !syncOnly && !navigationOnly) {
      const controls = {};
      const original = files;
      files = await bundle(true);
      await checkControls(context, out, errors, controls, controlsOnly);
      files = original;
      await fs.writeFile(path.join(out, "controls.json"), JSON.stringify(controls, null, 2));
      console.log("Control scans:", Object.keys(controls).length);
      if (controlsOnly) {
        if (errors.length) throw Error(errors.join("\n"));
        return;
      }
    }
    if (!workspaceOnly && !baseline && !importOnly && !financeOnly) {
      const sync = {};
      const original = files;
      files = await bundle(false, true);
      if (!syncOnly) {
        const navigation = {};
        await checkNavigation(context, out, errors, navigation);
        await fs.writeFile(path.join(out, "navigation.json"), JSON.stringify(navigation, null, 2));
        console.log("Navigation scans:", Object.keys(navigation).length);
        if (navigationOnly) {
          if (errors.length) throw Error(errors.join("\n"));
          return;
        }
      }
      await require("./book.cjs")(context, out, errors, sync);
      await checkSync(context, out, errors, sync);
      files = original;
      await fs.writeFile(path.join(out, "sync.json"), JSON.stringify(sync, null, 2));
      console.log("Sync scans:", Object.keys(sync).length);
      if (syncOnly) {
        if (errors.length) throw Error(errors.join("\n"));
        return;
      }
    }
    if (importOnly) {
      for (const [width, theme] of [[320, "amoled"], [390, "light"], [1440, "dark"]]) {
        const page = await context.newPage();
        await page.addInitScript(mode => localStorage.setItem("wealthtracker.theme.mode", mode), theme);
        page.on("pageerror", error => errors.push(error.message));
        page.setDefaultTimeout(6000);
        await page.setViewportSize({ width, height: 844 });
        await page.goto("https://fixture.test/");
        await page.getByRole("button", { name: "Tools", exact: true }).click();
        await checkStatement(page, width, out, errors, {});
        await page.close();
      }
      if (errors.length) throw Error(errors.join("\n"));
      console.log("Import checks passed.");
      return;
    }
    if (!workspaceOnly && !baseline) {
      const finance = {};
      await checkFinance(context, out, errors, finance);
      await fs.writeFile(path.join(out, "finance.json"), JSON.stringify(finance, null, 2));
      console.log("Finance scans:", Object.keys(finance).length);
      if (financeOnly) {
        if (errors.length) throw Error(errors.join("\n"));
        return;
      }
    }
    // Appearance checks start with an unused device, independent of earlier saved preferences.
    await context.close();
    context = await createContext();
    await isolate(context);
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
      const result = { width, aligned, boxes };
      results.push(result);
      if (!baseline) {
        if (width < 768) {
          const cleared = await page.evaluate(() => {
            const scroller = document.querySelector("#section-view");
            const content = document.querySelector("#section-content");
            const dock = document.querySelector("nav[aria-label='Primary navigation']");
            if (!scroller || !content || !dock) return false;
            scroller.scrollTop = scroller.scrollHeight;
            const ok = content.getBoundingClientRect().bottom <= dock.getBoundingClientRect().top + 2;
            scroller.scrollTop = 0;
            return ok;
          });
          if (!cleared) errors.push("Mobile last content cannot scroll above navigation at " + width);
        } else {
          const compact = width < 1024;
          const toggle = page.getByRole("button", { name: /^(Collapse|Expand) navigation$/ });
          if (await toggle.getAttribute("aria-expanded") !== String(!compact)) errors.push("Initial rail at " + width);
          await toggle.click();
          if (await toggle.getAttribute("aria-expanded") !== String(compact)) errors.push("Rail toggle at " + width);
          await toggle.click();
        }
        if ([768, 1024].includes(width)) {
          await page.locator(".wt-dashboard").waitFor();
          await page.screenshot({ path: path.join(out, width + "-Dashboard.png") });
        }
        const masks = await nav.locator('button [aria-hidden="true"]').evaluateAll(nodes =>
          nodes.map(node => getComputedStyle(node).maskImage)
        );
        if (masks.length !== 5 || masks.some(mask => !mask.startsWith("url("))) {
          errors.push("Missing navigation glyphs at " + width);
        }
        if (await nav.locator('[aria-current="page"]').count() !== 1) {
          errors.push("Missing current section at " + width);
        }
        result.themes = await checkAppearance(page, width, out, errors);
        if (width === 390 || width === 1440) {
          const themeTrigger = page.getByRole("button", { name: "Open theme settings" });
          const appearanceDialog = page.getByRole("dialog", { name: "Appearance" });
          await themeTrigger.click();
          await appearanceDialog.waitFor();
          await appearanceDialog.getByRole("radio", { name: "Market Grid", exact: true }).check();
          await appearanceDialog.getByRole("button", { name: "Apply", exact: true }).click();
          await page.waitForSelector('html[data-backdrop="market-grid"]');
          await page.waitForTimeout(550);
          await page.screenshot({ path: path.join(out, width + "-Mode-MarketGrid.png") });
          await audit(page, "mode-market-grid", errors, result.themes);

          await themeTrigger.click();
          await appearanceDialog.waitFor();
          await appearanceDialog.getByRole("radio", { name: "Matte M3", exact: true }).check();
          await appearanceDialog.getByRole("button", { name: "Apply", exact: true }).click();
          await page.waitForSelector('html[data-backdrop="matte"]');
          await page.waitForTimeout(550);
          await page.screenshot({ path: path.join(out, width + "-Mode-Matte.png") });
          await audit(page, "mode-matte", errors, result.themes);

          await themeTrigger.click();
          await appearanceDialog.waitFor();
          await appearanceDialog.getByRole("radio", { name: "Pixel Live", exact: true }).check();
          await appearanceDialog.getByRole("button", { name: "Apply", exact: true }).click();
          await page.waitForSelector('html[data-backdrop="pixel-live"]');
          const blurBtn = page.getByRole("button", { name: "Blur currency amounts" });
          await blurBtn.click();
          await page.waitForSelector('[data-privacy-blur="true"]');
          await page.waitForTimeout(550);
          await page.screenshot({ path: path.join(out, width + "-Mode-PrivacyBlur.png") });
          await audit(page, "mode-privacy-blur", errors, result.themes);
          await page.getByRole("button", { name: "Show currency amounts" }).click();
          await page.evaluate(() => localStorage.clear());
        }
        const dashboard = page.locator(".wt-dashboard");
        const clipped = await dashboard.evaluate(el => [el, ...el.querySelectorAll(".wt-balance,.wt-actions,.wt-summary,.wt-panel,.wt-tabs")]
          .filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className));
        if (clipped.length) errors.push("Dashboard overflow at " + width + ": " + clipped);
        for (const name of ["Take snapshot", "Add asset"]) {
          const opener = page.getByRole("button", { name, exact: true });
          await opener.click();
          const dialog = page.getByRole("dialog");
          await dialog.waitFor();
          if (width === 390 || width === 1440) {
            await page.screenshot({ path: path.join(out, width + "-" + name.replace(" ", "") + ".png") });
            await audit(page, name, errors, result.themes);
          }
          await page.keyboard.press("Escape");
          if (!await opener.evaluate(el => document.activeElement === el)) errors.push(name + " lost focus at " + width);
        }
        const dashboardTab = label => page.getByRole("tab", { name: label, exact: true });
        await dashboardTab("Overview").press("ArrowRight");
        await page.getByRole("searchbox", { name: "Search holdings" }).fill("Example");
        if (width === 390 || width === 1440) await audit(page, "holdings", errors, result.themes);
        await dashboardTab("Holdings").press("End");
        await page.getByRole("heading", { name: "Cash flow entries" }).waitFor();
        if (width === 390 || width === 1440) await audit(page, "cash-flow", errors, result.themes);
        await dashboardTab("Cash flow").press("Home");
        await page.locator('#dashboard-view-overview[aria-selected="true"]').waitFor();
        await page.getByRole("heading", { name: /Net worth ·/ }).evaluate(el => el.closest("#section-view").scrollTop = 0);
      }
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
            if (!baseline && ["Wealth", "Money", "Plan", "Tools"].includes(section)) {
              await audit(page, label, errors, result.themes);
            }
            if (!baseline && label === "Import") {
              await checkStatement(page, width, out, errors, result.themes);
            }
            if (label === "Dashboard" && !baseline) {
              await audit(page, "dashboard-light", errors, result.themes);
              result.dashboard = result.themes["dashboard-light"];
            } else if (label === "Dashboard") {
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
    if (!baseline) {
      const gates = {
        checking: "Checking sign-in", configuration: "Set up WealthTracker", login: "Track your net worth",
        busy: "Track your net worth", failed: "Track your net worth", hydrating: "Opening your tracker",
        denied: "Couldn’t open your tracker", onboarding: "Welcome to WealthTracker"
      };
      for (const width of [320, 390, 1440]) {
        const gatePage = await context.newPage();
        gatePage.setDefaultTimeout(10000);
        gatePage.on("pageerror", error => errors.push(error.message));
        await gatePage.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
        const entry = {};
        results.find(row => row.width === width).entry = entry;
        if (width === 320) await gatePage.emulateMedia({ colorScheme: "dark" });
        for (const [name, heading] of Object.entries(gates)) {
          await gatePage.goto("https://fixture.test/?entry=" + name);
          await gatePage.getByRole("heading", { name: heading, exact: true }).waitFor();
          if (await gatePage.locator("nav").count()) errors.push("Workspace visible before hydration");
          if (await gatePage.locator("main").evaluate(el => el.scrollWidth > el.clientWidth)) errors.push("Entry overflow " + name);
          if (name === "busy" && !await gatePage.getByRole("button", { name: "Signing in…" }).isDisabled()) errors.push("Sign-in repeated");
          if (["configuration", "failed", "denied"].includes(name)) await gatePage.getByRole("alert").waitFor();
          if (["login", "denied", "onboarding", "hydrating"].includes(name)) {
            await gatePage.screenshot({ path: path.join(out, width + "-" + name + ".png"), fullPage: true });
            await audit(gatePage, name, errors, entry);
          }
          if (name === "onboarding") {
            await gatePage.getByRole("button", { name: "Get started" }).click();
            await gatePage.getByRole("heading", { name: /Net worth ·/ }).waitFor();
          }
        }
        await gatePage.close();
      }
      const charts = await context.newPage();
      charts.setDefaultTimeout(10000);
      charts.on("pageerror", error => errors.push(error.message));
      await charts.setViewportSize({ width: 390, height: 844 });
      await charts.goto("https://fixture.test/?records=empty");
      await charts.getByText("Add assets to populate allocation.").waitFor();
      if (await charts.locator(".wt-dashboard .recharts-wrapper").count()) errors.push("Chart on empty Dashboard");
      await charts.goto("https://fixture.test/?records=many");
      await charts.getByRole("region", { name: /Net worth by snapshot/ }).locator("svg").first().waitFor();
      await charts.locator(".wt-dashboard .recharts-pie-sector").first().waitFor();
      if (await charts.locator(".dashboard-anim").evaluateAll(nodes => nodes.some(n => n.getAnimations().length))) {
        errors.push("Dashboard entrance motion with reduced motion enabled");
      }
      await charts.emulateMedia({ reducedMotion: "no-preference" });
      await charts.locator("#section-content").waitFor();
      await charts.emulateMedia({ reducedMotion: "reduce" });
      await charts.waitForFunction(() => !document.querySelector(".wt-balance").getAnimations().length);
      await charts.close();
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
