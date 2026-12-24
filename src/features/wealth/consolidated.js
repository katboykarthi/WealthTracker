import { rateRatio } from "../accounts/fx";
import { calendarDay } from "./calendar";
import { assetSummary, debtSummary } from "./valuation";

export function rateError(quote, today) {
  try {
    rateRatio(quote.rate);
  } catch (error) {
    return error.message;
  }
  if (!calendarDay(quote.date) || quote.date > today) return "Choose a valid date through today.";
  if (typeof quote.source !== "string" || !quote.source.trim() || quote.source.length > 80) {
    return "Enter a rate source of up to 80 characters.";
  }
  return null;
}

function balances(currency, assets, debts) {
  return { currency, assets, debts, net: assets === null || debts === null ? null : assets - debts };
}

function nativeTotals(holdings, loans, currency) {
  const matches = row => (row.currency || "INR") === currency;
  const assets = holdings.filter(matches);
  const debts = loans.filter(matches);
  const summary = assetSummary(assets);
  return {
    ...balances(currency, summary.totalMinor, debtSummary(debts).totalMinor),
    count: assets.length + debts.length, estimatedCount: summary.estimatedCount, reviewCount: summary.reviewCount,
  };
}

// Both currencies have two minor digits. Round each nonnegative subtotal once,
// retaining the exact reciprocal so displayed assets less debts always equals net.
function combine(local, foreign, numerator, denominator) {
  function total(key) {
    const converted = (BigInt(foreign[key]) * numerator + denominator / 2n) / denominator;
    const sum = Number(BigInt(local[key]) + converted);
    return Number.isSafeInteger(sum) ? sum : null;
  }
  return balances(local.currency, total("assets"), total("debts"));
}

export function consolidatedWealth(holdings, loans, quote, day) {
  const inr = nativeTotals(holdings, loans, "INR");
  const usd = nativeTotals(holdings, loans, "USD");
  const report = { inr, usd, excluded: holdings.length + loans.length - inr.count - usd.count };
  if (inr.net === null || usd.net === null) {
    return { ...report, error: "Check missing or out-of-range INR and USD balances before converting." };
  }
  if (!quote) return report;
  const error = rateError(quote, day);
  if (error) return { ...report, error };
  const { factor, decimals } = rateRatio(quote.rate);
  const unit = 10n ** BigInt(decimals);
  const combined = [combine(inr, usd, factor, unit), combine(usd, inr, unit, factor)];
  if (combined.some(row => row.net === null)) {
    return { ...report, error: "The converted totals are too large. Check your rate and balances." };
  }
  return { ...report, combined };
}
