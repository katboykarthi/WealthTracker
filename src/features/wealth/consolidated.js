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
function convertedTotal(local, foreign, numerator, denominator) {
  const converted = (BigInt(foreign) * numerator + denominator / 2n) / denominator;
  const sum = Number(BigInt(local) + converted);
  return Number.isSafeInteger(sum) ? sum : null;
}

function combine(local, foreign, numerator, denominator) {
  const total = key => convertedTotal(local[key], foreign[key], numerator, denominator);
  return balances(local.currency, total("assets"), total("debts"));
}

function portfolioGain(holdings, factor, unit) {
  const eligible = holdings.filter(row => !row.currency || ["INR", "USD"].includes(row.currency));
  const covered = eligible.filter(row => row.costMinor != null);
  if (!covered.length) return null;
  function sum(key) {
    let inr = 0n, usd = 0n;
    for (const row of covered) {
      if (row.currency === "USD") usd += BigInt(row[key]);
      else inr += BigInt(row[key]);
    }
    return convertedTotal(inr, usd, factor, unit);
  }
  const cost = sum("costMinor");
  const value = sum("amountMinor");
  return { cost, value, gain: cost === null || value === null ? null : value - cost,
    covered: covered.length, total: eligible.length };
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
  const performance = portfolioGain(holdings, factor, unit);
  return performance ? { ...report, combined, performance } : { ...report, combined };
}
