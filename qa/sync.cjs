const assert = require("node:assert/strict");
const path = require("node:path");
const { audit } = require("./appearance.cjs");

// Keep the production hook, repository, review and editor. Only the Firebase
// boundary is simulated. A second client changes the in-memory document.
const firebase = `
  export const auth = {}, db = {}, googleProvider = {}, isFirebaseConfigured = true;
  export const signInWithPopup = async () => {}, signOut = async () => {}, getRedirectResult = async () => {};
  export function onAuthStateChanged(auth, listener) {
    const id = setTimeout(() => listener({ uid: "owner", displayName: "Sample user" }), 0);
    return () => clearTimeout(id);
  }
  export const doc = (_, collection, uid) => ({ path: collection + "/" + uid });
  export const serverTimestamp = () => new Date();
  const date = new Date().toLocaleDateString("sv-SE");
  const charge = { id: 1, name: "Train pass", date, amount: 150, currency: "INR" };
  const profile = { phase: "app", expenses: [charge, { ...charge, id: 2, name: "Lunch", amount: 35 }] };
  if (location.search.includes("same-id")) profile.expenses[1].id = 1;
  if (location.search.includes("linked")) profile.assets = [{ id: 4, name: "Rainy day", typeId: "cash", value: 100 }];
  export async function runTransaction(db, work) {
    const event = sessionStorage.getItem("fixture.device");
    sessionStorage.removeItem("fixture.device");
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
      get: async () => ({ exists: () => true, data: () => structuredClone(profile) }),
      update: (_, next) => { patch = next; },
    });
    if (patch) {
      Object.assign(profile, structuredClone(patch));
      sessionStorage.setItem("fixture.written", JSON.stringify(profile.expenses));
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
  const table = page.locator(".wt-record-table");
  const event = value => page.evaluate(value => sessionStorage.setItem("fixture.device", value), value);
  const saved = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("fixture.written")));
  const load = async scenario => {
    await page.goto("https://fixture.test/?scenario=" + scenario);
    await page.evaluate(() => sessionStorage.removeItem("fixture.written"));
    await button("Money").click();
    await page.getByRole("tab", { name: "Expenses", exact: true }).click();
    await button("Edit Train pass").click();
    await page.getByLabel("Amount (INR)", { exact: true }).fill("175.50");
  };
  await page.addInitScript(() => localStorage.setItem("wealthtracker.theme.mode", new URLSearchParams(location.search).get("mode")));
  try {
    for (const [width, theme] of [[390, "light"], [320, "amoled"], [1440, "dark"]]) {
      await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
      await load("competing&mode=" + theme);
      await event("compete");
      await button("Save changes").click();
      await button("Review changes").waitFor();
      await table.getByText("₹175.5", { exact: true }).waitFor();
      assert.equal(await saved(), null);
      await page.getByText("Expense updated successfully").waitFor({ state: "hidden" });
      await page.screenshot({ path: path.join(out, width + "-SyncAlert.png") });
      await audit(page, width + "-sync-alert", errors, checks);
      await button("Review changes").press("Enter");
      await review.getByText("₹180", { exact: true }).waitFor();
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
      await review.getByText("₹195", { exact: true }).waitFor();
      assert(await button("Apply changes").isDisabled());
      await review.getByRole("radio", { name: "Cloud", exact: true }).check();
      await event("offline");
      await button("Apply changes").click();
      await review.getByText(/Your choices are still here/).waitFor();
      assert(await review.getByRole("radio", { name: "Cloud", exact: true }).isChecked());
      await audit(page, width + "-sync-retry", errors, checks);
      await button("Apply changes").click();
      await table.getByText("₹195", { exact: true }).waitFor();
      await table.getByText("Cloud addition").waitFor();
      assert.equal(await saved(), null);
      assert.equal(await button("Review changes").count(), 0);

      await load("same-id&mode=" + theme);
      await button("Save changes").click();
      await table.getByText("₹175.5", { exact: true }).waitFor();
      await table.getByText("₹35", { exact: true }).waitFor();
      await page.getByRole("checkbox", { name: "Select Lunch" }).check();
      await button("Delete (1)").click();
      await button("Delete permanently").click();
      await table.getByText("Lunch", { exact: true }).waitFor({ state: "hidden" });
      assert.deepEqual((await saved()).map(row => [row.id, row.name, row.amount]), [[1, "Train pass", 175.5]]);

      await page.goto("https://fixture.test/?scenario=linked&mode=" + theme);
      await button("Wealth").click();
      await table.getByRole("checkbox", { name: "Select Rainy day" }).check();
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
