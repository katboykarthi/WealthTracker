const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { audit } = require("./appearance.cjs");

module.exports = async function checkBook(context, out, errors, checks) {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", e => errors.push(e.message));
  const button = name => page.getByRole("button", { name, exact: true });
  const field = name => page.getByLabel(name, { exact: true });
  const save = async () => {
    await button("Confirm and save").click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  };
  try {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 880 });
      await page.goto("https://fixture.test/?book");
      await button("Money").click();
      await page.getByRole("tab", { name: "Accounts", exact: true }).click();
      for (const name of ["Cash", "Daily"]) {
        await button("Add account").click();
        await field("Account name").fill(name);
        await field("Opening balance (INR)").fill("200");
        await save();
      }
      await button("Transfer").click();
      await field("Amount sent (INR)").fill("20.02");
      await save();
      await page.getByText("INR 179.98", { exact: true }).first().waitFor();
      await button("Reverse entry").click();
      await save();
      await button("Link record").click();
      await save();
      await button("Reconcile").click();
      await field("Statement closing balance (INR)").fill("50");
      await save();
      await button("Archive").click();
      await save();
      await button("Reopen").click();
      await save();
      await button("Set budget").click();
      await page.getByLabel(/Monthly spending limit/).fill("300");
      await save();
      await button("New monthly template").click();
      await field("Recurring item").fill("Ticket");
      await field("Amount (INR)").fill("5.05");
      await save();
      await button("Post this month").click();
      await save();
      await page.getByText("INR 109.95", { exact: true }).waitFor();
      assert(await button("Posted").isDisabled());
      await button("Review report export").click();
      assert(await button("Download monthly report").isDisabled());
      await page.getByRole("checkbox", { name: /private totals/ }).check();
      const [file] = await Promise.all([page.waitForEvent("download"), button("Download monthly report").click()]);
      const summary = JSON.parse(await fs.readFile(await file.path(), "utf8"));
      assert.deepEqual(summary, { format: "wealthtracker-month-v1", month: await field("Plan month").inputValue(), scale: 2,
        currency: "INR", expenseMinor: 19005, netMinor: -19005, incomeMinor: 0, budgetMinor: 30000 });
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture.profile")));
      assert.equal(saved.expenses.length, 3);
      assert.equal(saved.accountBook.events.length, 11);
      await audit(page, width + "-book", errors, checks);
      await page.getByRole("heading", { name: "Accounts" }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, width + "-Book.png") });
      await page.goto("https://fixture.test/?book-dates");
      await button("Money").click();
      await page.getByRole("tab", { name: "Accounts", exact: true }).click();
      const search = field("Find a date, entry or note");
      await search.fill("2024-03-31");
      await page.getByText(/2024-03-31 .*Transfer .*Daily/).waitFor();
      await page.getByRole("combobox", { name: /^Account/ }).selectOption("daily");
      await search.fill("2024-03-31");
      assert.equal(await button("Reverse entry").count(), 0);
      await search.fill("2024-04-01");
      await page.getByText(/2024-04-01 .*Transfer .*Cash/).waitFor();
      await button("Reverse entry").scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(out, width + "-Recovered.png") });
      await button("Reverse entry").click();
      assert.equal(await field("Date").getAttribute("min"), "2024-04-01");
      await field("Date").fill("2024-04-01");
      await save();
      await page.getByText(/2024-04-01 .*Transfer .*Reversed/).waitFor();
      await page.getByText(/Current balance/).getByText("INR 200.00", { exact: true }).waitFor();
    }
  } finally {
    await page.close();
  }
};
