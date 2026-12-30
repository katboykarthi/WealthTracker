import { listingFor, quoteTiming } from "./stockQuotes";
import { updatePrice } from "./priceUpdates";
import { decimal, minor } from "./amounts";
import { projectedDeposit } from "./deposits";
import { localDay } from "./calendar";
import { priceInfo } from "./prices";
import { monthlyValuation } from "./monthlyPlans";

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
// Only actual payments contribute to a recurring plan's current value.
function project(record, day, currency) {
  let plan;
  if (record.monthlyPlan) {
    try { plan = monthlyValuation(record, day); }
    catch { plan = { value: null }; }
  }
  const deposit = plan ? null : projectedDeposit(record, day);
  const price = plan && !record.monthlyPlan.payments?.length ? null : priceInfo(record, day);
  const amount = minor(decimal(plan ? plan.value : deposit?.value ?? record.value));
  const cost = deposit?.state === "scheduled" || amount === null ? null : costBasis(record);
  const note = plan ? [plan.note, price?.text].filter(Boolean).join(" · ") : deposit ? {
    scheduled: "Starts " + record.startDate + " · excluded until then",
    active: "Estimated · matures " + deposit.maturityDate,
    matured: "Estimated at maturity · " + deposit.maturityDate,
  }[deposit.state] : record.typeId === "fd" ? "Recorded value" : price?.text;
  return {
    ...record, record, currency: record.currency || currency, value: major(amount),
    cost: major(cost), gain: cost == null ? null : major(amount - cost),
    amountMinor: amount, costMinor: cost, estimated: Boolean(plan?.estimated || (deposit && deposit.state !== "scheduled")),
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
  return history.filter(row => row.value != null && (!row.currency || row.currency === currency));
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

// Only projected holdings for one currency may reach the export. Build a
// fresh allowlist of numbers so no raw record or import metadata is copied.
export function portfolioReport(assets, currency, day = localDay()) {
  if (!assets.length || !["INR", "USD"].includes(currency) || assets.some(row => row.currency !== currency)) return null;
  const { totalMinor, covered, reviewCount, estimatedCount } = assetSummary(assets);
  const known = assets.filter(row => row.costMinor != null);
  const tracked = assets.filter(row => row.typeId === "stocks" && row.trades?.length);
  const coveredMinor = sum(known, row => row.amountMinor);
  const costMinor = sum(known, row => row.costMinor);
  const realizedMinor = sum(tracked, row => row.realizedMinor);
  if ([totalMinor, coveredMinor, costMinor, realizedMinor].includes(null)) return null;
  return { format: "wealthtracker-portfolio-v1", day, currency, scale: 2, holdings: assets.length,
    totalMinor, covered, coveredMinor, costMinor, gainMinor: coveredMinor - costMinor,
    trackedStocks: tracked.length, realizedMinor, reviewCount, estimatedCount };
}

export function debtSummary(loans) {
  const totalMinor = sum(loans, loan => minor(decimal(loan.value ?? loan.principal)));
  return {
    totalMinor, total: major(totalMinor),
    payments: major(sum(loans, loan => minor(decimal(loan.emi || 0)))),
    principal: major(sum(loans, loan => minor(decimal(loan.principal ?? loan.value)))),
  };
}

// Automatic marks belong to the display. Editors and the sync queue must
// still receive the original immutable record, including its saved price.
function markStock(row, day, prices) {
  const listing = listingFor(row);
  const item = prices.quotes.get(listing);
  if (!item) return row;
  const fallback = reason => ({ ...row, review: true, note: [row.note, reason].filter(Boolean).join(" · ") });
  if (!item.quote) return fallback("Refresh unavailable · saved value");
  if (row.priceSource === "manual" && Date.parse(row.priceUpdatedAt) >= prices.started) return row;
  try {
    const next = updatePrice(row, item.quote);
    const quoteDay = next.priceAsOf > day ? next.priceAsOf : day;
    const marked = project(next, quoteDay, row.currency);
    const stamp = next.priceUpdatedAt.slice(11, 16) + " UTC";
    const lastQuote = item.quote.quotedAt ? "last quote " + item.quote.quotedAt.slice(11, 16) + " UTC" : "";
    const timing = marked.note.includes("end of day") || marked.note.includes("may be delayed")
      ? lastQuote : quoteTiming(item.quote);
    return { ...marked, record: row.record, review: item.failed || marked.review,
      note: [marked.note, timing, "fetched " + stamp, item.failed ? "refresh failed" : ""].filter(Boolean).join(" · ") };
  } catch {
    return fallback("Quote not applied · saved value");
  }
}

export function valueWealth(records, loans, currency, day = localDay(), prices = null) {
  const holdings = records.map(record => {
    const row = project(record, day, currency);
    return prices && row.typeId === "stocks" && decimal(row.shares)?.gt(0) ? markStock(row, day, prices) : row;
  });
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
