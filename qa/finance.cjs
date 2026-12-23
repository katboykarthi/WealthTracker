const assert = require("node:assert/strict");
const path = require("node:path");
const { audit } = require("./appearance.cjs");

async function checkFinance(context, out, errors, checks) {
  const page = await context.newPage();
  page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
  page.setDefaultTimeout(6000);
  const button = name => page.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name, exact: true }).click();
  const dialog = page.getByRole("dialog");
  const field = name => dialog.getByLabel(name, { exact: true });
  const table = page.locator(".wt-record-table");
  const period = page.getByRole("combobox", { name: "Reporting period" });
  const load = async (width, records, mode, height = width >= 1024 ? 960 : 844) => {
    await page.setViewportSize({ width, height });
    await page.goto("https://fixture.test/?records=" + records + "&mode=" + mode);
    await button("Wealth").waitFor();
    assert.equal(await page.locator("html").getAttribute("data-theme"), mode);
  };
  await page.addInitScript(() => {
    const mode = new URLSearchParams(location.search).get("mode");
    if (mode) localStorage.setItem("wealthtracker.theme.mode", mode);
  });
  const shot = name => page.screenshot({ path: path.join(out, page.viewportSize().width + "-" + name + ".png") });
  const check = async (name, scan = false) => {
    const key = page.viewportSize().width + "-" + name;
    const clipped = await page.locator(".wt-finance, .wt-modal-content, .wt-finance *, .wt-modal-content *")
      .evaluateAll(nodes => nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 2 &&
        !n.matches("input, select, thead, .recharts-wrapper *") && !n.closest("thead"))
        .map(n => n.tagName + "." + n.className + " " + n.scrollWidth + "/" + n.clientWidth));
    if (clipped.length) errors.push(key + " overflow: " + clipped.join(", "));
    if (scan) await audit(page, key, errors, checks);
  };

  try {
    for (const [width, theme] of [[390, "light"], [1440, "dark"], [320, "amoled"]]) {
      await load(width, "valuation", theme);
      await page.locator(".wt-balance").getByText("₹10,825", { exact: true }).waitFor();
      await button("Take snapshot").click();
      await dialog.getByText(/2 records in other currencies excluded/).waitFor();
      await check("snapshot-note", true);
      await button("Save snapshot").click();
      await button("Wealth").click();
      const summary = page.locator(".wt-summary");
      await summary.getByText("₹10,825.33", { exact: true }).waitFor();
      await summary.getByText("+₹824.32", { exact: true }).waitFor();
      await summary.getByText("1 of 2 with cost").waitFor();
      await table.getByText(/Estimated at maturity/).waitFor();
      const stale = table.getByText(/Recorded price .* stale/);
      await stale.waitFor();
      await check("valuation", true);
      if (width !== 320) {
        await page.getByText("Snapshot saved.").waitFor({ state: "hidden" });
        await shot("Valuations");
      }
      await button("Edit Sample shares").click();
      await dialog.getByText(/Enter a purchase cost/).waitFor();
      await field("Notes (optional)").fill("Only a note");
      await button("Save changes").click();
      await stale.waitFor();
      await button("Edit Sample FD").click();
      await dialog.getByText("2021-01-31", { exact: true }).waitFor();
      assert.equal(await dialog.getByText("₹10,824.32", { exact: true }).count(), 2);
      await check("deposit", true);
      if (width !== 320) await shot("Deposit");
      await dialog.getByRole("switch", { name: "Use recorded balance" }).check();
      await field("Recorded balance (₹)").fill("9500.05");
      await button("Save changes").click();
      await summary.getByText("₹9,501.06", { exact: true }).waitFor();
      await button("Edit Sample FD").click();
      assert(await dialog.getByRole("switch", { name: "Use recorded balance" }).isChecked());
      await dialog.getByRole("switch").uncheck();
      await button("Save changes").click();
      await summary.getByText("₹10,825.33", { exact: true }).waitFor();
      await page.getByRole("combobox", { name: "Portfolio currency" }).selectOption("USD");
      await summary.getByText("USD 999", { exact: true }).waitFor();
      await tab("Liabilities");
      await summary.getByText("₹0.33", { exact: true }).first().waitFor();
      await page.getByRole("combobox", { name: "Portfolio currency" }).selectOption("USD");
      await summary.getByText("USD 60", { exact: true }).first().waitFor();
      await tab("Net Worth");
      await table.getByText("₹10,825", { exact: true }).waitFor();
      await table.getByText("₹503.17", { exact: true }).waitFor();
      await check("valued-history", true);
      await button("Plan").click();
      await table.getByText("50.0%", { exact: true }).waitFor();
      await tab("Allocation");
      assert.equal(await page.locator(".wt-portfolio-total").innerText(), "₹10,825.33");
      await button("Wealth").click();
      await tab("Assets");
      await button("Add asset").click();
      await button("Stocks & Equity").click();
      await field("Stock name").fill("Fractional");
      await field("Shares").fill("0.5");
      await field("Current market price (₹)").fill("2.01");
      await field("Average price (₹)").fill("1.01");
      await dialog.getByText("₹1.01", { exact: true }).waitFor();
      await dialog.getByText("₹0.51", { exact: true }).waitFor();
      await button("Save asset").click();
      await summary.getByText("₹10,826.34", { exact: true }).waitFor();
      await table.getByText(/Manual price/).waitFor();
      await table.getByRole("checkbox", { name: "Select Sample FD" }).check();
      await button("Delete (1)").click();
      await dialog.getByText("Linked deposit will use its fallback balance of ₹0.").waitFor();
      await check("linked-removal", true);
      await button("Delete permanently").click();
      await button("Overview").click();
      await page.getByText("Using fallback balance").waitFor();
      assert.equal(await page.getByRole("progressbar", { name: "Linked deposit" }).getAttribute("aria-valuenow"), "0");
      await button("Plan").click();
      await tab("Goals");
      await table.getByText("Using fallback balance").waitFor();
      await button("Edit Linked deposit").click();
      const linked = dialog.getByRole("combobox", { name: "Linked asset" });
      assert.equal(await linked.locator("option").count(), 3);
      await linked.selectOption({ label: "Fractional · ₹1.01" });
      await button("Save changes").click();
      await table.getByText("Fractional", { exact: true }).waitFor();

      await load(width, "empty", theme);
      await button("Wealth").click();
      await tab("Liabilities");
      await button("Add liability").click();
      await field("Loan name").fill("Training");
      await field("Principal (INR)").fill("1000");
      await field("Annual interest (%)").fill("12");
      await field("Monthly EMI (INR)").fill("10");
      await field("Start date").fill("2024-01-31");
      await button("Save liability").click();
      await dialog.getByRole("alert").filter({ hasText: /outstanding balance/ }).waitFor();
      await field("Monthly EMI (INR)").fill("400");
      await dialog.getByText("₹18.26", { exact: true }).waitFor();
      await dialog.getByRole("textbox", { name: /Outstanding balance/ }).fill("725.25");
      await button("Save liability").click();
      await table.getByText("₹725.25", { exact: true }).waitFor();
      const schedule = button("Schedule for Training");
      await schedule.press("Enter");
      await dialog.getByText("₹1,018.26", { exact: true }).waitFor();
      await dialog.getByText("2024-02-29").waitFor();
      await dialog.getByText("₹218.26", { exact: true }).waitFor();
      await check("amortization", true);
      if (width !== 320) await shot("Amortization");
      await page.keyboard.press("Escape");
      assert(await schedule.evaluate(el => document.activeElement === el));
      await button("Edit Training").click();
      assert.equal(await dialog.getByRole("textbox", { name: /Outstanding balance/ }).inputValue(), "725.25");
      await field("Monthly EMI (INR)").fill("50");
      await button("Save changes").click();
      await schedule.click();
      await dialog.getByRole("button", { name: "Last" }).click();
      await dialog.getByRole("table").getByText("₹0", { exact: true }).waitFor();
      await button("Done").click();
      await button("Overview").click();
      await page.locator(".wt-balance").getByText("−₹725.25", { exact: true }).waitFor();
    }
    await load(390, "invalid-amount", "light");
    await page.getByRole("alert").filter({ hasText: /Check missing/ }).waitFor();
    assert(await button("Take snapshot").isDisabled());
    await button("Wealth").click();
    await tab("Net Worth");
    assert(await button("Take snapshot").isDisabled());

    for (const width of [390, 1440]) {
      await load(width, "empty", "light");
      await button("Wealth").click();
      await page.getByText("No assets yet").waitFor();
      await check("empty", true);
      await button("Add asset").press("Enter");
      await check("picker", true);
      await button("Cash & Savings").press("Enter");
      await field("Name").fill("Rainy day");
      await field("Value").fill("12500.25");
      await shot("AssetEditor");
      await check("asset-editor", true);
      await button("Save asset").click();
      await button("Edit Rainy day").click();
      await field("Value").fill("12500.75");
      await button("Save changes").click();
      await table.getByText("₹12,500.75").first().waitFor();
      await page.getByRole("searchbox").fill("missing");
      await page.getByText("No matches").waitFor();
      await page.getByRole("searchbox").fill("");
      await page.getByRole("combobox", { name: "Asset type" }).selectOption("cash");
      await page.getByRole("combobox", { name: "Sort by" }).selectOption({ label: "Name Z–A" });

      await button("Plan").click();
      await button("New goal").click();
      await dialog.getByRole("combobox", { name: "Template" }).selectOption("emergency_fund");
      await field("Target (INR)").fill("25001.50");
      await dialog.getByRole("radio", { name: "Asset" }).check();
      await dialog.getByRole("combobox", { name: "Linked asset" }).selectOption({ index: 1 });
      await check("goal-editor", true);
      await button("Create goal").click();
      await table.getByText("50.0%").waitFor();
      await table.getByText("Rainy day").waitFor();
      await check("goals", true);
      await shot("LinkedGoal");
      await button("Overview").click();
      const progress = page.getByRole("progressbar", { name: "Emergency Fund" });
      assert.equal(await progress.getAttribute("aria-valuenow"), "50");
      await button("Wealth").click();
      await tab("Liabilities");
      await button("Add liability").click();
      await field("Loan name").fill("Education");
      await field("Principal (INR)").fill("1250");
      await field("Monthly EMI (INR)").fill("120");
      await field("Start date").fill("2020-01-31");
      await dialog.getByRole("textbox", { name: /Outstanding balance/ }).fill("400.25");
      await shot("LoanEditor");
      await check("loan-editor", true);
      await button("Save liability").click();
      await table.getByText("₹400.25").waitFor();
      await table.getByText("₹0", { exact: true }).waitFor();
      await button("Edit Education").click();
      await field("Loan name").fill("Student");
      await button("Save changes").click();
      await button("Overview").click();
      await page.locator(".wt-balance").getByText("₹12,100.5", { exact: true }).waitFor();
      await button("Wealth").click();
      await tab("Net Worth");
      await button("Take snapshot").click();
      await button("Save snapshot").click();
      await table.getByText(/₹12,100\.5/).waitFor();

      await button("Money").click();
      for (const [kind, label] of [["income", "Income source"], ["expense", "Expense name"]]) {
        if (kind === "expense") await tab("Expenses");
        await button("Add " + kind).click();
        await field(label).fill("Sample " + kind);
        await field("Amount (INR)").fill("1.001");
        await button("Save " + kind).click();
        await dialog.getByRole("alert").waitFor();
        await check(kind + "-invalid", true);
        await field("Amount (INR)").fill("0.25");
        await button("Save " + kind).click();
        await button("Edit Sample " + kind).click();
        await field("Notes (optional)").fill("Edited note");
        await button("Save changes").click();
        await table.getByText("Edited note").waitFor();
        await page.getByRole("checkbox", { name: "Select Sample " + kind }).check();
        await button("Delete (1)").click();
        await page.keyboard.press("Escape");
        assert(await button("Delete (1)").evaluate(el => document.activeElement === el));
        await button("Delete (1)").click();
        await button("Delete permanently").click();
        await page.getByText("No " + kind + " entries").waitFor();
      }
      await tab("Insights");
      await page.getByText("No monthly trend").waitFor();
      await check("no-trend", true);

      await load(width, "many", "dark");
      await button("Wealth").click();
      await check("long-balances", true);
      await shot("LongBalances");
      await page.getByRole("checkbox", { name: "Select page" }).check();
      await button("Next").click();
      await table.getByRole("checkbox").first().check();
      assert(await page.getByRole("checkbox", { name: "Select page" }).evaluate(el => el.indeterminate));
      await button("Delete (11)").click();
      assert.equal(await dialog.locator("li").count(), 11);
      await check("delete", true);
      const list = dialog.getByRole("region", { name: "Records to delete" });
      await dialog.getByRole("button", { name: "Close" }).press("Tab");
      assert(await list.evaluate(el => document.activeElement === el));
      await page.keyboard.press("End");
      await page.waitForFunction(() => document.querySelector("dialog [role=region]").scrollTop > 0);
      await button("Cancel").click();
      await button("Delete (11)").click();
      await button("Delete permanently").click();
      assert.equal(await table.locator("tbody tr").count(), 1);
      await tab("Net Worth");
      await page.locator(".recharts-line-curve").waitFor();
      await shot("Timeline");
      await check("timeline", true);
      await button("Money").click();
      await period.selectOption("2023-12");
      await button("Edit Consulting").click();
      await field("Notes (optional)").fill("Keep the day");
      await button("Save changes").click();
      await table.getByText("2023-12-19").waitFor();
      await table.getByText("Sample bank").waitFor();
      await tab("Insights");
      await period.selectOption("all");
      await page.locator(".recharts-bar-rectangle").first().waitFor();
      await table.getByText("+₹17.46").waitFor();
      await page.getByText("Income updated successfully").waitFor({ state: "hidden" });
      await page.locator(".wt-finance-panel").scrollIntoViewIfNeeded();
      await shot("CashTrend");
      await check("cash-trend", true);
      await tab("Expenses");
      await period.selectOption("2023-12");
      await button("Edit Meals").click();
      await field("Month").fill("2024-01");
      await button("Save changes").click();
      await page.getByText("No expense entries").waitFor();
      await period.selectOption("2024-01");
      await table.getByText("2024-01-01").waitFor();
    }

    // Intercept both existing lookup endpoints before the app can issue a request.
    await page.route("https://api.mfapi.in/mf/search?*", route => route.fulfill({
      json: [{ schemeCode: "800", schemeName: "Synthetic Direct Growth" }],
    }));
    await page.route("https://api.mfapi.in/mf/800/latest", route => route.fulfill({
      json: { data: [{ nav: "20.0000", date: "29-02-2024" }] },
    }));
    await load(320, "many", "amoled");
    await button("Wealth").click();
    await check("amoled-assets", true);
    await button("Add asset").click();
    for (const type of ["Stocks & Equity", "Mutual Funds", "Gold & Silver", "FD & RD", "Crypto"]) {
      await button(type).click();
      await check(type, true);
      if (type === "Stocks & Equity") {
        await field("Stock name").fill("relian");
        await field("Stock name").press("Tab");
        await page.keyboard.press("Enter");
        assert((await field("Symbol").inputValue()).length > 0);
      }
      if (type === "Mutual Funds") {
        await dialog.getByRole("textbox", { name: /Fund name/ }).fill("Synthetic");
        await dialog.getByRole("button", { name: /Synthetic Direct Growth/ }).press("Enter");
        await dialog.getByText(/Fetched NAV/).waitFor();
        await field("Units held").fill("0.005");
        await field("Average NAV (₹)").fill("10");
        await button("Save & add").click();
        assert.equal(await dialog.getByRole("textbox", { name: /Fund name/ }).inputValue(), "");
        assert.equal(await field("Current NAV (₹)").inputValue(), "");
      }
      await button("Back").click();
    }
    await page.keyboard.press("Escape");
    const search = page.getByRole("searchbox", { name: "Search assets" });
    await search.fill("Synthetic");
    await table.getByText("₹0.1", { exact: true }).waitFor();
    await table.getByText("Fund NAV · 2024-02-29 · stale").waitFor();
    await button("Edit Synthetic Direct Growth").click();
    await dialog.getByText(/Scheme #800 · Fund NAV · 2024-02-29 · stale/).waitFor();
    await dialog.getByRole("textbox", { name: /Fund name/ }).fill("New");
    assert.equal(await field("Current NAV (₹)").inputValue(), "");
    await button("Cancel").click();
    await search.fill("");
    await page.evaluate(() => { document.body.style.zoom = 2; });
    await page.setViewportSize({ width: 780, height: 1200 });
    await check("zoom");
    await page.evaluate(() => { document.body.style.zoom = 1; });
    await page.setViewportSize({ width: 844, height: 390 });
    await button("Money").click();
    await tab("Insights");
    await check("landscape", true);
    await tab("Expenses");
    await button("Add expense").click();
    await field("Expense name").fill("Landscape");
    await field("Amount (INR)").fill("0.01");
    await button("Save expense").click();
    await button("Edit Landscape").waitFor();

    const allocation = async () => {
      await button("Plan").click();
      await tab("Allocation");
    };
    const stocks = page.getByLabel("Stocks & ETFs exact percentage");
    const slider = page.getByRole("slider", { name: "Stocks & ETFs target percentage" });
    for (const [width, mode] of [[390, "light"], [1440, "light"], [320, "amoled"], [360, "dark"]]) {
      await page.evaluate(() => sessionStorage.clear());
      await load(width, "many", mode);
      await allocation();
      await check("allocation-" + mode, true);
      const category = page.getByRole("button", { name: /^Cash & Savings/ });
      assert(await category.locator(".wt-mix-dot").isVisible());
      await page.locator(".wt-portfolio-ring").getByText("12", { exact: true }).waitFor();
      await category.press("Enter");
      await dialog.getByRole("button", { name: "Next" }).click();
      await dialog.getByText(/Example long name 11/).waitFor();
      await check("holdings", true);
      await page.keyboard.press("Escape");
      assert(await category.evaluate(node => node === document.activeElement));
      await button("Edit targets").press("Enter");
      await slider.press("ArrowRight");
      assert.equal(await stocks.inputValue(), "46");
      await stocks.fill("101");
      assert(await button("Save targets").isDisabled());
      await check("invalid-target", true);
      await stocks.fill("60");
      assert.equal(await page.getByRole("slider").evaluateAll(nodes =>
        nodes.reduce((n, node) => n + Number(node.value), 0)), 100);
      await check("editor-" + mode, true);
      await page.locator("#section-view").evaluate(node => { node.scrollTop = 0; });
      if (mode === "light") await shot("TargetEditor");
      await tab("Goals");
      await tab("Allocation");
      await page.getByText("Unsaved changes").waitFor();
      await page.evaluate(() => sessionStorage.setItem("fixture.fail", "unavailable"));
      await button("Save targets").click();
      await button("Retry save").click();
      await page.getByText("Targets saved").waitFor();
      await page.reload();
      await allocation();
      await button("Edit targets").click();
      assert.equal(await stocks.inputValue(), "60");
      await button("Reset to defaults").click();
      assert.equal(await stocks.inputValue(), "45");
      await button("Discard").click();
      assert.equal(await stocks.inputValue(), "60");
      await page.evaluate(() => sessionStorage.setItem("fixture.fail", "tracker-conflict"));
      await stocks.fill("35");
      await button("Save targets").click();
      await button("Use cloud targets").click();
      assert.equal(await stocks.inputValue(), "60");
    }
    await load(320, "empty", "light");
    await allocation();
    await page.getByText("No holdings to compare").waitFor();
    await check("empty-targets", true);
    await load(390, "mixed", "dark");
    await allocation();
    await page.getByText("₹200", { exact: true }).first().waitFor();
    await page.getByLabel("Portfolio currency").selectOption("USD");
    await page.getByText("USD 999", { exact: true }).first().waitFor();
    await page.evaluate(() => sessionStorage.setItem("fixture.targets", "{}"));
    await page.reload();
    await allocation();
    await page.getByRole("alert").filter({ hasText: /Saved targets are invalid/ }).waitFor();
    assert.equal(await button("Edit targets").count(), 0);
    assert.equal(await page.getByText("Current vs target").count(), 0);
  } finally {
    await page.evaluate(() => localStorage.removeItem("wealthtracker.theme.mode"));
    await page.close();
  }
}

module.exports = { checkFinance };
