const assert = require("node:assert/strict");
const path = require("node:path");
const { audit } = require("./appearance.cjs");

async function checkAccounts(context, widths, out, errors, scans) {
  const firefox = context.browser().browserType().name() === "firefox";
  const interactionsOnly = firefox && process.argv.includes("--interactions-only");
  if (interactionsOnly) console.log("Firefox account interactions only. No axe scans in this run.");
  for (const width of widths) {
    const page = await context.newPage();
    const theme = width === 320 || width === 1024 ? "amoled" : width === 390 || width === 768 || width === 1920 ? "light" : "dark";
    await page.addInitScript(mode => localStorage.setItem("wealthtracker.theme.mode", mode), theme);
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(8000);
    if (firefox) page.setDefaultNavigationTimeout(30000);
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    await page.goto("https://fixture.test/#account-review");
    const select = page.getByRole("combobox", { name: "Account for groceries" });
    const refund = page.getByRole("combobox", { name: "Account for refund" });
    const update = page.getByRole("button", { name: "Try updated refund" });
    const history = page.getByRole("region", { name: "Account history" });
    const everyday = history.getByRole("radio", { name: "Everyday" });
    const status = page.getByRole("status");
    const reset = page.getByRole("button", { name: "Reset", exact: true });
    const initial = async () => {
      assert.equal(await select.inputValue(), "");
      assert.equal(await history.count(), 0);
      assert.equal(await refund.count(), 0);
      assert.equal(await status.innerText(), "1 record needs an account");
      await page.getByText("5 of 6 assigned").waitFor();
      await page.getByText("Calculated balance is ₹1,850 above the statement").waitFor();
    };
    const check = async label => {
      const clipped = await page.locator("main").evaluate(el => [el, ...el.querySelectorAll("*")].filter(
        n => n.clientWidth && n.scrollWidth > n.clientWidth + 1
      ).map(n => n.className || n.tagName));
      assert.deepEqual(clipped, [], "Account review " + width + " " + label + " overflow " + clipped.join(", "));
      if (width >= 1024) {
        const bottoms = await page.locator(".wt-account-fields select, .wt-account-fields button")
          .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().bottom));
        assert(Math.max(...bottoms) - Math.min(...bottoms) < 2, "Aligned assignment controls at " + width);
      }
      if (!interactionsOnly) await audit(page, width + "-" + label, errors, scans);
    };
    const shot = label => page.screenshot({ fullPage: true, path: path.join(out, width + "-accounts-" + label + ".png") });
    await select.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await initial();
    assert.equal(await page.getByRole("listitem").count(), 6);
    await check("open");
    if ([320, 390, 1440].includes(width)) await shot("open");
    await select.focus();
    await page.keyboard.press("ArrowDown");
    await page.getByText("Both statements match").waitFor();
    assert.equal(await page.getByText("Balances agree").count(), 2);
    await page.getByText("6 of 6 assigned").waitFor();
    await everyday.waitFor();
    const choiceTops = await history.locator(".wt-choice").evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().top));
    assert.equal(choiceTops[0], choiceTops[1], "Account switches on one row");
    assert.equal(await history.getByRole("listitem").count(), 9);
    const finalBalance = history.locator(".wt-history-summary strong");
    assert.equal(await finalBalance.innerText(), "₹54,650");
    await history.getByText("Refund correction").waitFor();
    await history.getByText("Transfer reversal").waitFor();
    assert.equal(await history.getByText("To Rainy day", { exact: false }).count(), 1);
    await check("matched");
    if ([320, 390, 768, 1440].includes(width)) await shot("matched");
    await everyday.focus();
    await page.keyboard.press("ArrowRight");
    await history.getByRole("list", { name: "Rainy day history" }).waitFor();
    assert.equal(await history.getByRole("listitem").count(), 4);
    assert.equal(await finalBalance.innerText(), "₹85,000");
    assert.equal(await history.getByText("Refund correction").count(), 0);
    await select.selectOption("reserve");
    await page.getByText("2 statements differ").waitFor();
    assert.equal(await history.count(), 0);
    await page.getByText("Calculated balance is ₹1,850 below the statement").waitFor();
    await page.getByText("Calculated balance is ₹1,850 above the statement").waitFor();
    await check("mismatch");
    await select.focus();
    await page.keyboard.press("Tab");
    assert(await reset.evaluate(el => el === document.activeElement));
    await page.keyboard.press("Enter");
    await initial();
    await update.click();
    await page.getByText("2 records need accounts").waitFor();
    await page.getByText("4 of 6 assigned").waitFor();
    await page.getByText("Review change").waitFor();
    assert.equal(await refund.inputValue(), "");
    await check("two-pending");
    if ([390, 1024].includes(width)) await shot("two-pending");
    await select.selectOption("everyday");
    await page.getByText("1 record needs an account").waitFor();
    await page.getByText("Calculated balance is ₹300 below the statement").waitFor();
    await refund.selectOption("reserve");
    await page.getByText("2 statements differ").waitFor();
    await page.getByText("Calculated balance is ₹300 above the statement").waitFor();
    await refund.selectOption("everyday");
    await history.getByText("−₹300", { exact: true }).waitFor();
    assert.equal(await finalBalance.innerText(), "₹54,650");
    await check("updated-match");
    await page.getByRole("button", { name: "Use original statement" }).click();
    await history.getByText("−₹250", { exact: true }).waitFor();
    await update.click();
    await page.getByText("Review change").waitFor();
    assert.equal(await select.inputValue(), "everyday");
    assert.equal(await refund.inputValue(), "");
    assert.equal(await history.count(), 0);
    await reset.click();
    await initial();
    if (width === 390) {
      await page.locator("html").evaluate(el => { el.dir = "rtl"; el.style.fontSize = "150%"; });
      assert.equal(await page.locator("strong bdi").first().evaluate(el => getComputedStyle(el).direction), "ltr");
      await check("rtl-enlarged");
      await shot("rtl");
      await update.click();
      await select.selectOption("everyday");
      await refund.selectOption("everyday");
      await everyday.waitFor();
      assert.equal(await history.getByText("1 Jan – 3 Feb 2026").evaluate(el => getComputedStyle(el).direction), "ltr");
      assert(await history.locator("time").evaluateAll(items => items.every(el => getComputedStyle(el).direction === "ltr")));
      await check("rtl-history");
      await shot("rtl-history");
    }
    await select.selectOption("everyday");
    await page.reload();
    await initial();
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    await page.close();
  }
  console.log("Account review interactions passed at", widths.length, "widths.");
}

module.exports = { checkAccounts };
