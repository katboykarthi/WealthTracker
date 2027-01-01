const assert = require("node:assert/strict");
const path = require("node:path");
const { audit } = require("./appearance.cjs");

// Use the browser's own traversal, the real tracker hooks and the synthetic
// Firebase boundary from sync.cjs. No route or record is injected into history.
async function checkNavigation(context, out, errors, checks) {
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
  const button = name => page.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const surface = page.locator("#section-view");
  const key = () => page.evaluate(() => history.state?.wealthTracker);
  const returned = id => page.waitForFunction(value => history.state?.wealthTracker === value, id);
  const selected = async name => {
    const active = page.getByRole("tab", { name, exact: true, selected: true });
    await active.waitFor();
    assert(await active.evaluate(node => node === document.activeElement), "Lost focus returning to " + name);
  };
  const inspect = async (width, name) => {
    if ([390, 1440].includes(width)) await page.screenshot({ path: path.join(out, width + "-" + name + ".png") });
    await audit(page, width + "-" + name, errors, checks);
  };
  const travel = async (forward = false) => {
    const prior = await page.evaluate(() => {
      window.traversals ||= 0;
      window.addEventListener("popstate", () => { window.traversals++; }, { once: true });
      return window.traversals;
    });
    if (forward) await page.goForward();
    else await page.goBack();
    await page.waitForFunction(count => window.traversals > count, prior);
  };
  const confirm = (accept, pattern) => {
    const response = page.waitForEvent("dialog");
    page.once("dialog", prompt => accept ? prompt.accept() : prompt.dismiss());
    return response.then(prompt => assert.match(prompt.message(), pattern));
  };
  await page.addInitScript(() => {
    localStorage.setItem("wealthtracker.theme.mode", new URLSearchParams(location.search).get("mode"));
    window.entries = [];
    for (const method of ["pushState", "replaceState"]) {
      const write = history[method].bind(history);
      history[method] = (...args) => {
        write(...args);
        window.entries.push({ url: location.href, state: history.state });
      };
    }
  });

  try {
    for (const [width, mode] of [[390, "light"], [1440, "dark"], [320, "amoled"], [768, "light"]]) {
      await page.setViewportSize({ width, height: width >= 1024 ? 800 : 844 });
      const url = "https://fixture.test/?scenario=navigation&mode=" + mode;
      await page.goto(url);
      await button("Wealth").waitFor();
      await page.evaluate(() => sessionStorage.clear());
      const initial = await key();
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip to content" });
      assert(await skip.evaluate(node => node === document.activeElement), "Skip link should be first");
      const skipBox = await skip.boundingBox();
      assert(skipBox.width >= 44 && skipBox.height >= 44, "Skip link target at " + width);
      await page.keyboard.press("Enter");
      assert(await page.locator("#section-content").evaluate(node => node === document.activeElement));
      assert.equal(await key(), initial);
      assert.equal(page.url(), url);
      if (width === 1440) {
        await button("Wealth").focus();
        for (const size of [390, 1440]) {
          await page.setViewportSize({ width: size, height: 800 });
          await page.locator(size === 390 ? "main nav" : "aside nav").waitFor();
          assert(await button("Wealth").evaluate(node => node === document.activeElement),
            "Lost focus on Wealth at " + size);
          assert.equal(await key(), initial);
        }
      }
      await tab("Overview").press("ArrowRight");
      const holdings = await key();
      assert.notEqual(holdings, initial);
      await tab("Cash flow").click();
      await travel();
      await selected("Holdings");
      assert.equal(await page.title(), "Holdings - Dashboard - WealthTracker");
      await travel(true);
      await selected("Cash flow");
      assert.equal(await page.title(), "Cash flow - Dashboard - WealthTracker");
      await travel();
      await selected("Holdings");
      await button("Wealth").click();
      const assets = await key();
      assert.equal(await page.title(), "Assets - WealthTracker");
      await tab("Assets").click();
      assert.equal(await key(), assets);
      // Focus before scrolling so Playwright cannot scroll the target back into view.
      await tab("Assets").focus();
      // Setting scrollTop is synchronous, but the history listener runs on the scroll event.
      await surface.evaluate(el => new Promise(resolve => {
        el.addEventListener("scroll", () => resolve(), { once: true });
        el.scrollTop = 180;
      }));
      await page.waitForFunction(() => document.getElementById("section-view").scrollTop === 180);
      await page.keyboard.press("ArrowRight");
      await selected("Liabilities");
      assert.equal(await surface.evaluate(el => el.scrollTop), 0);
      await button("Money").click();
      await tab("Expenses").click();
      await travel();
      await selected("Income");
      await travel();
      await selected("Liabilities");
      await travel();
      await selected("Assets");
      assert.equal(await surface.evaluate(el => el.scrollTop), 180);
      await inspect(width, "HistoryReturn");
      await travel();
      await selected("Holdings");
      await travel(true);
      await selected("Assets");
      assert.equal(await surface.evaluate(el => el.scrollTop), 180);

      await button("Add asset").press("Enter");
      await button("Cash & Savings").click();
      const draft = dialog.getByLabel("Name", { exact: true });
      await draft.fill("Unsubmitted savings");
      await Promise.all([confirm(false, /Discard your unsaved edits/), travel()]);
      assert.equal(await draft.inputValue(), "Unsubmitted savings");
      await inspect(width, "HistoryDraft");
      await Promise.all([confirm(true, /Discard your unsaved edits/), travel()]);
      await dialog.waitFor({ state: "hidden" });
      await returned(assets);
      assert(await button("Add asset").evaluate(node => node === document.activeElement));
      assert.equal(await page.evaluate(() => sessionStorage.getItem("fixture.written")), null);

      await button("Open theme settings").click();
      await dialog.getByRole("radio", { name: mode === "dark" ? "Light" : "Dark", exact: true }).check();
      await travel();
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await page.locator("html").getAttribute("data-theme"), mode);
      await button("Add asset").click();
      await page.keyboard.press("Escape");
      await returned(assets);
      await travel();
      await selected("Holdings");

      // The dashboard picker hands off to an editor on another route.
      await button("Add asset").click();
      await dialog.getByRole("combobox").selectOption("cash");
      await button("Continue").click();
      await draft.waitFor();
      await travel();
      await dialog.waitFor({ state: "hidden" });
      await tab("Assets").waitFor();
      await travel();
      await selected("Holdings");
      await travel(true);
      await selected("Assets");
      assert.equal(await dialog.count(), 0);

      await button("Tools").click();
      await page.locator('input[type="file"]').setInputFiles({
        name: "sample.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Value\nReviewed stock,15.25"),
      });
      await button("Import 1").waitFor();
      await Promise.all([confirm(false, /discard your selection/), travel()]);
      await page.evaluate(() => sessionStorage.setItem("fixture.device", "pause"));
      await button("Import 1").click();
      await dialog.getByText(/Checking and saving/).waitFor();
      await travel();
      assert(await button("Import 1").isDisabled());
      await page.evaluate(() => window.dispatchEvent(new Event("fixture.resume")));
      await page.getByText("Saved 1 record.").waitFor();
      await travel();
      await selected("Assets");
      await travel(true);
      await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for / }).waitFor();
      assert.equal(await dialog.count(), 0);
      assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture.profile")).assets.length), 13);

      await button("Plan").click();
      await tab("Allocation").click();
      await button("Edit targets").click();
      const weight = page.getByLabel("Stocks & ETFs exact percentage");
      await weight.fill("101");
      await travel();
      await selected("Goals");
      await travel(true);
      await selected("Allocation");
      assert.equal(await weight.inputValue(), "101");
      assert(await button("Save targets").isDisabled());
      await weight.fill("60");
      await travel();
      await selected("Goals");
      await travel(true);
      await selected("Allocation");
      await page.getByText("Unsaved changes").waitFor();
      await button("Edit targets").click();
      assert.equal(await weight.inputValue(), "60");
      await Promise.all([confirm(false, /risk losing/), button("Sign out").click()]);
      assert.equal(await weight.inputValue(), "60");
      await Promise.all([confirm(true, /risk losing/), button("Sign out").click()]);
      const login = button("Continue with Google");
      await login.waitFor();
      await travel();
      assert(await login.isVisible());
      await login.click();
      await tab("Overview").waitFor();
      await travel(true);
      assert(await tab("Overview").isVisible());
      await button("Wealth").click();
      await page.getByText("No assets yet").waitFor();
      const entries = await page.evaluate(() => window.entries);
      assert(entries.length > 10);
      for (const entry of entries) {
        assert.equal(entry.url, url);
        assert.deepEqual(Object.keys(entry.state), ["wealthTracker"]);
        assert.match(entry.state.wealthTracker, /^\d+(-\d+){3}$/);
      }
      if ([390, 1440].includes(width)) {
        await page.keyboard.press("Control+k");
        const combo = dialog.getByRole("combobox", { name: "Jump to page or action" });
        await combo.waitFor();
        assert(await combo.evaluate(node => node === document.activeElement));
        await inspect(width, "QuickJump");
        await combo.fill("liabilities");
        await combo.press("Enter");
        await dialog.waitFor({ state: "hidden" });
        await tab("Liabilities").waitFor();
      }
      console.log("History checks passed at", width, mode);
    }
  } finally {
    await page.evaluate(() => localStorage.removeItem("wealthtracker.theme.mode")).catch(() => {});
    await page.close();
  }
}

module.exports = { checkNavigation };
