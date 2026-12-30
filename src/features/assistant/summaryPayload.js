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

/**
 * Builds a strict allowlist JSON summary containing ONLY rounded totals,
 * counts, currency codes, and percentages. Never includes names, tickers,
 * account numbers, notes, transaction descriptions, dates, or emails.
 */
export function buildAssistantSummary({ wealth, cash, goals, allocation }) {
  const primary = wealth?.currency || "INR";
  const cashUnit = cash?.currency || primary;
  const totalAssets = typeof wealth?.totalAssets === "number" ? wealth.totalAssets : null;
  const totalLiabilities = typeof wealth?.totalLiabilities === "number" ? wealth.totalLiabilities : null;
  const netWorth = typeof wealth?.netWorth === "number" ? wealth.netWorth : null;

  const classTotals = new Map();
  if (Array.isArray(wealth?.assets)) {
    for (const asset of wealth.assets) {
      if (typeof asset?.amountMinor !== "number" || !Number.isFinite(asset.amountMinor)) continue;
      const typeId = TYPE_TO_CLASS.get(asset.typeId) || "other";
      classTotals.set(typeId, (classTotals.get(typeId) || 0) + asset.amountMinor / 100);
    }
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

  const totals = cashTotals(cash?.incomes ?? [], cash?.expenses ?? []);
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
    const progress = goalProgress(goal, wealth?.holdings ?? [], primary);
    if (typeof goal?.target === "number" && Number.isFinite(goal.target) && goal.target > 0 &&
        typeof progress?.current === "number" && Number.isFinite(progress.current)) {
      goalTargetSum += goal.target;
      goalCurrentSum += Math.max(0, Math.min(progress.current, goal.target));
      goalsWithData += 1;
    }
  }

  const usdAssetsCount = Array.isArray(wealth?.holdings)
    ? wealth.holdings.filter(row => row?.currency === "USD").length
    : 0;

  return {
    scope: "aggregate_only_no_pii",
    currency: primary,
    roundedNetWorth: roundAggregate(netWorth, primary),
    roundedTotalAssets: roundAggregate(totalAssets, primary),
    roundedTotalLiabilities: roundAggregate(totalLiabilities, primary),
    debtToAssetPercent: roundPercent(totalLiabilities, totalAssets),
    holdingCount: Array.isArray(wealth?.assets) ? wealth.assets.length : 0,
    usdHoldingsCount: usdAssetsCount,
    liabilityCount: Array.isArray(wealth?.liabilities) ? wealth.liabilities.length : 0,
    allocation: allocationBreakdown,
    cashFlow,
    goals: {
      count: goalList.length,
      trackedCount: goalsWithData,
      aggregateProgressPercent: roundPercent(goalCurrentSum, goalTargetSum),
    },
  };
}
