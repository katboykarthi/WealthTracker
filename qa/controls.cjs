const assert = require("node:assert/strict");
const path = require("node:path");
const { audit } = require("./appearance.cjs");

async function checkControls(context, out, errors, checks, touch) {
  const page = await context.newPage();
  page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
  page.setDefaultTimeout(5000);
  const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
  const sorter = button(/^Sort by/);
  const menu = page.getByRole("menu");
  const item = name => menu.getByRole("menuitemradio", { name });
  const search = page.getByRole("searchbox");
  const table = page.locator(".wt-record-table");
  const focus = async locator => assert(await locator.evaluate(node => document.activeElement === node),
    "Unexpected focus on " + await page.evaluate(() => document.activeElement.outerHTML.slice(0, 160)));
  const inspect = async (width, name) => {
    const clipped = await page.locator(".wt-chip, .wt-menu-button, .wt-menu, .wt-menu button, .wt-chips, .wt-browser")
      .evaluateAll(nodes => nodes.filter(node => {
        const box = node.getBoundingClientRect();
        return node.scrollWidth > node.clientWidth + 1 || box.left < -1 || box.right > innerWidth + 1 ||
          (node.tagName === "BUTTON" && (box.height < 48 || box.width < 48)) ||
          (node.matches(".wt-menu") && (box.top < 0 || box.bottom > innerHeight));
      }).map(node => node.outerHTML.slice(0, 120)));
    assert.deepEqual(clipped, [], "Clipped control at " + width + " " + name + " " + clipped.join(", "));
    if ([390, 1440].includes(width) && ["SortMenu", "RecordChips"].includes(name)) {
      await page.screenshot({ path: path.join(out, width + "-" + name + ".png") });
    }
    await audit(page, width + "-" + name, errors, checks);
  };
  await page.addInitScript(() => {
    const params = new URLSearchParams(location.search);
    localStorage.setItem("wealthtracker.theme.mode", params.get("mode"));
    if (params.has("fallback")) Object.defineProperty(HTMLElement.prototype, "showPopover", { value: undefined });
  });

  try {
    for (const [width, mode] of [[390, "light"], [1440, "dark"], [320, "amoled"], [768, "light"]]) {
      await page.setViewportSize({ width, height: width === 768 ? 480 : 844 });
      const url = "https://fixture.test/?records=filters&mode=" + mode;
      await page.goto(url);
      await button("Wealth").click();
      const filterBtn = button("Filter and sort assets");
      await filterBtn.or(sorter).first().waitFor();
      if (await filterBtn.isVisible()) {
        await filterBtn.click();
        const searchBtn = button("Search assets");
        if (await searchBtn.isVisible()) await searchBtn.click();
      }
      if (touch) {
        await sorter.tap();
        await item("Name A–Z").tap();
        await button(/^Sort by Name A–Z/).waitFor();
        await button("Imported").tap();
        await page.getByText(/Showing 2 of 3/).waitFor();
        await button("Clear filters").tap();
        await sorter.tap();
        await item("Highest amount").tap();
      }
      const total = await page.locator(".wt-money-hero").innerText();
      const selectBtn = page.locator(".wt-compact-select-btn:visible");
      if (await selectBtn.count() > 0 && (await selectBtn.innerText()).trim() === "Select") {
        await selectBtn.click();
      }
      const rowNames = () => page.locator(".wt-record-table:visible th[scope='row'], .wt-compact-list:visible .wt-compact-name");
      await page.getByRole("checkbox", { name: "Select Oak Fund" }).check();
      await button("Delete (1)").waitFor();
      await sorter.scrollIntoViewIfNeeded();
      await sorter.press("ArrowUp");
      await focus(item("Name Z–A"));
      await page.keyboard.press("ArrowDown");
      await focus(item("Highest amount"));
      await inspect(width, "SortMenu");
      await page.keyboard.press("End");
      await page.keyboard.press("Home");
      await page.keyboard.type("low");
      await focus(item("Lowest amount"));
      await page.keyboard.press("Enter");
      await focus(sorter);
      assert.equal(await button("Delete (1)").count(), 0);
      assert.match(await rowNames().first().innerText(), /^Pocket/);
      await sorter.click();
      await focus(item("Lowest amount"));
      await page.keyboard.press("Escape");
      await focus(sorter);
      await sorter.click();
      await menu.waitFor();
      await page.goBack();
      await menu.waitFor({ state: "hidden" });
      await focus(sorter);
      await sorter.click();
      await page.keyboard.press("Tab");
      await focus(button("Price review"));
      await sorter.press("ArrowDown");
      await page.keyboard.press("Shift+Tab");
      await focus(sorter);
      await sorter.click();
      await menu.waitFor();
      await sorter.click();
      await menu.waitFor({ state: "hidden" });
      await sorter.click();
      await search.click();
      await focus(search);
      assert.equal(await menu.count(), 0);

      if (await selectBtn.count() > 0 && (await selectBtn.innerText()).trim() === "Select") {
        await selectBtn.click();
      }
      await page.getByRole("checkbox", { name: "Select Pocket" }).check();
      await button("Price review").press("Space");
      assert.equal(await button("Delete (1)").count(), 0);
      await button("Imported").click();
      await search.fill("Fund");
      await search.press("Enter");
      await search.fill("Growth");
      await search.press("Enter");
      await page.getByText(/Showing 1 of 3/).waitFor();
      assert.equal(await rowNames().count(), 1);
      await rowNames().filter({ hasText: /^Maple Fund/ }).waitFor();
      assert.equal(await page.locator(".wt-money-hero").innerText(), total);
      await inspect(width, "RecordChips");
      await button("Remove search term Growth").press("Delete");
      await focus(search);
      await search.fill("x".repeat(90));
      await search.press("Enter");
      await page.getByText("No matches").waitFor();
      await inspect(width, "LongToken");
      await button("Clear filters").click();
      await focus(search);
      assert.equal(await rowNames().count(), 3);
      await button(/^Sort by Lowest amount/).waitFor();
      if (width === 320) {
        await page.setViewportSize({ width: 320, height: 420 });
        await sorter.scrollIntoViewIfNeeded();
        await sorter.click();
        await menu.waitFor();
        await page.locator("#section-view").evaluate(node => { node.scrollTop = node.scrollHeight; });
        await menu.waitFor({ state: "hidden" });
        await page.setViewportSize({ width: 320, height: 844 });
      }
      await button("Overview").click();
      await page.getByRole("tab", { name: "Holdings" }).click();
      await button("Imported").click();
      await page.getByText(/Showing 2 of 3/).waitFor();
      await button("Money").click();
      await button("Filter and sort income").click();
      await button("Missing date").click();
      const compactName = page.locator(".wt-compact-list:visible .wt-compact-name").filter({ hasText: /^Interest/ });
      const tableHeader = page.locator(".wt-record-table:visible").getByRole("rowheader", { name: /^Interest/ });
      await compactName.or(tableHeader).first().waitFor();
      assert.equal(await page.locator(".wt-compact-list:visible .wt-compact-row, .wt-record-table:visible tbody tr").count(), 1);
      console.log("Menu and filter checks passed at", width, mode);
    }
    await page.goto("https://fixture.test/?records=filters&mode=light&fallback");
    await button("Wealth").click();
    const fallbackFilter = button("Filter and sort assets");
    await fallbackFilter.or(page.getByRole("combobox", { name: "Sort by" })).first().waitFor();
    if (await fallbackFilter.isVisible()) await fallbackFilter.click();
    await page.getByRole("combobox", { name: "Sort by" }).selectOption("Lowest amount");
    assert.match(await page.locator(".wt-record-table:visible th[scope='row'], .wt-compact-list:visible .wt-compact-name").first().innerText(), /^Pocket/);
    await page.goto("https://fixture.test/?records=cash&mode=light");
    await button("Money").click();
    await page.getByRole("tab", { name: "Expenses" }).click();
    await page.getByRole("combobox", { name: "Cash flow currency" }).selectOption("EUR");
    await button("Filter and sort expenses").click();
    await button("Check amounts").click();
    await page.locator(".wt-record-table:visible th[scope='row'], .wt-compact-list:visible .wt-compact-name").filter({ hasText: /^Hotel/ }).waitFor();
    await page.getByRole("combobox", { name: "Cash flow currency" }).selectOption("INR");
    assert.equal(await button("Check amounts").count(), 0);
  } finally {
    await page.evaluate(() => localStorage.removeItem("wealthtracker.theme.mode")).catch(() => {});
    await page.close();
  }
}

module.exports = { checkControls };
