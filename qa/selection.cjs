const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");
const { audit, waitForDialogEntry } = require("./appearance.cjs");

// Use Chromium's own page zoom in a fresh, disposable profile. No CSS zoom,
// emulated device scale or existing Chrome preferences are involved.
async function zoomed(zoom, isolate, visit) {
  const prefix = path.resolve(os.tmpdir(), "wealthtracker-zoom-");
  const dir = await fs.mkdtemp(prefix);
  let context;
  try {
    await fs.mkdir(path.join(dir, "Default"));
    await fs.writeFile(path.join(dir, "Default", "Preferences"), JSON.stringify({
      partition: { default_zoom_level: { x: Math.log(zoom) / Math.log(1.2) } },
    }));
    context = await chromium.launchPersistentContext(dir, {
      channel: process.env.QA_BROWSER || "chrome", viewport: null, args: ["--window-size=1320,960"],
      serviceWorkers: "block", reducedMotion: "reduce",
    });
    await isolate(context);
    await visit(context);
  } finally {
    await context?.close();
    if (path.resolve(dir).startsWith(prefix) && path.dirname(dir) === path.dirname(prefix)) {
      await fs.rm(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

async function focused(control) {
  const details = await control.evaluate(node => {
    const ring = matchMedia("(forced-colors: active)").matches ? node : node.nextElementSibling;
    const box = ring.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return {
      focused: node === document.activeElement,
      visible: parseFloat(getComputedStyle(ring).outlineWidth) >= 2 && hit === node,
      label: node.labels[0].getBoundingClientRect().height >= 48,
      target: node.parentElement.getBoundingClientRect().width >= 48,
    };
  });
  assert.deepEqual(details, { focused: true, visible: true, label: true, target: true });
}

async function checkSelection(context, isolate, out, errors, checks, touch) {
  const chrome = context.browser().browserType() === chromium;
  const interactionsOnly = !chrome && process.argv.includes("--interactions-only");
  if (interactionsOnly) console.log("Selection interactions only. No axe scans in this run.");
  async function run(browser, key, mode, { width, height, size = 100, rtl = false, zoom = 1 } = {}) {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
    page.on("pageerror", error => errors.push(error.message));
    if (width) await page.setViewportSize({ width, height });
    await page.addInitScript(({ mode, rtl, size }) => {
      localStorage.setItem("wealthtracker.theme.mode", mode);
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.dir = rtl ? "rtl" : "ltr";
        document.documentElement.style.fontSize = size + "%";
      });
    }, { mode, rtl, size });
    const button = name => page.getByRole("button", { name, exact: true });
    const scenario = name => page.goto("https://fixture.test/?scenario=" + name);
    const capture = async name => {
      const clipped = await page.locator("#section-view, .wt-checkbox, .wt-check-text, .wt-record-table, " +
        ".wt-record-status, .wt-review, .wt-sync-review, .wt-modal-panel, .wt-modal-content, .wt-modal footer")
        .evaluateAll(nodes => nodes.filter(n => n.scrollWidth > n.clientWidth + 1)
          .map(n => n.className + " " + n.scrollWidth + "/" + n.clientWidth));
      assert.deepEqual(clipped, [], key + "-" + name + " overflow " + clipped);
      const file = path.join(out, key + "-" + name + ".png");
      if (zoom === 1) await page.screenshot({ path: file });
      else {
        const session = await browser.newCDPSession(page);
        const { data } = await session.send("Page.captureScreenshot");
        await fs.writeFile(file, Buffer.from(data, "base64"));
        await session.detach();
      }
      if (!interactionsOnly) await audit(page, key + "-" + name, errors, checks);
    };
    try {
      await scenario("navigation-selection");
      await button("Wealth").click();
      const dims = await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio, visualViewport.scale]);
      console.log("Selection", key, dims);
      assert.equal(dims[3], 1);
      if (zoom !== 1) assert(Math.abs(dims[2] - zoom) < .02 && dims[0] <= 1320 / zoom);
      const selectBtn = page.locator(".wt-compact-select-btn:visible");
      await page.locator(".wt-record-table:visible, .wt-compact-list:visible").first().waitFor();
      if (await selectBtn.count() > 0 && (await selectBtn.innerText()).trim() === "Select") {
        await selectBtn.click();
      }
      const all = page.getByRole("checkbox", { name: "Select page" });
      const first = page.getByRole("checkbox", { name: /^Select Example savings/ });
      await first.press("Space");
      await focused(first);
      assert.match(await all.ariaSnapshot(), /\[checked=mixed\]/);
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Shift+Tab");
      if (await selectBtn.isVisible()) await page.keyboard.press("Shift+Tab");
      await focused(all);
      await capture("Partial");
      if (chrome && key === "390") {
        await page.emulateMedia({ forcedColors: "active" });
        await focused(all);
        assert.match(await all.ariaSnapshot(), /\[checked=mixed\]/);
        await page.emulateMedia({ forcedColors: "none" });
      }
      await all.press("Space");
      await button("Delete (10)").waitFor();
      await button("Next").press("Enter");
      assert(!(await all.isChecked()));
      await page.keyboard.press("Tab");
      await focused(all);
      await all.press("Space");
      await button("Delete (12)").waitFor();
      await all.press("Space");
      await button("Delete (10)").press("Enter");
      await page.keyboard.press("Escape");
      assert(await button("Delete (10)").evaluate(n => document.activeElement === n));
      await button("Tools").click();
      await page.getByRole("tab", { name: "Income & Expenses", exact: true }).click();
      const rows = Array.from({ length: 26 }, (_, i) => "01/03/26,Row " + i + ",-1.00,T" + i);
      rows[0] = "01/03/26,Example " + "Long".repeat(16) + ",-1223456.78,T0";
      rows[1] = "31/02/26,Invalid,1.00,T1";
      await page.locator('input[type="file"]').setInputFiles({ name: "selection.csv", mimeType: "text/csv",
        buffer: Buffer.from("Date,Narration,Amount,Ref No\n" + rows.join("\n")) });
      const dialog = page.getByRole("dialog");
      await waitForDialogEntry(dialog);
      const boxes = dialog.getByRole("checkbox");
      await boxes.first().press("Space");
      await focused(boxes.first());
      assert.match(await boxes.nth(1).ariaSnapshot(), /\[disabled\]/);
      await capture("ReviewRows");
      await page.keyboard.press("Tab");
      await focused(boxes.nth(2));
      if (touch && !zoom) await dialog.getByText(/^Example Long/).tap();
      else await boxes.first().press("Space");
      await button("Import 25").waitFor();
      await dialog.getByRole("button", { name: "Next" }).press("Enter");
      await page.keyboard.press("Tab");
      await focused(boxes.first());
      assert(await boxes.first().isChecked());
      await button("Cancel").press("Enter");

      await scenario("linked");
      await button("Wealth").click();
      await page.locator(".wt-record-table:visible, .wt-compact-list:visible").first().waitFor();
      if (await selectBtn.count() > 0 && (await selectBtn.innerText()).trim() === "Select") {
        await selectBtn.click();
      }
      await page.getByRole("checkbox", { name: "Select Rainy day" }).press("Space");
      await button("Delete (1)").click();
      await page.evaluate(() => sessionStorage.setItem("fixture.device", "link"));
      await button("Delete permanently").click();
      await button("Review changes").click();
      const device = dialog.getByRole("radio", { name: "This device" });
      const consent = dialog.getByRole("checkbox", { name: /fallback balance.*Travel fund/ });
      await device.press("Space");
      assert(await button("Apply changes").isDisabled());
      await consent.press("Space");
      await focused(consent);
      assert(await button("Apply changes").isEnabled());
      await capture("Consent");
      await dialog.getByRole("radio", { name: "Cloud", exact: true }).press("Space");
      await device.press("Space");
      assert(!(await consent.isChecked()));
      assert(await button("Apply changes").isDisabled());
      await page.keyboard.press("Escape");
      assert(await button("Review changes").evaluate(n => n === document.activeElement));
    } finally {
      await page.close();
    }
  }
  await run(context, "390", "light", { width: 390, height: 844 });
  await run(context, "1440", "dark", { width: 1440, height: 960 });
  await run(context, "320-text", "amoled", { width: 320, height: 640, size: 200, rtl: true });
  await run(context, "640-short", "light", { width: 640, height: 320, size: 150 });
  if (!chrome) return;
  for (const zoom of [2, 4]) {
    await zoomed(zoom, isolate, ctx => run(ctx, zoom + "x-zoom", "light", { zoom, rtl: zoom === 4 }));
  }
}

module.exports = { checkSelection };
