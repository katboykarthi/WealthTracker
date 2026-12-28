// Run from a checkout with the release history available. No profiles or network.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { build } = require("esbuild");

const root = path.resolve(__dirname, "..");
const releases = [
  ["PR 4", "f2b0c4170ee5d0e38b198e38db3c7a7430025057", "book"],
  ["PR 5", "4781756db83ac7abaee259cadbd284c05d75eb6b", "trades"],
  ["Phase 4", "56d5a82ca1c33441bec3e9e7d52709dcb3d4519f", "plan"],
  ["Phase 5", "93ec2ba1e4a8bec67f4f8420335064c9f7c9946b", "targets"],
  ["Pre-settlement", "89ba91013765f5c3594b95506aecddc863a7078f", "targets"],
  ["Working tree", null, "targets"],
];

// Read every local dependency from the same revision. Only third-party
// libraries resolve from the installed dependencies in this checkout.
async function readers(revision, level) {
  const modules = ["accounts/book"];
  if (level !== "book") modules.push("accounts/tradeCash", "wealth/trades", "backup/archive", "backup/restore");
  if (["plan", "targets"].includes(level)) modules.push("money/plan");
  if (!revision) modules.push("allocation/contributions", "accounts/fx");
  const historical = {
    name: "historical-source",
    setup(builder) {
      builder.onLoad({ filter: /[\\/]src[\\/].*\.js$/ }, ({ path: file }) => {
        const name = path.relative(root, file).split(path.sep).join("/");
        if (!name.startsWith("src/")) return;
        return { contents: execFileSync("git", ["show", revision + ":" + name], { cwd: root }) };
      });
    },
  };
  const result = await build({
    stdin: { contents: modules.map(name => 'export * from "./src/features/' + name + '";').join("\n"), resolveDir: root },
    bundle: true, platform: "node", format: "esm", write: false, plugins: revision ? [historical] : [],
  });
  return import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].contents).toString("base64"));
}

function fixtures(api) {
  const date = "2024-01-01";
  const cash = { kind: "open", id: "cash", name: "Daily", type: "Cash", date, currency: "INR", group: "", value: 10000 };
  const usd = { ...cash, id: "us", name: "Broker", currency: "USD", value: 0 };
  const move = { kind: "transfer", id: "m", date, account: "cash", to: "us", value: 1000, received: 12, note: "" };
  const transfer = extra => ({ version: 1, events: [cash, usd, { ...move, ...extra }] });
  const bought = api.recordTrade(null, { kind: "buy", name: "Oak", id: "buy1", date, currency: "INR",
    quantity: "2", price: "10", fee: "0.50" });
  const split = api.recordAction(bought, { id: "s", kind: "split", date: "2024-02-01", currency: "INR",
    count: "2", per: "1", market: "5" });
  const stock = api.recordAction(split, { id: "b", kind: "bonus", date: "2024-03-01", currency: "INR",
    count: "1", per: "2", market: "4" });
  const { accountBook } = api.withTradeCash({ changes: new Map(), additions: [stock] },
    { version: 1, events: [cash, usd] }, { INR: "cash" });
  const settledStock = structuredClone(stock);
  settledStock.trades[0].broker = { account: "Demo", reference: "B1", batchId: "file",
    importedAt: "2024-03-01T12:00:00.000Z", settlementDate: "2024-01-03" };
  const settledBook = api.withTradeCash({ changes: new Map(), additions: [settledStock] },
    { version: 1, events: [cash, usd] }, { INR: "cash" }).accountBook;
  const reversed = api.bookPatch({ accountBook }, { kind: "undo", original: "buy1", date, id: "undo1" }).accountBook;
  const plan = api.changePlan(api.emptyPlan, { type: "create", id: "food", kind: "expense", name: "Food" });
  const { rows } = api.reviewContributions([{ assetId: null, name: "Fund", amount: "2.15" }], "INR", []);
  const save = (base, items) => api.changePlan(base, { type: "setContributions", currency: "INR", rows: items });
  const active = save(plan, rows);
  return JSON.parse(JSON.stringify({ basic: transfer({}), dated: transfer({ creditDate: "2024-02-01" }),
    quoted: transfer({ fx: api.quote(1000, "INR", "USD", "0.012", "Example", date, date) }),
    accountBook, reversed, stock, settledStock, settledBook, plan, active, cleared: save(active, []) }));
}

