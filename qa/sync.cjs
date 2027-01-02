const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs/promises");
const { audit } = require("./appearance.cjs");
const { rowAction, waitRowAction } = require("./row-action.cjs");

// Keep the production hook, repository, review and editor. Only the Firebase
// boundary is simulated. A second client changes the in-memory document.
const firebase = `
  export const auth = {}, app = {}, db = {}, googleProvider = {}, isFirebaseConfigured = true;
  export const getFirestore = () => db;
  let notify;
  export const signInWithPopup = async () => notify({ uid: "second" });
  export const signOut = async () => notify(null);
  export const getRedirectResult = async () => {};
  export function onAuthStateChanged(auth, listener) {
    notify = listener;
    const id = setTimeout(() => listener({ uid: "owner", displayName: "Sample user" }), 0);
    return () => clearTimeout(id);
  }
  export const doc = (_, collection, uid) => ({ path: collection + "/" + uid });
  export const serverTimestamp = () => new Date().toISOString();
  const date = new Date().toLocaleDateString("sv-SE");
  const charge = { id: 1, name: "Train pass", date, amount: 150, currency: "INR" };
  const profile = { phase: "app", expenses: [charge, { ...charge, id: 2, name: "Lunch", amount: 35 }] };
  if (location.search === "?book") profile.liabilities = [{
    id: 0, name: "Course loan", value: 100, principal: 225, currency: "INR", payments: [{
      id: "p1", date, kind: "payment", currency: "INR", scale: 2, before: 22500, after: 10000,
      principal: 12500, interest: 2000, fee: 500,
    }],
  }];
  if (location.search === "?book-format") {
    const opening = { kind: "open", type: "Cash", group: "", date, currency: "INR" };
    profile.accountBook = { version: 1, events: [
      { ...opening, id: "daily", name: "Daily", value: 3987500 },
      { ...opening, id: "reserve", name: "Reserve", value: 8500000 },
      { ...opening, id: "travel", name: "Travel", currency: "USD", value: 125000 },
    ] };
  }
  if (location.search === "?book-fx") {
    const opening = { kind: "open", type: "Foreign currency", group: "", date: "2024-01-01" };
    profile.accountBook = { version: 1, events: [
      { ...opening, id: "daily", name: "Daily", currency: "USD", value: 20000 },
      { ...opening, id: "travel", name: "Travel", currency: "KWD", value: 0 },
      { ...opening, id: "yen", name: "Yen", currency: "JPY", value: 500 },
    ] };
  }
  if (location.search === "?book-dates") {
    profile.assets = [
      { id: 0, typeId: "cash", name: "Wallet", currency: "INR", value: 100 },
      { id: "0", typeId: "cash", name: "Till", currency: "INR", value: 25.05 },
      { id: 2, typeId: "cash", name: "Abroad", currency: "USD", value: 5 },
    ];
    const opening = { kind: "open", type: "Cash", currency: "INR", group: "", date: "2024-01-01", value: 20000 };
    profile.accountBook = { version: 1, events: [
      { ...opening, id: "cash", name: "Cash" }, { ...opening, id: "daily", name: "Daily" },
      { kind: "transfer", id: "move", account: "cash", to: "daily", date: "2024-03-31", creditDate: "2024-04-01",
        value: 2002, received: 2002, note: "Recovered ledger transfer" },
    ] };
  }
  if (location.search.includes("navigation")) profile.assets = Array.from({ length: 12 }, (_, index) => ({
    id: index + 10, name: "Wallet " + (index + 1), typeId: "cash", value: 100 - index,
  }));
  if (location.search.includes("same-id")) profile.expenses[1].id = 1;
  if (location.search.includes("repeat-charge")) profile.expenses.push({ ...charge, id: 3, name: "Train PASS" });
  if (location.search.includes("statement-pair")) {
    const leg = (name, account) => ({ ...charge, id: account + "/1", name, month: date.slice(0, 7),
      statement: { account, reference: "MOVE", occurrence: 1, batchId: account, importedAt: new Date().toISOString() } });
    profile.expenses.push({ ...leg("Moved out", "Everyday"), date: "2024-02-29", month: "2024-02" });
    profile.incomes = [leg("Moved in", "Reserve")];
    profile.incomes[0].date = "2024-03-01";
    profile.incomes[0].month = "2024-03";
    profile.incomes.push({ ...leg("Other credit", "Travel"), date: "2024-02-29", month: "2024-02" });
    if (location.search.includes("posted-pair")) {
      const open = (id, name) => ({ kind: "open", id, name, type: "Savings", currency: "INR",
        date: "2024-01-01", group: "", value: 50000 });
      const post = (row, group, account) => ({ kind: "link", id: "link-" + account, account, group,
        date: row.date, currency: "INR", sourceId: row.id, key: JSON.stringify([group, row.id]),
        refund: false, value: group === "incomes" ? 15000 : -15000 });
      profile.accountBook = { version: 1, events: [open("a", "Main bank"), open("b", "Savings bank"),
        open("c", "Travel bank"), post(profile.expenses.at(-1), "expenses", "a"),
        post(profile.incomes[0], "incomes", "b"), post(profile.incomes[1], "incomes", "c")] };
    }
  }
  if (location.search.includes("duplicates")) {
    profile.assets = [{ id: 7, name: "First wallet", typeId: "cash", value: 15 },
      { id: 7, name: "Second wallet", typeId: "cash", value: 25 }];
    profile.liabilities = [{ id: 8, name: "First debt", value: 35 }, { id: 8, name: "Second debt", value: 45 }];
    profile.goals = [{ id: 9, name: "First goal", target: 200, trackBy: "asset", linkedAssetId: 7, manualCurrent: 5 },
      { id: 9, name: "Second goal", target: 100, trackBy: "manual", current: 10 }];
  }
  if (location.search.includes("linked")) profile.assets = [{ id: 4, name: "Rainy day", typeId: "cash", value: 100 }];
  if (location.search.includes("selection")) profile.assets[0].name = "Example savings " + "Long".repeat(14);
  export async function runTransaction(db, work) {
    const event = sessionStorage.getItem("fixture.device");
    sessionStorage.removeItem("fixture.device");
    if (event === "pause") await new Promise(resolve => window.addEventListener("fixture.resume", resolve, { once: true }));
    if (event === "compete") {
      profile.expenses[0] = { ...charge, amount: 180, notes: "Monthly pass" };
      profile.expenses.push({ ...charge, id: 3, name: "Cloud addition", amount: 10 });
    }
    if (event === "again") profile.expenses[0] = { ...charge, amount: 195 };
    if (event === "link") profile.goals = [{ id: 5, trackBy: "asset", linkedAssetId: 4,
      manualCurrent: 50, name: "Travel fund", target: 500 }];
    if (event === "offline") throw Object.assign(Error("offline"), { code: "unavailable" });
    let patch;
    const value = await work({
      get: async ref => ({ exists: () => true, data: () => ref.path.endsWith("/second")
        ? { phase: "app" } : structuredClone(profile) }),
      update: (_, next) => { patch = next; },
    });
    if (patch) {
      Object.assign(profile, structuredClone(patch));
      sessionStorage.setItem("fixture.written", JSON.stringify(profile.expenses));
      sessionStorage.setItem("fixture.profile", JSON.stringify(profile));
      if (event === "lost-response") throw Object.assign(Error("lost response"), { code: "unavailable" });
    }
    return value;
  }
`;

