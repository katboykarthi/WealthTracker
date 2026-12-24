import { decimal, minor } from "./amounts";
import { projectedDeposit } from "./deposits";
import { localDay } from "./calendar";
import { priceInfo } from "./prices";

const major = value => value == null ? null : value / 100;

function costBasis(record) {
  const paid = minor(decimal(record.invested));
  if (paid > 0 || (paid === 0 && record.trades?.length && decimal(record.shares)?.gt(0))) return paid;
  if (record.typeId === "fd") return minor(decimal(record.principal)) || null;
  if (record.holdingType === "physical") return null;
  const qty = decimal(record.shares ?? record.units);
  const average = decimal(record.avgPrice ?? record.avgNav);
  return qty && average ? minor(qty.times(average)) || null : null;
}

// Never hand a projected value back to the editor, importer or sync queue.
// Only complete fixed-deposit schedules can replace a saved value in a view.
function project(record, day, currency) {
  const deposit = projectedDeposit(record, day);
  const price = priceInfo(record, day);
  const amount = minor(decimal(deposit?.value ?? record.value));
  const cost = deposit?.state === "scheduled" || amount === null ? null : costBasis(record);
  const note = deposit ? {
    scheduled: "Starts " + record.startDate + " · excluded until then",
    active: "Estimated · matures " + deposit.maturityDate,
    matured: "Estimated at maturity · " + deposit.maturityDate,
  }[deposit.state] : record.typeId === "fd" ? "Recorded value" : price?.text;
  return {
    ...record, record, currency: record.currency || currency, value: major(amount),
    cost: major(cost), gain: cost == null ? null : major(amount - cost),
    amountMinor: amount, costMinor: cost, estimated: Boolean(deposit && deposit.state !== "scheduled"),
    review: Boolean(price?.review), note: amount === null ? "Check recorded value" : note,
  };
}

function sum(rows, get) {
  let result = 0;
  for (const row of rows) {
    const value = get(row);
    if (value == null || !Number.isSafeInteger(result + value)) return null;
    result += value;
  }
  return result;
}

export function snapshotTrend(history, currency) {
  return history.filter(row => !row.currency || row.currency === currency);
}

export function assetSummary(assets) {
  const total = sum(assets, row => row.amountMinor);
  const covered = assets.filter(row => row.costMinor != null);
  const cost = covered.length ? sum(covered, row => row.costMinor) : null;
  const current = sum(covered, row => row.amountMinor);
  return {
    totalMinor: total, totalAssets: major(total), covered: covered.length, cost: major(cost),
    gain: cost == null || current == null ? null : major(current - cost),
    reviewCount: assets.filter(row => row.review).length,
    estimatedCount: assets.filter(row => row.estimated).length,
  };
}

export function debtSummary(loans) {
  const totalMinor = sum(loans, loan => minor(decimal(loan.value ?? loan.principal)));
  return {
    totalMinor, total: major(totalMinor),
    payments: major(sum(loans, loan => minor(decimal(loan.emi || 0)))),
    principal: major(sum(loans, loan => minor(decimal(loan.principal ?? loan.value)))),
  };
}

export function valueWealth(records, loans, currency, day = localDay()) {
  const holdings = records.map(record => project(record, day, currency));
  const assets = holdings.filter(row => row.currency === currency);
  const liabilities = loans.filter(row => (row.currency || currency) === currency);
  const summary = assetSummary(assets);
  const debt = debtSummary(liabilities).totalMinor;
  const total = summary.totalMinor;
  const netWorth = total == null || debt == null ? null : major(total - debt);
  return {
    ...summary, holdings, assets, liabilities, currency, day,
    excluded: records.length - assets.length + loans.length - liabilities.length,
    totalLiabilities: major(debt), netWorth,
  };
}
