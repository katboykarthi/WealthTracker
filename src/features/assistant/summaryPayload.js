import { categories } from "../allocation/targets";
import { goalProgress } from "../goals/progress";
import { cashTotals } from "../money/cashFlow";

const TYPE_TO_CLASS = new Map();
for (const category of categories) {
  for (const assetId of category.assetIds) TYPE_TO_CLASS.set(assetId, category.id);
}

/**
 * Deterministic rounding for privacy-preserving aggregate summaries.
 * Ensures exact account balances and minor units are never sent to the model.
 */
export function roundAggregate(value, currency = "INR") {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const abs = Math.abs(value);
  const step = currency === "USD"
    ? (abs >= 1000 ? 100 : abs >= 100 ? 10 : 1)
    : (abs >= 10000 ? 1000 : abs >= 1000 ? 100 : 10);
  const rounded = Math.round(value / step) * step;
  return rounded === 0 ? 0 : rounded;
}

export function roundPercent(numerator, denominator) {
  if (typeof numerator !== "number" || typeof denominator !== "number" ||
      !Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return null;
  }
  return Math.round((numerator / denominator) * 1000) / 10;
}

function isGmailDerived(record) {
  if (!record || typeof record !== "object") return false;
  if (record.source === "gmail") return true;
  if (record.sourceMeta?.kind === "gmail_alert" || record.sourceMeta?.kind === "gmail_statement") return true;
  if (record.statement?.source === "gmail") return true;
  return false;
}

/**
 * Builds a strict allowlist JSON summary containing ONLY rounded totals,
 * counts, currency codes, and percentages. Never includes names, tickers,
 * account numbers, notes, transaction descriptions, dates, emails, or any
 * Gmail-derived record (even after user approval).
 */
export function buildAssistantSummary({ wealth, cash, goals, allocation }) {
  const primary = wealth?.currency || "INR";
  const cashUnit = cash?.currency || primary;

  const rawAssets = Array.isArray(wealth?.assets) ? wealth.assets : [];
  const rawHoldings = Array.isArray(wealth?.holdings) ? wealth.holdings : [];
  const rawLiabilities = Array.isArray(wealth?.liabilities) ? wealth.liabilities : [];
  const rawIncomes = Array.isArray(cash?.incomes) ? cash.incomes : [];
  const rawExpenses = Array.isArray(cash?.expenses) ? cash.expenses : [];

  const excludedAssets = rawAssets.filter(isGmailDerived);
  const excludedLiabilities = rawLiabilities.filter(isGmailDerived);
  const assets = rawAssets.filter(item => !isGmailDerived(item));
  const holdings = rawHoldings.filter(item => !isGmailDerived(item));
  const liabilities = rawLiabilities.filter(item => !isGmailDerived(item));
  const incomes = rawIncomes.filter(item => !isGmailDerived(item));
  const expenses = rawExpenses.filter(item => !isGmailDerived(item));

  const hasExcludedWealth = excludedAssets.length > 0 || excludedLiabilities.length > 0;
  const totalAssets = hasExcludedWealth
    ? assets.reduce((sum, asset) => (typeof asset?.amountMinor === "number" && Number.isFinite(asset.amountMinor) ? sum + asset.amountMinor / 100 : sum), 0)
    : (typeof wealth?.totalAssets === "number" ? wealth.totalAssets : null);
  const totalLiabilities = hasExcludedWealth
    ? liabilities.reduce((sum, item) => (typeof item?.amountMinor === "number" && Number.isFinite(item.amountMinor) ? sum + item.amountMinor / 100 : sum), 0)
    : (typeof wealth?.totalLiabilities === "number" ? wealth.totalLiabilities : null);
  const netWorth = hasExcludedWealth
    ? totalAssets - totalLiabilities
    : (typeof wealth?.netWorth === "number" ? wealth.netWorth : null);

  const classTotals = new Map();
  for (const asset of assets) {
    if (typeof asset?.amountMinor !== "number" || !Number.isFinite(asset.amountMinor)) continue;
    const typeId = TYPE_TO_CLASS.get(asset.typeId) || "other";
    classTotals.set(typeId, (classTotals.get(typeId) || 0) + asset.amountMinor / 100);
  }

  const allocationBreakdown = [...classTotals.entries()]
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([assetClass, amount]) => {
      const targetPct = typeof allocation?.draft?.[assetClass] === "number"
        ? Math.round(allocation.draft[assetClass] * 10) / 10
        : null;
      return {
        assetClass,
        roundedTotal: roundAggregate(amount, primary),
        sharePercent: roundPercent(amount, totalAssets),
        ...(targetPct !== null ? { targetPercent: targetPct } : {}),
      };
    });

  const totals = cashTotals(incomes, expenses);
  const cashFlow = {
    currency: cashUnit,
    roundedIncome: roundAggregate(totals.income, cashUnit),
    roundedExpenses: roundAggregate(totals.expense, cashUnit),
    roundedNet: roundAggregate(totals.net, cashUnit),
    savingsRatePercent: roundPercent(totals.net, totals.income),
  };

  let goalTargetSum = 0;
  let goalCurrentSum = 0;
  let goalsWithData = 0;
  const goalList = Array.isArray(goals) ? goals : [];
  for (const goal of goalList) {
    const progress = goalProgress(goal, holdings, primary);
    if (typeof goal?.target === "number" && Number.isFinite(goal.target) && goal.target > 0 &&
        typeof progress?.current === "number" && Number.isFinite(progress.current)) {
      goalTargetSum += goal.target;
      goalCurrentSum += Math.max(0, Math.min(progress.current, goal.target));
      goalsWithData += 1;
    }
  }

  const usdAssetsCount = holdings.filter(row => row?.currency === "USD").length;

  return {
    scope: "aggregate_only_no_pii",
    currency: primary,
    roundedNetWorth: roundAggregate(netWorth, primary),
    roundedTotalAssets: roundAggregate(totalAssets, primary),
    roundedTotalLiabilities: roundAggregate(totalLiabilities, primary),
    debtToAssetPercent: roundPercent(totalLiabilities, totalAssets),
    holdingCount: assets.length,
    usdHoldingsCount: usdAssetsCount,
    liabilityCount: liabilities.length,
    allocation: allocationBreakdown,
    cashFlow,
    goals: {
      count: goalList.length,
      trackedCount: goalsWithData,
      aggregateProgressPercent: roundPercent(goalCurrentSum, goalTargetSum),
    },
  };
}