async function checkSync(context, out, errors, checks) {
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on("pageerror", error => { errors.push(error.message); console.error(error.message); });
  const button = name => page.getByRole("button", { name, exact: true });
  const review = page.getByRole("dialog", { name: "Review changes" });
  const table = page.locator(".wt-record-table:visible, .wt-compact-list:visible");
  const event = value => page.evaluate(value => sessionStorage.setItem("fixture.device", value), value);
  const saved = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture.written")));
  const load = async scenario => {
    await page.goto("https://fixture.test/?scenario=" + scenario);
    await page.evaluate(() => sessionStorage.removeItem("fixture.written"));
    await button("Money").click();
    await page.getByRole("tab", { name: "Expenses", exact: true }).click();
    await rowAction(page, "Train pass", "Edit");
    await page.getByLabel("Amount (INR)", { exact: true }).fill("175.50");
  };
  await page.addInitScript(() => localStorage.setItem("wealthtracker.theme.mode", new URLSearchParams(location.search).get("mode")));
  try {
    for (const [width, theme] of [[390, "light"], [320, "amoled"], [1440, "dark"]]) {
      await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
      await page.goto("https://fixture.test/?mode=" + theme);
      await page.evaluate(() => sessionStorage.removeItem("fixture.written"));
      await button("Tools").click();
      await event("offline");
      await button("Prepare backup").click();
      await page.getByText(/No file was created/).waitFor();
      await button("Prepare backup").press("Enter");
      const backup = page.getByRole("dialog", { name: "Profile backup" });
      await backup.waitFor();
      assert(await button("Download JSON").isDisabled());
      await backup.getByRole("checkbox", { name: /unencrypted/ }).press("Space");
      const [download] = await Promise.all([page.waitForEvent("download"), button("Download JSON").click()]);
      assert.equal(download.suggestedFilename(), "wealthtracker-backup.json");
      const archive = JSON.parse(await fs.readFile(await download.path(), "utf8"));
      assert.equal(archive.data.expenses.length, 2);
      const compare = object => backup.getByLabel("Backup file", { exact: true }).setInputFiles({
        name: "example.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(object)),
      });
      await compare({ ...archive, owner: "other" });
      await backup.getByRole("alert").waitFor();
      await compare(archive);
      await backup.getByText("All profile fields match.").waitFor();
      archive.data.expenses[0].amount++;
      await compare(archive);
      await backup.getByText("expenses · 2 in file · 2 in cloud · changed").waitFor();
      await audit(page, width + "-backup", errors, checks);
      await page.screenshot({ path: path.join(out, width + "-Backup.png") });
      const restore = button("Restore reviewed records");
      assert(await restore.isDisabled());
      if (width === 1440) {
        await backup.getByLabel("Verify recovery copy").setInputFiles(await download.path());
        await backup.getByLabel(/Type RESTORE/).fill("RESTORE");
        await restore.click();
        await button("Reload tracker").waitFor();
        assert.equal((await saved())[0].amount, 151);
      } else {
        await page.keyboard.press("Escape");
        assert(await button("Prepare backup").evaluate(node => node === document.activeElement));
        assert.equal(await saved(), null);
      }
      await load("competing&mode=" + theme);
      await event("compete");
      await button("Save changes").click();
      await button("Review changes").waitFor();
      const amt = value => (width < 768 ? "−" : "") + value;
      await table.getByText(amt("₹175.50"), { exact: true }).waitFor();
      assert.equal(await saved(), null);
      await page.getByText("Expense updated successfully").waitFor({ state: "hidden" });
      await page.screenshot({ path: path.join(out, width + "-SyncAlert.png") });
      await audit(page, width + "-sync-alert", errors, checks);
      await button("Review changes").press("Enter");
      await review.getByText("₹180.00", { exact: true }).waitFor();
      await page.keyboard.press("Escape");
      assert(await button("Review changes").evaluate(node => node === document.activeElement));
      await button("Review changes").click();
      assert(await button("Apply changes").isDisabled());
      const ticket = review.getByRole("article").filter({ hasText: "Train pass" });
      await ticket.getByText("Compare all fields").click();
      await ticket.getByText("Last synced").waitFor();
      await ticket.getByText("Compare all fields").click();
      await review.getByRole("radio", { name: "This device" }).press("Space");
      await review.getByText("1 of 1 chosen").waitFor();
      assert(await review.evaluate(node => [...node.querySelectorAll(".wt-sync-review, .wt-sync-version, footer")]
        .every(part => part.scrollWidth <= part.clientWidth + 1)));
      await page.screenshot({ path: path.join(out, width + "-SyncReview.png") });
      await audit(page, width + "-sync-review", errors, checks);
      await event("again");
      await button("Apply changes").click();
      await review.getByText(/Records changed again/).waitFor();
      await review.getByText("₹195.00", { exact: true }).waitFor();
      assert(await button("Apply changes").isDisabled());
      await review.getByRole("radio", { name: "Cloud", exact: true }).check();
      await event("offline");
      await button("Apply changes").click();
      await review.getByText(/Your choices are still here/).waitFor();
      assert(await review.getByRole("radio", { name: "Cloud", exact: true }).isChecked());
      await audit(page, width + "-sync-retry", errors, checks);
      await button("Apply changes").click();
      await table.getByText(amt("₹195.00"), { exact: true }).waitFor();
      await table.getByText("Cloud addition").waitFor();
      assert.equal(await saved(), null);
      assert.equal(await button("Review changes").count(), 0);

      await load("same-id&mode=" + theme);
      await button("Save changes").click();
      await table.getByText(amt("₹175.50"), { exact: true }).waitFor();
      await table.getByText(amt("₹35.00"), { exact: true }).waitFor();
      if (width < 768) await button("Select").click();
      await page.getByRole("checkbox", { name: "Select Lunch" }).check();
      await button("Delete (1)").click();
      await button("Delete permanently").click();
      await table.getByText("Lunch", { exact: true }).waitFor({ state: "hidden" });
      assert.deepEqual((await saved()).map(row => [row.id, row.name, row.amount]), [[1, "Train pass", 175.5]]);

      const postedPair = width !== 1440;
      await page.goto("https://fixture.test/?scenario=statement-pair&mode=" + theme + (postedPair ? "&posted-pair" : ""));
      await page.evaluate(() => sessionStorage.removeItem("fixture.written"));
      await button("Money").click();
      await page.getByRole("tab", { name: "Insights", exact: true }).click();
      await button("Explore activity").click();
      await button("Inspect Moved out").click();
      const pair = page.getByRole("region", { name: "Possible statement transfer" });
      const alternative = pair.getByRole("combobox", { name: "Matching statement entry" });
      assert.equal(await alternative.inputValue(), "-1");
      assert(await button("Mark both as transfers").isDisabled());
      await alternative.selectOption("0");
      await pair.getByText("To Travel", { exact: true }).waitFor();
      await pair.getByRole("checkbox").check();
      await alternative.selectOption("1");
      await pair.getByText("To Reserve").waitFor();
      if (postedPair) await pair.getByText(/Already posted from Main bank to Savings bank/).waitFor();
      await pair.getByText("These entries affect two reporting months.").waitFor();
      assert(await button("Mark both as transfers").isDisabled());
      await pair.getByRole("checkbox").check();
      await page.screenshot({ path: path.join(out, width + "-StatementChoices.png") });
      await page.keyboard.press("Escape");
      assert.equal(await saved(), null);
      await button("Inspect Moved out").click();
      await alternative.selectOption("1");
      assert(await button("Mark both as transfers").isDisabled());
      await pair.getByRole("checkbox").check();
      await page.screenshot({ path: path.join(out, width + "-StatementPair.png") });
      await button("Mark both as transfers").click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      const paired = await page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture.profile")));
      assert.equal(paired.incomes[0].cashTreatment, "transfer");
      assert.equal(paired.incomes[1].cashTreatment, undefined);
      assert.equal(paired.expenses.at(-1).cashTreatment, "transfer");
      assert.equal(paired.expenses[0].cashTreatment, undefined);
      if (postedPair) assert.equal(paired.accountBook.events.length, 6);
      assert.equal(await page.getByText("Excluded cash entry", { exact: true }).count(), 2);

      await page.goto("https://fixture.test/?scenario=repeat-charge&mode=" + theme);
      await page.evaluate(() => sessionStorage.removeItem("fixture.written"));
      await button("Money").click();
      await page.getByRole("tab", { name: "Expenses", exact: true }).click();
      await button("Filter and sort expenses").click();
      await button("Possible duplicates").press("Enter");
      if (width < 768) {
        await page.locator(".wt-compact-list:visible .wt-compact-row-btn").filter({ hasText: "Lunch" }).waitFor({ state: "hidden" });
        assert.equal(await table.getByText(/Duplicate\?/).count(), 2);
      } else {
        await page.getByRole("button", { name: "Actions for Lunch", exact: true }).waitFor({ state: "hidden" });
        assert.equal(await table.getByText("Possible duplicate. Same date, name and amount.").count(), 2);
      }
      await page.screenshot({ path: path.join(out, width + "-DuplicateExpenses.png") });
      await button("Clear filters").click();
      await waitRowAction(page, "Lunch");
      assert.equal(await saved(), null);

      await page.goto("https://fixture.test/?scenario=duplicates&mode=" + theme);
      const profile = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture.profile")));
      const remove = async name => {
        const selectBtn = page.getByRole("button", { name: "Select", exact: true });
        if (await selectBtn.isVisible()) await selectBtn.click();
        await table.getByRole("checkbox", { name: "Select " + name }).check();
        await button("Delete (1)").click();
        await button("Delete permanently").click();
        const gone = width < 768
          ? page.locator(".wt-compact-list:visible .wt-compact-name").filter({ hasText: new RegExp("^" + name + "$") })
          : page.getByRole("button", { name: "Actions for " + name, exact: true });
        await gone.waitFor({ state: "hidden" });
      };
      await button("Plan").click();
      await table.getByText(/Using fallback balance/).waitFor();
      await rowAction(page, "First goal", "Edit");
      const linked = page.getByRole("combobox", { name: "Linked asset" });
      await linked.waitFor();
      assert.equal(await linked.locator("option").count(), 1);
      await page.getByLabel("Goal name", { exact: true }).fill("Trip");
      await button("Save changes").click();
      await waitRowAction(page, "Trip");
      await remove("Second goal");
      assert.deepEqual((await profile()).goals.map(row => [row.id, row.name]), [[9, "Trip"]]);
      await button("Wealth").click();
      await rowAction(page, "First wallet", "Edit");
      await page.getByLabel("Value", { exact: true }).fill("18.50");
      await button("Save changes").click();
      await table.getByText("₹18.5", { exact: true }).first().waitFor();
      await remove("Second wallet");
      const after = await profile();
      assert.deepEqual(after.assets.map(row => [row.id, row.value]), [[7, 18.5]]);
      assert.equal(after.goals[0].linkedAssetDeleted, true);
      await page.getByRole("tab", { name: "Liabilities", exact: true }).click();
      await rowAction(page, "First debt", "Edit");
      await page.getByLabel("Loan name", { exact: true }).fill("Study loan");
      await button("Save changes").click();
      await waitRowAction(page, "Study loan");
      await remove("Second debt");
      assert.deepEqual((await profile()).liabilities.map(row => [row.id, row.name]), [[8, "Study loan"]]);
      await button("Plan").click();
      await table.getByText(/Using fallback balance/).waitFor();
      await audit(page, width + "-duplicate-ids", errors, checks);

      await page.goto("https://fixture.test/?scenario=linked&mode=" + theme);
      await button("Wealth").click();
      const linkedSelectBtn = page.getByRole("button", { name: "Select", exact: true });
      const rainyCheck = table.getByRole("checkbox", { name: "Select Rainy day" });
      await linkedSelectBtn.or(rainyCheck).first().waitFor();
      if (await linkedSelectBtn.isVisible()) await linkedSelectBtn.click();
      await rainyCheck.check();
      await button("Delete (1)").click();
      await event("link");
      await button("Delete permanently").click();
      await button("Review changes").click();
      await review.getByRole("radio", { name: "This device" }).check();
      const consent = review.getByRole("checkbox", { name: /Use the saved fallback balance/ });
      assert(await button("Apply changes").isDisabled());
      await consent.check();
      await audit(page, width + "-sync-goal", errors, checks);
      await review.getByRole("radio", { name: "Cloud", exact: true }).check();
      assert.equal(await consent.count(), 0);
      await review.getByRole("radio", { name: "This device" }).check();
      assert(!(await consent.isChecked()));
      await consent.check();
      await button("Apply changes").click();
      await button("Overview").click();
      await page.getByText("Using fallback balance").waitFor();
    }
  } finally {
    await page.evaluate(() => localStorage.removeItem("wealthtracker.theme.mode"));
    await page.close();
  }
}

module.exports = { checkSync, firebase };
