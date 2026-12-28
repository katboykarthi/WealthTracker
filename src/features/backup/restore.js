import { regions } from "../wealth/geography";
import { loanMatches } from "../wealth/loanExpenseReview";
import { validPastSnapshot } from "../wealth/historyPreview";
import { equal } from "../../services/database/equal";
import { checkImportCapacity } from "../../services/database/capacity";
import { readBackup } from "./archive";
import { availableCash, display, emptyBook, matchesSource, minor, readBook, scales } from "../accounts/book";
import { calendarDay } from "../accounts/identity";
import { validLoanRates } from "../wealth/loanRates";
import { linkedAsset } from "../goals/progress";
import { validEvent } from "../goals/contributions";
import { validTargets } from "../allocation/targets";
import { decimal } from "../wealth/amounts";
import { validatePaymentHistory } from "../wealth/payments";
import { stockHistory } from "../wealth/trades";
import { validateMonthlyPlan } from "../wealth/monthlyPlans";
import { validListing } from "../wealth/stockQuotes";
import { brokerKey } from "../imports/brokerIdentity";
import { checkTradeLinks } from "../accounts/tradeCash";

import { readPlan, checkAssignments } from "../money/plan";

const groups = ["assets", "liabilities", "incomes", "expenses", "goals", "snapshots"];
const textFields = new Set(["name", "notes", "type", "typeId", "label", "icon", "templateId", "incomeType",
  "bankName", "valuationMode", "holdingType", "symbol", "ticker", "isin", "exchange", "schemeCode", "folio",
  "category", "subCategory", "account", "priceSource", "trackBy", "cashTreatment", "source"]);
const amounts = new Set(["principal", "emi", "value", "amount", "current", "manualCurrent", "startingAmount",
  "target", "maturityAmount", "invested"]);
const numbers = new Set(["interest", "rate", "shares", "units", "cmp", "avgNav", "avgPrice", "pricePerGram", "weightGrams"]);
const idValid = id => Number.isSafeInteger(id) || (typeof id === "string" && id.trim() && id.length <= 512);
const stamp = value => typeof value === "string" && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;

function check(ok) {
  if (!ok) throw Error("Unsupported restore field, date, amount or identity");
}

