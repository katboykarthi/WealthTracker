const assert = require("node:assert/strict");
const path = require("node:path");
const XLSX = require("xlsx");
const { audit } = require("./appearance.cjs");
const { rowAction, waitRowAction } = require("./row-action.cjs");
const archive = require("./archive.cjs");

async function checkAngelUnlock(page, width, out, errors, checks) {
  const button = name => page.getByRole("button", { name, exact: true });
  const review = page.getByRole("dialog", { name: "Review holdings" });
  const prompt = page.getByRole("dialog", { name: "Unlock file" });
  const password = prompt.getByLabel("File password");
  async function open(text, retry = false) {
    await page.locator('input[type="file"]').setInputFiles({
      name: "angel.csv", mimeType: "text/csv", buffer: await archive(["portfolio.csv"], undefined, text),
    });
    if (retry) {
      await password.fill("wrong");
      await password.press("Enter");
      await prompt.getByRole("alert").filter({ hasText: /Try again/ }).waitFor();
      assert.equal(await password.inputValue(), "");
    }
    await password.fill("synthetic test");
    await button("Unlock").click();
  }
  await open("Scrip Name,Present Value (Rs.),Qty,Avg Price,LTP\nWillow,120,12,9,10", true);
  await review.getByText("Willow", { exact: true }).waitFor();
  assert(await button("Import 1").isEnabled());
  await button("Cancel").click();
  await open("Trading Symbol,Qty,Value At Close,Avg Price,LTP\nWILLOW,12,120,9,10");
  const mapping = page.getByRole("dialog", { name: "Map report" });
  await mapping.getByText(/The file opened/).waitFor();
  assert.equal(await mapping.getByLabel("Report type").inputValue(), "holdings_snapshot");
  await page.screenshot({ path: path.join(out, width + "-AngelMapping.png") });
  await mapping.getByRole("combobox", { name: /Current value/ }).selectOption({ index: 3 });
  await button("Review rows").click();
  await review.getByText("WILLOW", { exact: true }).waitFor();
  await button("Cancel").click();
  await open("Scrip Name,Current Value\n");
  const failure = page.getByRole("dialog", { name: "Cannot import file" });
  await failure.getByRole("alert").filter({ hasText: /No entries/ }).waitFor();
  await audit(page, "Angel One import failure", errors, checks);
  await button("Got it").click();
  await page.getByText("No imports yet").waitFor();
}

async function checkLockedFile(page, width, out, errors, checks) {
  const picker = page.locator('input[type="file"]');
  const button = name => page.getByRole("button", { name, exact: true });
  const prompt = page.getByRole("dialog", { name: "Unlock file" });
  const input = prompt.getByLabel("File password");
  const review = page.getByRole("dialog", { name: "Review statement" });
  const zip = { name: "test.zip", mimeType: "application/zip", buffer: await archive() };
  await picker.setInputFiles(zip);
  await prompt.waitFor();
  assert.equal(await input.getAttribute("type"), "password");
  await audit(page, "file password", errors, checks);
  await page.screenshot({ path: path.join(out, width + "-FilePassword.png") });
  await button("Cancel").click();
  await page.getByText("Import cancelled. No records saved.").waitFor();
  for (const [file, expected] of [
    [{ ...zip, name: "test.csv" }, "Bus fare"],
    [{ ...zip, buffer: await archive(["demo.csv"], { password: "synthetic test", zipCrypto: true }) }, "Bus fare"],
    [path.join(__dirname, "synthetic-locked.pdf"), "PDF page 2"],
  ]) {
    await picker.setInputFiles(file);
    await input.fill("wrong");
    await input.press("Enter");
    await prompt.getByRole("alert").filter({ hasText: /Try again/ }).waitFor();
    assert.equal(await input.inputValue(), "");
    await input.fill("synthetic test");
    await button("Unlock").click();
    await review.getByText(expected).waitFor();
    await button("Cancel").click();
    await page.getByText("No imports yet").waitFor();
  }
  assert(await page.evaluate(() => [sessionStorage, localStorage].every(store =>
    !JSON.stringify(store).includes("synthetic test"))));
  for (const [file, message] of [
    [{ ...zip, buffer: await archive(["a.csv", "b.csv"]) }, /exactly one CSV/],
    [{ ...zip, buffer: Buffer.from("not a zip") }, /Cannot open this ZIP/],
    [{ ...zip, name: "empty.csv", buffer: Buffer.alloc(0) }, /file is empty/],
    [{ ...zip, name: "invalid.csv", buffer: Buffer.from('Date,"unclosed') }, /Cannot read this as CSV/],
    [{ ...zip, name: "headers.csv", buffer: Buffer.from("A,B,C\n1,2,3") }, /Map bank statement/],
  ]) {
    await picker.setInputFiles(file);
    const alert = page.getByRole("alert").filter({ hasText: message });
    await alert.waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "alert");
  }
}

