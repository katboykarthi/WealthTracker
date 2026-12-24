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
    const status = page.getByRole("status");
    const reset = page.getByRole("button", { name: "Reset", exact: true });
    const initial = async () => {
      assert.equal(await select.inputValue(), "");
      assert.equal(await status.innerText(), "1 record needs an account");
      await page.getByText("5 of 6 assigned").waitFor();
      await page.getByText("Calculated balance is ₹1,850 above the statement").waitFor();
    };
    const check = async label => {
      const clipped = await page.locator("main").evaluate(el => [el, ...el.querySelectorAll("*")].filter(
        n => n.clientWidth && n.scrollWidth > n.clientWidth + 1
      ).map(n => n.className || n.tagName));
      assert.deepEqual(clipped, [], "Account review " + width + " " + label + " overflow " + clipped.join(", "));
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
    await check("matched");
    if (width === 768) await shot("matched");
    await select.selectOption("reserve");
    await page.getByText("2 statements differ").waitFor();
    await page.getByText("Calculated balance is ₹1,850 below the statement").waitFor();
    await page.getByText("Calculated balance is ₹1,850 above the statement").waitFor();
    await check("mismatch");
    await select.focus();
    await page.keyboard.press("Tab");
    assert(await reset.evaluate(el => el === document.activeElement));
    await page.keyboard.press("Enter");
    await initial();
    if (width === 390) {
      await page.locator("html").evaluate(el => { el.dir = "rtl"; el.style.fontSize = "150%"; });
      assert.equal(await page.locator("strong bdi").first().evaluate(el => getComputedStyle(el).direction), "ltr");
      await check("rtl-enlarged");
      await shot("rtl");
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
