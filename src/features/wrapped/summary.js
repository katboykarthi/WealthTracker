import { ASSET_TYPES } from "../../constants";
import { buildMonthlyTrendData, parseEntryDate } from "../../utils/dateFilters";
import { formatBalance } from "../../utils/formatting";
import { goalProgress } from "../goals/progress";
import { cashTotals, cashUnit, reportGroups } from "../money/cashFlow";
import { localDay } from "../wealth/calendar";

function trajectory(history, currency) {
  if (history.length < 2) return {};
  const first = history[0];
  const last = history.at(-1);
  const change = last.value - first.value;
  return {
    range: localDay(first.date) + " – " + localDay(last.date),
    startLabel: formatBalance(first.value, currency), endLabel: formatBalance(last.value, currency),
    changeLabel: formatBalance(change, currency, true),
    changePctLabel: first.value > 0 ? (change > 0 ? "+" : "") + (100 * change / first.value).toFixed(1) + "%" : null,
    direction: change > 0 ? "up" : change < 0 ? "down" : "flat",
    points: history.map(row => row.value),
  };
}

function allocationFor(holdings, currency) {
  const groups = new Map();
  let total = 0;
  for (const row of holdings) {
    if (row.currency !== currency) continue;
    if (!Number.isSafeInteger(row.amountMinor) || row.amountMinor < 0) {
      return { slices: [], shiftLabel: "Check incomplete holding values to see your current mix." };
    }
    if (!row.amountMinor) continue;
    const label = ASSET_TYPES.find(type => type.id === row.typeId)?.label || "Other";
    groups.set(label, (groups.get(label) || 0) + row.amountMinor);
    total += row.amountMinor;
  }
  if (!Number.isSafeInteger(total) || !total) return { slices: [], shiftLabel: "No current mix available for " + currency + "." };
  const slices = [...groups].sort((a, b) => b[1] - a[1]).map(([label, value], i) => ({
    label, sharePct: Math.round(value / total * 1000) / 10, colorToken: "var(--md-sys-color-chart" + i % 10 + ")",
  }));
  return { slices, topCategory: slices[0], shiftLabel: "Based on current " + currency + " holdings." };
}

function categoriesFor(purchases, currency) {
  const total = cashTotals([], purchases).expense;
  if (!(total > 0)) return [];
  const groups = new Map();
  for (const row of purchases) {
    const category = typeof row.category === "string" && row.category.trim() || "Uncategorized";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(row);
  }
  return [...groups].map(([label, rows]) => ({ label, amount: cashTotals([], rows).expense }))
    .sort((a, b) => b.amount - a.amount).slice(0, 3).map(({ label, amount }) => ({
      label, amountLabel: formatBalance(amount, currency), sharePct: Math.round(amount / total * 100),
    }));
}

// Only net worth has historical snapshots. Allocation and goals describe the current portfolio.
export function wrappedSummary({ cash, wealth, goals = [], snapshots = [] }, today = localDay()) {
  const year = 2026;
  const { currency } = cash;
  const inYear = date => date?.getFullYear() === year && localDay(date) <= today;
  const matches = row => cashUnit(row) === currency && inYear(parseEntryDate(row));
  const incomes = cash.incomes.filter(matches);
  const expenses = cash.expenses.filter(matches);
  const months = buildMonthlyTrendData(incomes, expenses);
  const history = snapshots.filter(row => (row.currency || wealth.currency) === currency && Number.isFinite(row.value))
    .map(row => ({ date: parseSnapshotDate(row), value: row.value }))
    .filter(row => inYear(row.date)).sort((a, b) => a.date - b.date);
  if (!months.length && history.length < 2) return { year, currency, hasEnoughData: false };
  const { income, expense, net } = cashTotals(incomes, expenses);
  const complete = months.length > 0 && net !== null;
  const best = complete && months.every(month => month.net !== null) ? months.reduce((a, b) => b.net > a.net ? b : a) : null;
  const current = currency === wealth.currency ? goals.filter(goal => !goal.currency || goal.currency === currency) : [];
  return {
    year, currency, hasEnoughData: true, through: today < "2026-12-31" ? today : "2026-12-31",
    streaks: { activeMonths: months.length, snapshotsSaved: history.length },
    netWorth: trajectory(history, currency),
    cashFlow: {
      incomeLabel: complete ? formatBalance(income, currency) : null,
      expenseLabel: complete ? formatBalance(expense, currency) : null,
      netLabel: complete ? formatBalance(net, currency, true) : null,
      savingsRatePct: complete && income > 0 ? Math.round(100 * net / income) : null,
      incomeRatioPct: complete && expense >= 0 && income + expense > 0 ? 100 * income / (income + expense) : null,
      topMonthLabel: best?.month,
    },
    allocation: allocationFor(wealth.holdings, currency),
    topCategories: categoriesFor(reportGroups(incomes, expenses).purchases, currency),
    goals: { totalCount: current.length, completedCount: current.filter(goal =>
      goalProgress(goal, wealth.holdings, currency).percent === 100).length },
  };
}

function parseSnapshotDate(row) {
  const stamp = row.timestamp || row.createdAt || row.dateTime;
  return stamp ? new Date(stamp) : parseEntryDate({ date: row.date });
}