async function checkImportedCash(page, width, out, errors, checks) {
  const button = name => page.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name, exact: true }).click();
  const period = page.getByRole("combobox", { name: "Reporting period" });
  const currency = page.getByRole("combobox", { name: "Cash flow currency" });
  const totals = async () => {
    const hero = page.locator(".wt-money-hero");
    const label = (await hero.locator(".wt-money-hero-label").innerText()).trim();
    const primary = (await hero.locator(".wt-money-hero-value").innerText()).trim();
    const more = hero.locator("details.wt-money-hero-details");
    if ((await more.getAttribute("open")) === null) await more.locator("summary").click();
    const other = (await more.locator("dd.money").first().innerText()).trim();
    const net = (await more.locator("dd.money").nth(1).innerText()).trim();
    return /income/i.test(label) ? [primary, other, net] : [other, primary, net];
  };
  const rowCount = name => {
    const menu = button("Actions for " + name);
    const compact = page.locator(".wt-compact-list:visible .wt-compact-row-btn").filter({ hasText: name });
    return menu.or(compact).count();
  };
  await page.goto("https://fixture.test/?records=empty");
  await button("Tools").click();
  await page.getByRole("tab", { name: "Income & Expenses", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "two-months.csv", mimeType: "text/csv",
    buffer: Buffer.from("Date,Narration,Amount\n2023-12-31,Winter credit,120.25\n2024-01-01,Bus fare,-15.75\n2024-01-02,January pay,32.10"),
  });
  await button("Import 3").click();
  await page.getByText("Saved 3 records.").waitFor();
  await button("View expenses").waitFor();
  await button("View income").press("Enter");
  await waitRowAction(page, "Winter credit");
  await button("Overview").click();
  await button("View full insights").waitFor();
  const dashboard = page.locator(".wt-dashboard .wt-financial-row");
  for (const [label, amount] of [["Income", "₹152.35"], ["Expenses", "₹15.75"], ["Net cash flow", "+₹136.6"]]) {
    await dashboard.filter({ hasText: label }).getByText(amount, { exact: true }).waitFor();
  }
  await button("Money").click();
  assert.equal(await period.inputValue(), "all");
  const expected = ["₹152.35", "₹15.75", "+₹136.60"];
  assert.deepEqual(await totals(), expected);
  await waitRowAction(page, "Winter credit");
  await waitRowAction(page, "January pay");
  await period.selectOption("2024-01");
  assert.deepEqual(await totals(), ["₹32.10", "₹15.75", "+₹16.35"]);
  assert.equal(await rowCount("Winter credit"), 0);
  await button("Show all time").click();
  assert.deepEqual(await totals(), expected);
  await tab("Expenses");
  assert.equal(await period.inputValue(), "all");
  await waitRowAction(page, "Bus fare");
  assert.deepEqual(await totals(), expected);
  await audit(page, "CSV expenses", errors, checks);
  await page.screenshot({ path: path.join(out, width + "-ImportedExpenses.png") });
  await period.selectOption("2023-12");
  await page.getByText("No expense entries").waitFor();
  assert.deepEqual(await totals(), ["₹120.25", "₹0.00", "+₹120.25"]);
  await button("Show all time").click();
  await waitRowAction(page, "Bus fare");
  await currency.selectOption("USD");
  assert.equal(await rowCount("Bus fare"), 0);
  await button("Tools").click();
  await page.getByRole("tab", { name: "Income & Expenses", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "expense.csv", mimeType: "text/csv",
    buffer: Buffer.from("Date,Narration,Amount\n2024-01-03,Parking,-2.10"),
  });
  await button("Import 1").click();
  await button("View expenses").waitFor();
  assert.equal(await button("View income").count(), 0);
  await button("View expenses").click();
  await waitRowAction(page, "Parking");
  assert.equal(await currency.inputValue(), "INR");
  assert.deepEqual(await totals(), ["₹152.35", "₹17.85", "+₹134.50"]);
}