async function checkLinkedTransfers(current) {
  const previous = await readers("db506fce35963ed71ed2b65e5f8962b1862e0cd6", "targets");
  const date = "2024-02-29";
  const open = id => ({ kind: "open", id, name: id, type: "Savings", currency: "INR", group: "", date, value: 5000 });
  const leg = account => ({ id: account + "/1", name: "Move", amount: 10, date, month: "2024-02", currency: "INR",
    statement: { account, batchId: account, reference: "Move", occurrence: 1, importedAt: "2024-03-01T00:00:00.000Z" } });
  const debit = leg("Main");
  const credit = leg("Reserve");
  const accountBook = { version: 1, events: [open("Main"), open("Reserve"),
    current.paymentLink("expenses", debit, "Main", "out"), current.paymentLink("incomes", credit, "Reserve", "in")] };
  const before = { accountBook, incomes: [credit], expenses: [debit] };
  const marked = { incomes: [{ ...credit, cashTreatment: "transfer" }], expenses: [{ ...debit, cashTreatment: "transfer" }] };
  const text = await current.makeBackup("synthetic", { ...before, ...marked }).file.text();
  const old = previous.makeBackup("synthetic", before);
  assert.deepEqual([...previous.readBook(accountBook).accounts.values()].map(row => row.balance), [4000, 6000]);
  assert.throws(() => previous.reviewRestore(text, old));
  assert.deepEqual(current.reviewRestore(text, current.makeBackup("synthetic", before)).patch, marked);
  const legacy = await old.file.text();
  assert.deepEqual(current.reviewRestore(legacy, current.makeBackup("synthetic", { ...before, ...marked })).patch,
    { incomes: [credit], expenses: [debit] });
  console.log("Linked transfers preserve balances. Previous restore rejects exclusions. Current restore accepts both files.");
}

async function checkRecurringTemplates(current) {
  const previous = await readers("d36f1c3ea599e4060e521957020d510ac62c04bd", "targets");
  const event = { kind: "template", id: "fees", currency: "INR", date: "2024-01-31",
    name: "Service", group: "expenses", value: 1234 };
  const monthly = { accountBook: { version: 1, events: [event] } };
  const quarterly = { accountBook: { version: 1, events: [{ ...event, intervalMonths: 3 }] } };
  const legacy = previous.makeBackup("synthetic", { expenses: [], ...monthly });
  const updated = current.makeBackup("synthetic", { expenses: [], ...quarterly });
  const file = await updated.file.text();
  assert.deepEqual(current.bookPatch({}, event), monthly);
  assert.deepEqual(previous.readBook(monthly.accountBook).templates.get(event.id), event);
  assert.throws(() => previous.readBook(quarterly.accountBook), { code: "book-invalid" });
  assert.throws(() => previous.reviewRestore(file, legacy));
  assert.deepEqual(current.reviewRestore(file, legacy).patch, quarterly);
  assert.deepEqual(current.reviewRestore(await legacy.file.text(), updated).patch, monthly);
  console.log("Monthly templates unchanged. Previous reader rejects quarterly history. Both backups restore on current.");
}

async function checkWeeklyTemplates(current) {
  const previous = await readers("60bd4632242b882087b4e6a6591e4c2b89dd8c3a", "targets");
  const template = { kind: "template", id: "bus", currency: "INR", date: "2024-02-01", weekly: true,
    name: "Bus", group: "expenses", value: 1234 };
  const base = { accountBook: { version: 1, events: [] }, expenses: [] };
  const plan = current.bookPatch(base, template);
  const skipped = current.bookPatch(plan, { kind: "skipWeek", template: "bus", id: "skip", date: "2024-02-08" });
  const posted = current.bookPatch(skipped, { kind: "repeat", template: "bus", id: "pay", weekly: true, date: "2024-02-15" });
  const legacy = previous.makeBackup("synthetic", base);
  const updated = current.makeBackup("synthetic", posted);
  const file = await updated.file.text();
  assert.throws(() => previous.readBook(plan.accountBook), { code: "book-invalid" });
  assert.throws(() => previous.reviewRestore(file, legacy));
  assert.deepEqual(current.reviewRestore(file, legacy).patch, posted);
  assert.deepEqual(current.reviewRestore(await legacy.file.text(), updated).patch, base);
  console.log("Previous reader rejects weekly templates. Current restore preserves weekly postings and skips.");
}