function validateRow(group, row, nested = false) {
  check(row && idValid(row.id) && !Array.isArray(row));
  if (group === "snapshots" && Object.hasOwn(row, "historical")) {
    check(validPastSnapshot(row));
    return row.currency;
  }
  const unit = row.currency === undefined ? "INR" : row.currency;
  check(typeof unit === "string" && Object.hasOwn(scales, unit));
  for (const [key, value] of Object.entries(row)) {
    if (key === "id" || key === "currency") continue;
    if (group === "assets" && key === "exposureRegion") check(regions.includes(value));
    else if (group === "assets" && key === "metalType") check(row.typeId === "gold" && typeof value === "string");
    else if (group === "assets" && key === "purityPercent") check(row.typeId === "gold" && typeof value === "string" &&
      (value === "" || (/^\d{1,3}(?:\.\d{1,4})?$/.test(value) && Number(value) > 0 && Number(value) <= 100)));
    else if (group === "assets" && ["paidThrough", "valuationDate"].includes(key)) {
      check(["epf", "real_estate", "gold"].includes(row.typeId) && (value === "" || calendarDay(value)));
    }
    else if (group === "assets" && key === "quoteListing") check(row.typeId === "stocks" && validListing(value, unit));
    else if (key === "categoryId") check(["incomes", "expenses"].includes(group) && typeof value === "string");
    else if (textFields.has(key)) check(typeof value === "string");
    else if (amounts.has(key)) {
      if (value === null && ["invested", "principal", "maturityAmount"].includes(key)) continue;
      check((typeof value === "number" || typeof value === "string") &&
        (minor(value, unit) >= 0 || (group === "snapshots" && key === "value")));
    } else if (numbers.has(key)) check(value === null || decimal(value));
    else if (["pnl", "pnlPct"].includes(key)) check(value === null || Number.isFinite(value));
    else if (["excluded", "estimatedCount", "reviewCount", "tenureMonths"].includes(key)) check(Number.isSafeInteger(value) && value >= 0);
    else if (["endDateEstimated", "linkedAssetDeleted"].includes(key)) check(typeof value === "boolean");
    else if (["timestamp", "createdAt", "priceUpdatedAt"].includes(key)) check(stamp(value));
    else if (key === "month") check(typeof value === "string" && calendarDay(value + "-01") && (!row.date || row.date.startsWith(value + "-")));
    else if (key === "date" && group === "snapshots" && row.timestamp) check(typeof value === "string" && value.length <= 40);
    else if (key === "date") check(calendarDay(value));
    else if (["startDate", "endDate", "targetDate", "maturityDate", "priceAsOf"].includes(key)) check(value === "" || calendarDay(value));
    else if (key === "linkedAssetId") check(value === null || idValid(value));
    else if (group === "goals" && key === "savingsEvents") {
      check(Array.isArray(value) && value.every(item => validEvent(item) && Object.keys(item).length === 5 &&
        item.currency === unit && Number.isSafeInteger(item.balanceMinor - item.amountMinor) &&
        item.balanceMinor - item.amountMinor >= 0));
      check(new Set(value.map(event => event.id)).size === value.length);
    } else if (group === "assets" && key === "holdingImport") {
      check(value && typeof value.account === "string" && typeof value.batchId === "string" &&
        value.batchId && stamp(value.importedAt) && Object.keys(value).every(field =>
          ["batchId", "account", "importedAt", "undo", "report"].includes(field)));
      const report = value.report;
      if (report !== undefined) {
        check(report && report.currency === "INR" && Number.isSafeInteger(report.valueMinor) && report.valueMinor > 0 &&
          Object.keys(report).every(key => ["currency", "valueMinor", "price", "asOf"].includes(key)));
        if (report.price !== undefined) check(typeof report.price === "string" &&
          /^\d{1,12}(?:\.\d{1,12})?$/.test(report.price) && decimal(report.price)?.gt(0) && decimal(report.price).lte(999999999999));
        if (report.asOf !== undefined) check(calendarDay(report.asOf));
      }
      if (value.undo !== undefined) {
        const undo = value.undo;
        check(!nested && undo && undo.version === 1 && Object.keys(undo).length === 3 &&
          undo.expected?.holdingImport?.batchId === value.batchId);
        for (const item of [undo.expected, ...(undo.previous === null ? [] : [undo.previous])]) {
          check(item.id === row.id && item.typeId === row.typeId && validateRow(group, item, true) === unit);
        }
      }
    } else if (group === "assets" && key === "monthlyPlan") {
      check(validateMonthlyPlan(row));
    } else if (group === "assets" && key === "realizedMinor") {
      check(Array.isArray(row.trades) && Number.isSafeInteger(value));
    } else if (group === "assets" && key === "trades") {
      check(Array.isArray(value));
      stockHistory(row);
    } else if (group === "liabilities" && ["rateChanges", "firstEmiDate", "subsequentEmiDates"].includes(key)) {
      check(validLoanRates(row));
    } else if (group === "liabilities" && key === "payments") {
      check(Array.isArray(value));
      validatePaymentHistory(row);
    } else if (["incomes", "expenses"].includes(group) && key === "statement") {
      check(value && Object.keys(value).length === 5 && typeof value.account === "string" && typeof value.reference === "string" &&
        typeof value.batchId === "string" && Number.isSafeInteger(value.occurrence) && value.occurrence > 0 && stamp(value.importedAt));
    } else check(false);
  }
  if (group === "incomes" || group === "expenses") {
    check((row.date || row.month) && minor(row.amount, unit) > 0 &&
      [undefined, "transfer", "standard", ...(group === "incomes" ? ["refund"] : [])].includes(row.cashTreatment));
  } else if (group === "goals") {
    check(minor(row.target, unit) > 0 && [undefined, "asset", "manual", "savings"].includes(row.trackBy));
  } else {
    check(row.value != null);
    if (group === "snapshots") check(row.timestamp || row.date);
  }
  return unit;
}