async function checkStatement(page, width, out, errors, checks) {
  await checkAngelUnlock(page, width, out, errors, checks);
  await page.getByRole("tab", { name: "Income & Expenses", exact: true }).click();
  await checkLockedFile(page, width, out, errors, checks);
  const file = {
    name: "example.csv", mimeType: "text/csv",
    buffer: Buffer.from("Date,Narration,Amount,Ref No\n01/03/26,Cafe,-2.55,A\n02/03/26,Cafe,-3.99,B\n02/03/26,Refund,1.50,C\n31/02/26,Invalid,88.00,D")
  };
  const upload = () => page.locator('input[type="file"]').setInputFiles(file);
  const dialog = page.getByRole("dialog", { name: "Review statement" });
  const button = name => page.getByRole("button", { name, exact: true });
  const picker = page.locator('input[type="file"]');
  await picker.setInputFiles({ name: "invalid.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a statement") });
  await page.getByRole("alert").filter({ hasText: /Cannot read this PDF/ }).waitFor();
  await picker.setInputFiles(path.join(__dirname, "synthetic-bank.pdf"));
  await dialog.getByText("PDF page 2").waitFor();
  assert(await button("Import 0").isDisabled());
  await dialog.getByRole("checkbox").first().check();
  await dialog.getByRole("textbox", { name: /Account nickname/ }).fill("Second account");
  assert(await button("Import 0").isDisabled());
  await button("Cancel").click();
  await page.getByText("No imports yet").waitFor();
  const source = page.getByRole("combobox", { name: "Source" });
  const mapDialog = page.getByRole("dialog", { name: "Map report" });
  async function mapFile(csv) {
    await source.selectOption("mapped");
    await page.locator('input[type="file"]').setInputFiles({ ...file, buffer: Buffer.from(csv) });
    await mapDialog.waitFor();
  }
  await mapFile("Sample\nTxn date,Custom text,Dr,Cr\n01/03/26,Cafe,2.55,\n02/03/26,Refund,,1.50");
  assert(await button("Request suggestions").isDisabled());
  await button("Review rows").click();
  await mapDialog.getByRole("alert").filter({ hasText: /Map Description/ }).waitFor();
  await mapDialog.getByRole("combobox", { name: /Description/ }).selectOption({ index: 2 });
  await audit(page, "map columns", errors, checks);
  await page.screenshot({ path: path.join(out, width + "-Mapping.png") });
  await button("Keep local only").click();
  await button("Review rows").click();
  await dialog.waitFor();
  assert(await button("Import 2").isEnabled());
  await button("Cancel").click();
  await mapFile("Txn Date & Time,Narration,Amount,Running Balance\n,Opening Balance,,10 Cr.\n01/03/26 09:01:12,Cafe,2.55 (Dr),7.45 Cr.\n02/03/26 11:15 PM,Refund,1.50 Cr.,8.95 Cr.\n,Closing Balance,,8.95 Cr.");
  await button("Review rows").click();
  await dialog.getByText(/Running balances agree/).waitFor();
  await dialog.getByText("Check statement balances").click();
  assert.equal(await dialog.getByLabel("Opening balance (INR)").inputValue(), "10.00");
  assert.equal(await dialog.getByLabel("Closing balance (INR)").inputValue(), "8.95");
  await dialog.getByText(/Selected entries match/).waitFor();
  await dialog.getByRole("checkbox").first().uncheck();
  await dialog.getByText(/Calculated closing balance/).first().waitFor();
  await dialog.getByText(/Running balances agree/).waitFor();
  await button("Cancel").click();
  await source.selectOption("bank");
  await picker.setInputFiles({ ...file, buffer: Buffer.from("Date,Narration,Amount,Balance\n01/03/26,Cafe,-2.55,7.45\n02/03/26,Refund,1.50,8.96") });
  const discrepancy = dialog.getByRole("alert").filter({ hasText: /Running balance mismatch/ });
  await discrepancy.waitFor();
  assert.match(await discrepancy.innerText(), /Row 3 expected ₹8.95/);
  assert(await button("Import 0").isDisabled());
  await discrepancy.scrollIntoViewIfNeeded();
  await audit(page, "running balances", errors, checks);
  await page.screenshot({ path: path.join(out, width + "-RunningBalance.png") });
  await button("Cancel").click();
  await picker.setInputFiles({ ...file, buffer: Buffer.from("Txn Date & Time,Description,Amount,Dr/Cr Indicator\n24/12/26 17:30,Fee,10,\n24/12/26 18:30,Payment,20,DR") });
  await dialog.getByText(/Check amount and direction/).waitFor();
  assert.equal(await dialog.locator("input:disabled").count(), 1);
  assert(await button("Import 1").isEnabled());
  await button("Cancel").click();
  await page.getByRole("tab", { name: "Assets", exact: true }).click();
  await page.evaluate(() => {
    Object.defineProperty(window, "LanguageModel", { configurable: true, value: {
      availability: async () => "available",
      create: async () => ({
        prompt: async prompt => { window.mappingPrompt = prompt; return '{"symbol":3}'; },
        destroy() {},
      }),
    } });
  });
  const mappedTrade = [
    "Trade No,Trade Date,Instrument,B/S,Executed Quantity,Executed Price,Total Charges,Exchange,Settlement Date,Order Time,Order Execution Time",
    "T2,01/03/26,DEMO,S,1,15,0,NSE,03/03/26,09:00,01/03/26 11:12:13",
    "T1,01/03/26,DEMO,B,2,11,1,NSE,02/03/26,10:00,01/03/26 10:12:13",
  ].join("\n");
  await mapFile(mappedTrade);
  assert.equal(await page.evaluate(() => window.mappingPrompt), undefined);
  await mapDialog.getByRole("checkbox", { name: /redacted sample/ }).check();
  await button("Request suggestions").click();
  await mapDialog.getByText(/On-device AI suggestion/).waitFor();
  assert(!(await page.evaluate(() => window.mappingPrompt)).includes("DEMO"));
  assert(await button("Request suggestions").isDisabled());
  await button("Reject suggestion for Trading symbol").click();
  await mapDialog.getByRole("combobox", { name: /Trading symbol/ }).selectOption({ index: 3 });
  await button("Review rows").click();
  const executionReview = page.getByRole("dialog", { name: "Review stock trades" });
  await executionReview.getByText("Quote listing NSE:DEMO").waitFor();
  await executionReview.getByText(/0 → 1 share/).waitFor();
  await executionReview.getByText(/10:12:13/).waitFor();
  await executionReview.getByRole("checkbox", { name: /10:12:13.*Settlement 2026-03-02/ }).waitFor();
  assert.equal(await executionReview.getByText(/trades settle later/).count(), 0);
  await page.screenshot({ path: path.join(out, width + "-TimedTrades.png") });
  await audit(page, "timed trades", errors, checks);
  await button("Import 2").click();
  await page.getByText("Saved 2 records.").waitFor();
  const overlap = mappedTrade.replace("Instrument", "Trading Symbol");
  await mapFile(overlap + "\nT3,01/03/26,DEMO,B,1,12,0,NSE,03/03/26,09:00,01/03/26 10:30:00");
  await button("Review rows").click();
  await page.getByText(/Already imported/).first().waitFor();
  await executionReview.getByText(/before a saved trade/).waitFor();
  assert(await executionReview.getByRole("checkbox", { name: /DEMO · T3/ }).isDisabled());
  assert(await button("Import 0").isDisabled());
  await button("Cancel").click();
  await mapFile(overlap.split("\n")[0] + "\nT4,01/03/26,DEMO,B,1,12,0,NSE,03/03/26,09:00,01/03/26 13:30:00");
  await button("Review rows").click();
  await executionReview.getByText(/after all saved activity/).waitFor();
  const unverified = executionReview.getByRole("checkbox", { name: /DEMO · T4/ });
  assert(await unverified.isEnabled() && !(await unverified.isChecked()));
  await button("Cancel").click();
  await mapFile("Company Name,Symbol,Qty,Current Value\nDemo Ltd,DEMO,2,22");
  await button("Review rows").click();
  await page.getByText(/already has broker trades/).waitFor();
  assert(await button("Import 0").isDisabled());
  await button("Cancel").click();
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for / }).click();
  await page.getByRole("menuitem", { name: "Review undo", exact: true }).click();
  await button("Undo stock import").click();
  await page.getByText("No imports yet").waitFor();
  await mapFile(mappedTrade.replace("Instrument", "Trading Symbol").replace("01/03/26 11:12", "02/03/26 11:12"));
  await button("Review rows").click();
  await executionReview.getByText(/execution timestamp must match the trade date/).waitFor();
  assert.equal(await executionReview.getByRole("checkbox", { name: /DEMO · T2/ }).isDisabled(), true);
  await button("Cancel").click();
  await mapFile("Trade No,Trade Date,Trading Symbol,B/S,Trade Qty,Trade Rate,Brokerage,STT,GST\nT2,01/03/26,DEMO,B,2,11,1.01,0.20,0.04");
  await button("Review rows").click();
  await mapDialog.getByRole("alert").filter({ hasText: /Confirm the itemized fees/ }).waitFor();
  await mapDialog.getByRole("checkbox", { name: /Add these per-trade fees/ }).check();
  await button("Review rows").click();
  await page.getByText(/Fees INR 1.25/).waitFor();
  await button("Cancel").click();
  await mapFile("Voucher Date Time,Particulars,Debit,Credit,Balance\n01/03/26 12:00 AM,Brokerage,1 Dr.,,9\n02/03/26 18:02,Deposit,,21 Cr.,30");
  await button("Review rows").click();
  const ledger = page.getByRole("dialog", { name: "Review broker ledger" });
  await ledger.getByText(/Credits INR 21.00/).waitFor();
  await ledger.getByText(/Running balances agree/).waitFor();
  await audit(page, "broker ledger", errors, checks);
  await button("Done").click();
  await page.getByText("No imports yet").waitFor();
  await source.selectOption("broker");
  await page.getByRole("tab", { name: "Income & Expenses", exact: true }).click();
  await upload();
  await dialog.waitFor();
  assert.equal(await dialog.locator("input:checked").count(), 3);
  assert.equal(await dialog.locator("input:disabled").count(), 1);
  await dialog.getByText("₹6.54", { exact: true }).waitFor();
  assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: path.join(out, width + "-Statement.png") });
  await audit(page, "statement", errors, checks);
  const balances = dialog.getByText("Check statement balances");
  await balances.press("Enter");
  const opening = dialog.getByLabel("Opening balance (INR)");
  const closing = dialog.getByLabel("Closing balance (INR)");
  await opening.fill("-10.01");
  await closing.fill("-15.051");
  await dialog.getByText(/Enter amounts with up to two decimal/).waitFor();
  await closing.fill("-15.05");
  await dialog.getByText(/Selected entries match the closing balance/).waitFor();
  await dialog.getByText(/1 row is excluded/).waitFor();
  await dialog.getByRole("checkbox").first().press("Space");
  await dialog.getByText(/Statement is ₹2.55 lower/).waitFor();
  await closing.focus();
  await closing.scrollIntoViewIfNeeded();
  assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: path.join(out, width + "-Reconciliation.png") });
  await audit(page, "statement-balance", errors, checks);
  await dialog.getByRole("textbox", { name: /Account nickname/ }).fill("Another account");
  assert.equal(await opening.inputValue(), "");
  assert.equal(await closing.inputValue(), "");
  assert.equal(await dialog.locator("input:checked").count(), 3);
  await button("Cancel").click();

  await page.evaluate(() => sessionStorage.setItem("fixture.full", "yes"));
  await page.locator('input[type="file"]').setInputFiles({
    name: "capacity.csv", mimeType: "text/csv",
    buffer: Buffer.from("Date,Narration,Amount,Ref No\n" + Array.from({ length: 75 }, (_, i) =>
      "01/03/26,Sample transaction " + i + ",-1.00,T" + i).join("\n")),
  });
  await button("Import 75").click();
  await dialog.getByRole("alert").filter({ hasText: /Estimated profile size/ }).waitFor();
  assert(await button("Import 75").isDisabled());
  assert.equal(await dialog.locator("input:checked").count(), 25);
  await page.screenshot({ path: path.join(out, width + "-Capacity.png") });
  await audit(page, "capacity", errors, checks);
  await button("Clear selection").click();
  await dialog.getByRole("button", { name: "Next" }).click();
  await button("Select new on page").click();
  await button("Import 25").click();
  await page.getByText("Saved 25 records.").waitFor();
  await page.evaluate(() => sessionStorage.removeItem("fixture.full"));
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for / }).click();
  await page.getByRole("menuitem", { name: "Undo", exact: true }).click();
  await button("Undo import").click();
  await page.getByText("No imports yet").waitFor();

  await upload();
  await page.evaluate(() => sessionStorage.setItem("fixture.import", "offline"));
  await button("Import 3").click();
  await dialog.getByRole("alert").filter({ hasText: /retry this selection/ }).waitFor();
  assert.equal(await dialog.locator("input:checked").count(), 3);
  await button("Import 3").click();
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for / }).waitFor();
  await upload();
  await dialog.getByText(/3 possible duplicates/).waitFor();
  assert(await button("Import 0").isDisabled());
  await dialog.getByRole("textbox", { name: /Account nickname/ }).fill("Second account");
  assert(await button("Import 3").isEnabled());
  await button("Cancel").click();
  await picker.setInputFiles({ ...file, buffer: Buffer.from(
    "Date,Narration,Amount,Ref No\n01/03/26,Cafe,-2.55,\n02/03/26,Cafe,-3.99,NEW\n02/03/26,Refund,1.50,") });
  await dialog.getByText(/2 possible duplicates/).waitFor();
  assert.equal(await dialog.getByText(/One bank reference is missing/).count(), 2);
  assert(await dialog.getByRole("checkbox", { name: /Ref NEW/ }).isChecked());
  assert.equal(await dialog.locator("input:checked").count(), 1);
  await page.screenshot({ path: path.join(out, width + "-MissingReference.png") });
  await audit(page, "missing reference", errors, checks);
  await button("Cancel").click();
  await button("Money").click();
  await page.getByRole("tab", { name: "Insights", exact: true }).click();
  await button("Overview").click();
  await button("Tools").click();
  await audit(page, "history", errors, checks);
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for / }).click();
  await page.getByRole("menuitem", { name: "Undo", exact: true }).click();
  await button("Undo import").click();
  await page.getByRole("tab", { name: "Income & Expenses", exact: true }).click();
  await upload();
  await button("Import 3").waitFor();
  const choices = dialog.getByRole("checkbox");
  await choices.nth(1).uncheck();
  await page.evaluate(() => sessionStorage.setItem("fixture.import", "conflict"));
  await button("Import 2").click();
  await dialog.getByRole("alert").filter({ hasText: /Cloud records changed/ }).waitFor();
  await dialog.getByText(/1 possible duplicate/).waitFor();
  assert.equal(await choices.nth(0).isChecked(), false);
  assert.equal(await choices.nth(1).isChecked(), false);
  assert.equal(await choices.nth(2).isChecked(), true);
  assert(await button("Import 1").isEnabled());
  await button("Cancel").click();
  await page.locator("tbody tr").first().getByRole("button", { name: /^Actions for / }).click();
  await page.getByRole("menuitem", { name: "Undo", exact: true }).click();
  await button("Undo import").click();

  await page.getByRole("tab", { name: "Assets", exact: true }).click();
  const holdings = page.getByRole("dialog", { name: "Review holdings" });
  async function broker(value) {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([
      ["Name", "Current Value (Rs.)", "Qty", "Avg Price", "ISIN", "Client Code", "LTP", "Price Date"],
      ["Sample equity", value, 8, 80, "INE123456789", "Unneeded client code", value / 8, "2024-02-29"],
      ["Check quantity", 30, -2, 40, "", ""], ["Grand Total", 850, "", "", "", ""],
    ]));
    const buffer = XLSX.write(book, { type: "buffer", bookType: "xlsx" });
    await page.locator('input[type="file"]').setInputFiles({
      name: "example.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer,
    });
    await holdings.waitFor();
    assert.equal(await holdings.locator("input:disabled").count(), 1);
    assert(!(await holdings.innerText()).includes("Unneeded client code"));
  }
  await broker(800);
  await button("Cancel").press("Enter");
  await page.getByText("No imports yet").waitFor();
  await broker(800);
  await button("Import 1").click();
  await broker(888.25);
  await holdings.getByText(/Update by ISIN/).waitFor();
  assert(await button("Import 0").isDisabled());
  await holdings.getByRole("checkbox").first().press("Space");
  await page.screenshot({ path: path.join(out, width + "-Holdings.png") });
  await audit(page, "broker", errors, checks);
  await page.evaluate(() => sessionStorage.setItem("fixture.import", "conflict"));
  await button("Import 1").click();
  await holdings.getByRole("alert").filter({ hasText: /Cloud records changed/ }).waitFor();
  await holdings.getByText(/previously ₹812.75/).waitFor();
  assert(await button("Import 0").isDisabled());
  await holdings.getByRole("checkbox").first().check();
  await button("Import 1").click();
  await page.getByRole("radio", { name: "Append" }).check();
  await broker(888.25);
  await holdings.getByText(/Append · possible duplicate/).waitFor();
  assert(await button("Import 0").isDisabled());
  await button("Cancel").click();
  await page.getByRole("combobox", { name: "Source" }).selectOption("standard");
  await page.locator('input[type="file"]').setInputFiles({
    name: "assets.csv", mimeType: "text/csv", buffer: Buffer.from("Name,Value,Type\nMint,4.75,cash"),
  });
  await button("Import 1").click();
  await button("Wealth").click();
  await page.getByRole("tab", { name: "Assets", exact: true }).click();
  const assets = page.locator(".wt-record-table:visible, .wt-compact-list:visible");
  await assets.getByText("₹888.25", { exact: true }).waitFor();
  const compactAssets = await page.locator(".wt-compact-list:visible").count() > 0;
  const assetRow = name => compactAssets
    ? page.locator(".wt-compact-list:visible .wt-compact-name").filter({ hasText: name })
    : assets.getByRole("rowheader", { name });
  await assetRow(/^Mint/).waitFor();
  assert.equal(await assetRow(/^Sample equity/).count(), 1);
  if (compactAssets) {
    await assetRow(/^Sample equity/).click();
    const detail = page.getByRole("dialog", { name: "Sample equity" });
    await detail.getByText("Original report").click();
    await detail.getByText("Unit price INR 111.03125", { exact: true }).waitFor();
    await detail.getByText("As of 2024-02-29").waitFor();
    await detail.getByText("Current unit price INR 111.03125", { exact: true }).waitFor();
    await page.screenshot({ path: path.join(out, width + "-Report.png") });
    await audit(page, "original report", errors, checks);
    await detail.press("Escape");
  } else {
    await assets.getByText("Original report").click();
    await assets.getByText("Unit price INR 111.03125", { exact: true }).waitFor();
    await assets.getByText("As of 2024-02-29").waitFor();
    await assets.getByText("Current unit price INR 111.03125", { exact: true }).waitFor();
    await page.screenshot({ path: path.join(out, width + "-Report.png") });
    await audit(page, "original report", errors, checks);
  }
  await button("Tools").click();
  const undo = page.getByRole("dialog", { name: "Undo holdings import" });
  const reviewUndo = async account => {
    await page.getByRole("row").filter({ hasText: account }).getByRole("button", { name: /^Actions for / }).click();
    await page.getByRole("menuitem", { name: "Review undo", exact: true }).click();
  };
  await reviewUndo("Angel One");
  await undo.getByText(/Restore Sample equity · ₹812.75/).waitFor();
  assert(await undo.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: path.join(out, width + "-HoldingUndo.png") });
  await audit(page, "holding undo", errors, checks);
  await button("Cancel").click();
  await reviewUndo("Angel One");
  await button("Undo 1").click();
  await page.getByRole("row").filter({ hasText: "Angel One" }).getByRole("button", { name: /^Actions for / }).waitFor({ state: "hidden" });
  await reviewUndo("Portfolio");
  await page.evaluate(() => sessionStorage.setItem("fixture.import", "conflict"));
  await button("Undo 1").click();
  await undo.getByRole("alert").filter({ hasText: /refreshed holdings and goals/ }).waitFor();
  assert(await button("Undo 0").isDisabled());
  await undo.getByText(/Emergency fund will use its fallback balance of ₹1/).waitFor();
  await page.screenshot({ path: path.join(out, width + "-HoldingFallback.png") });
  await audit(page, "holding fallback", errors, checks);
  await undo.getByRole("checkbox").press("Space");
  await page.evaluate(() => sessionStorage.setItem("fixture.import", "offline"));
  await button("Undo 1").click();
  await undo.getByRole("alert").filter({ hasText: /retry this selection/ }).waitFor();
  await button("Undo 1").click();
  await page.getByText("Undid 1 holding change.").waitFor();
  await button("Wealth").click();
  await page.getByRole("tab", { name: "Assets", exact: true }).click();
  await assets.getByText("₹812.75", { exact: true }).waitFor();
  assert.equal(await assetRow(/^Mint/).count(), 0);

  await button("Buy stock").click();
  const buy = page.getByRole("dialog", { name: "Buy a new stock" });
  await buy.getByLabel("Stock name").fill("Oak");
  await buy.getByRole("combobox", { name: "Trade currency" }).selectOption("USD");
  await buy.getByLabel("Trade date").fill("2024-01-02");
  await buy.getByLabel("Shares").fill("2.5");
  await buy.getByLabel("Price per share (USD)").fill("10");
  await buy.getByLabel("Fees (USD)").fill("0.50");
  await button("Review trade").click();
  await button("Record trade").click();
  await button("Tools").click();
  await page.getByRole("combobox", { name: "Source" }).selectOption("trades");
  const [template] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download CSV template" }).click(),
  ]);
  assert.equal(template.suggestedFilename(), "wealthtracker-stock-trades.csv");
  assert.equal((await require("node:fs/promises").readFile(await template.path(), "utf8")).trim(),
    "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees");
  const tradeFile = () => page.locator('input[type="file"]').setInputFiles({
    name: "sample.csv", mimeType: "text/csv", buffer: Buffer.from([
      "Trade ID,Date,Stock,Currency,Side,Shares,Price,Fees,Client code",
      "B1,2024-01-02,Oak,USD,Buy,2.5,10,0.50,Private code",
      "S1,2024-01-03,Oak,USD,Sell,1,15,0.25,Private code",
      "N1,2024-01-10,Pine,INR,Buy,3,100,1,Private code",
      "N2,2024-02-31,Pine,INR,Buy,1,20,1,Private code",
    ].join("\n")),
  });
  const trades = page.getByRole("dialog", { name: "Review stock trades" });
  await tradeFile();
  await trades.getByText(/Match manual trade/).waitFor();
  assert.equal(await trades.locator("input:checked").count(), 1);
  assert(!(await trades.innerText()).includes("Private code"));
  await trades.getByRole("checkbox").first().press("Space");
  await trades.getByRole("checkbox").nth(1).check();
  await trades.getByText("USD 4.55", { exact: true }).waitFor();
  await trades.getByText("USD 15.30", { exact: true }).waitFor();
  await trades.getByText("INR 301.00", { exact: true }).waitFor();
  await trades.getByText("Check resulting holdings (2)").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(out, width + "-Trades.png") });
  await audit(page, "stock trades", errors, checks);
  assert(await trades.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.evaluate(() => sessionStorage.setItem("fixture.import", "offline"));
  await button("Import 3").click();
  await trades.getByRole("alert").filter({ hasText: /retry this selection/ }).waitFor();
  await button("Import 3").click();
  await page.getByText("Saved 3 records.").waitFor();
  await page.getByRole("table", { name: "Import history" }).getByText("Stock trades").waitFor();
  await tradeFile();
  await trades.getByText(/Already imported/).first().waitFor();
  assert.equal(await trades.getByText(/Already imported/).count(), 3);
  assert(await button("Import 0").isDisabled());
  await button("Cancel").click();
  await button("Wealth").click();
  await page.getByRole("tab", { name: "Assets", exact: true }).click();
  await page.getByRole("combobox", { name: "Portfolio currency" }).selectOption("USD");
  await rowAction(page, "Oak", "Trades");
  await page.getByText("Broker · Trade ID B1", { exact: true }).waitFor();
  await page.getByText("Broker · Trade ID S1", { exact: true }).waitFor();
  await button("Close").click();
  await checkImportedCash(page, width, out, errors, checks);
}

module.exports = { checkStatement };