async function run() {
  const current = await readers(null, "targets");
  const previous = await readers("b63a69b07fbe0f6ab2e9cb54218421f125dbb6ba", "targets");
  const loan = { id: 1, currency: "INR", name: "Variable", principal: 1000, value: 725.25,
    interest: 12, emi: 400, startDate: "2024-01-31" };
  const fixed = { liabilities: [loan] };
  const variable = { liabilities: [{ ...loan, rateChanges: [{ month: "2024-03", rate: 0 }] }] };
  const oldLoan = previous.makeBackup("synthetic", fixed);
  const newLoan = current.makeBackup("synthetic", variable);
  const loanFile = await newLoan.file.text();
  assert.throws(() => previous.reviewRestore(loanFile, oldLoan));
  assert.deepEqual(current.reviewRestore(loanFile, oldLoan).patch, variable);
  assert.deepEqual(current.reviewRestore(await oldLoan.file.text(), newLoan).patch, fixed);
  const monthly = await readers("a9ab02f0664ceb3369a8ea6832437e94fb471540", "targets");
  const dated = { liabilities: [{ ...variable.liabilities[0], firstEmiDate: "2024-02-15" }] };
  const opening = current.makeBackup("synthetic", dated);
  const datedFile = await opening.file.text();
  assert.deepEqual(monthly.reviewRestore(loanFile, oldLoan).patch, variable);
  assert.throws(() => monthly.reviewRestore(datedFile, newLoan));
  assert.deepEqual(current.reviewRestore(datedFile, newLoan).patch, dated);
  assert.deepEqual(current.reviewRestore(loanFile, opening).patch, variable);
  const firstOnly = await readers("1f380439a1d776efc916efc6ff3ee9b55df3ff59", "targets");
  const irregular = { liabilities: [{ ...dated.liabilities[0], subsequentEmiDates: ["2024-03-31"] }] };
  const irregularBackup = current.makeBackup("synthetic", irregular);
  const irregularFile = await irregularBackup.file.text();
  assert.deepEqual(firstOnly.reviewRestore(datedFile, newLoan).patch, dated);
  assert.throws(() => firstOnly.reviewRestore(irregularFile, opening));
  assert.deepEqual(current.reviewRestore(irregularFile, opening).patch, irregular);
  assert.deepEqual(current.reviewRestore(datedFile, irregularBackup).patch, dated);
  const monthOnly = await readers("0310a2cc51cdb90aa4a94a62f99fc7a45f36845b", "targets");
  const effective = { liabilities: [{ ...irregular.liabilities[0], rateChanges: [{ date: "2024-02-10", rate: 24 }] }] };
  const effectiveBackup = current.makeBackup("synthetic", effective);
  const effectiveFile = await effectiveBackup.file.text();
  assert.deepEqual(monthOnly.reviewRestore(irregularFile, opening).patch, irregular);
  assert.throws(() => monthOnly.reviewRestore(effectiveFile, irregularBackup));
  assert.deepEqual(current.reviewRestore(effectiveFile, irregularBackup).patch, effective);
  assert.deepEqual(current.reviewRestore(irregularFile, effectiveBackup).patch, irregular);
  await checkWeeklyTemplates(current);
  await checkRecurringTemplates(current);
  await checkLinkedTransfers(current);
  const data = fixtures(current);
  const beforeCash = await readers("388c693bd5fee21faee0d1a85a5ccb49a6cd02fa", "targets");
  const settled = current.recordAction(data.stock, { id: "fraction", kind: "split", count: "1", per: "4",
    date: "2024-04-01", currency: "INR", market: "20", cash: "10" });
  const linkedCash = current.withTradeCash({ changes: new Map([[data.stock, settled]]), additions: [] },
    data.accountBook, { INR: "cash" });
  const baseCash = { assets: [data.stock], accountBook: data.accountBook };
  const nextCash = { assets: [settled], accountBook: linkedCash.accountBook };
  const priorCash = beforeCash.makeBackup("synthetic", baseCash);
  const newCash = current.makeBackup("synthetic", nextCash);
  const cashFile = await newCash.file.text();
  assert.throws(() => beforeCash.reviewRestore(cashFile, priorCash));
  assert.deepEqual(current.reviewRestore(cashFile, priorCash).patch, nextCash);
  assert.deepEqual(current.reviewRestore(await priorCash.file.text(), newCash).patch, baseCash);
  assert.deepEqual(data.cleared, data.plan);
  const before = { assets: [], accountBook: data.basic, moneyPlan: data.plan };
  const after = { assets: [data.stock], accountBook: data.accountBook, moneyPlan: data.active };
  const backup = profile => current.makeBackup("synthetic", profile).file.text();
  const original = await backup(before);
  const saved = await backup(after);
  const clearedFile = await backup({ ...after, moneyPlan: data.cleared });
  const settlement = { assets: [data.settledStock], accountBook: data.settledBook };
  const settlementFile = await backup(settlement);
  for (const [label, revision, level] of releases) {
    const api = revision ? await readers(revision, level) : current;
    const { basic, dated, quoted, accountBook, reversed, stock, plan, active, cleared } = structuredClone(data);
    const balances = book => [...api.readBook(book).accounts.values()].map(row => row.balance);
    assert.deepEqual(balances(basic), [9000, 12]);
    if (level === "book") {
      for (const book of [dated, quoted, accountBook, reversed]) {
        assert.throws(() => api.readBook(book), { code: "book-invalid" });
      }
      console.log(label, "basic transfer passed, dated credit, FX, posted and reversed trades rejected as expected");
      continue;
    }
    for (const book of [dated, quoted]) assert.deepEqual(balances(book), [9000, 12]);
    assert.equal(api.readBook(dated).accounts.get("us").history[1].postingDate, "2024-02-01");
    assert.deepEqual(balances(accountBook), [7950, 0]);
    assert.deepEqual(balances(reversed), [10000, 0]);
    assert.equal(api.readBook(reversed).tradeLinks.size, 0);
    const state = api.readBook(accountBook);
    assert.equal(state.tradeLinks.size, 1);
    api.checkTradeLinks([stock], state);
    assert.equal(api.stockHistory(stock).shares.toFixed(), "6");
    console.log(label, "transfers, trade cash, reversal, split and bonus passed");
    const baseline = api.makeBackup("synthetic", before);
    assert.deepEqual(balances(data.settledBook), [7950, 0]);
    if (revision) {
      assert.throws(() => api.stockHistory(data.settledStock), /reconciliation/);
      assert.throws(() => api.reviewRestore(settlementFile, baseline));
      console.log(label, "settlement cash readable, stock replay and restore rejected as expected");
    } else {
      assert.equal(data.settledBook.events.at(-1).date, "2024-01-03");
      assert.deepEqual(api.reviewRestore(settlementFile, baseline).patch, settlement);
      console.log(label, "settlement cash and holding restored");
    }
    if (level === "trades") {
      // Reading a file successfully does not guarantee every field was restored.
      assert.deepEqual(api.reviewRestore(saved, baseline).patch, { assets: [stock], accountBook });
      console.log(label, "restore review omits the money plan");
      continue;
    }
    assert.deepEqual(api.reviewRestore(clearedFile, baseline).patch, { assets: [stock], accountBook });
    assert.deepEqual(api.readPlan(cleared), plan);
    if (level === "plan") {
      assert.throws(() => api.reviewRestore(saved, baseline), { code: "plan-invalid" });
      for (const value of [active, { ...plan, contributions: [] }]) {
        assert.throws(() => api.readPlan(value), { code: "plan-invalid" });
      }
      console.log(label, "cleared plan passed, populated and empty contribution lists rejected as expected");
    } else {
      const patch = api.reviewRestore(saved, baseline).patch;
      assert.deepEqual(patch, after);
      const restored = api.makeBackup("synthetic", { ...before, ...patch });
      assert.deepEqual(api.reviewRestore(original, restored).patch, before);
      assert.deepEqual(api.readPlan(active), active);
      assert.deepEqual(api.readPlan({ ...plan, contributions: [] }).contributions, []);
      console.log(label, "active, empty and cleared plans passed");
    }
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