function index(group, rows, totals) {
  const map = new Map();
  const references = new Set();
  for (const row of rows) {
    const unit = validateRow(group, row);
    if (group === "assets" && row.trades) {
      for (const trade of row.trades) {
        if (!trade.broker) continue;
        const key = brokerKey(trade.broker.account, trade.broker.reference);
        check(!references.has(key));
        references.add(key);
      }
    }
    check(!map.has(row.id));
    map.set(row.id, row);
    if (group === "snapshots" || row.cashTreatment === "transfer") continue;
    const category = row.cashTreatment === "refund" ? "refunds" : group === "goals" ? "goal targets" : group;
    const key = category + " · " + unit;
    const source = ["incomes", "expenses"].includes(group) ? row.amount : group === "goals" ? row.target : row.value;
    const value = (totals.get(key)?.value ?? 0) + minor(source, unit);
    check(Number.isSafeInteger(value));
    totals.set(key, { value, unit });
  }
  return map;
}

// A recovery copy must pass the same checks in both directions. Keep profile
// metadata, authentication, settings and any unrecognized cloud fields intact.
export function reviewRestore(text, prepared) {
  const before = prepared.data;
  const file = readBackup(text, prepared.owner);
  const patch = {};
  const changes = [];
  const totals = [new Map(), new Map()];
  check(groups.some(key => Array.isArray(file[key])));
  for (const key of groups) {
    const oldRows = before[key] ?? [];
    const newRows = file[key] ?? oldRows;
    const a = index(key, oldRows, totals[0]);
    const b = index(key, newRows, totals[1]);
    if (equal(oldRows, newRows)) continue;
    check(Array.isArray(before[key]));
    patch[key] = newRows;
    changes.push({ key, added: newRows.filter(row => !a.has(row.id)).length,
      removed: oldRows.filter(row => !b.has(row.id)).length,
      updated: newRows.filter(row => a.has(row.id) && !equal(a.get(row.id), row)).length });
  }
  const book = file.accountBook === undefined ? before.accountBook : file.accountBook;
  if (!equal(book, before.accountBook)) {
    check(before.accountBook !== undefined);
    patch.accountBook = book;
  }
  if (file.allocationTargets !== undefined && !equal(file.allocationTargets, before.allocationTargets)) {
    check(validTargets(before.allocationTargets) && validTargets(file.allocationTargets));
    patch.allocationTargets = file.allocationTargets;
  }
  if (file.moneyPlan !== undefined && !equal(file.moneyPlan, before.moneyPlan)) {
    check(before.moneyPlan !== undefined);
    patch.moneyPlan = readPlan(file.moneyPlan);
  }
  const after = { ...before, ...patch };
  const details = [before, after].map(data => {
    loanMatches(data);
    const plan = readPlan(data.moneyPlan);
    for (const group of ["incomes", "expenses"]) checkAssignments(plan, group, data[group] ?? []);
    const state = readBook(data.accountBook === undefined ? emptyBook : data.accountBook);
    checkTradeLinks(data.assets ?? [], state);
    const cash = availableCash(data, state.linked);
    for (const event of state.linked.values()) check(matchesSource(event, cash));
    const linked = (data.goals ?? []).filter(goal => goal.trackBy === "asset" && !goal.linkedAssetDeleted);
    for (const goal of linked) {
      const asset = linkedAsset(goal, data.assets ?? []);
      check(asset && (asset.currency ?? "INR") === (goal.currency ?? "INR"));
    }
    return { goals: linked.length, accounts: [...state.accounts.values()].map(row => row.name + " " + display(row.balance, row.currency)),
      events: data.accountBook?.events.length ?? 0 };
  });
  const summary = [...new Set(totals.flatMap(values => [...values.keys()]))].map(key => {
    const { unit } = totals[0].get(key) ?? totals[1].get(key);
    return key + " · " + totals.map(values => display(values.get(key)?.value ?? 0, unit)).join(" → ");
  });
  const bytes = checkImportCapacity("wealthtrackerUsers/" + prepared.owner, before, patch);
  return { patch, changes, summary, details, bytes };
}
