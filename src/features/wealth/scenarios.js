import { display } from "../accounts/book";
import { parsePaise } from "../../utils/amounts";
import { annualReturns } from "./performance";
import { calendarDay } from "./calendar";

export const scenarios = {
  growth: ["Lump sum growth", "principal rate years"],
  cagr: ["Compound annual growth", "principal end years"],
  sip: ["Monthly investments", "monthly rate years"],
  loan: ["Loan instalments", "principal rate years"],
  deposit: ["Fixed deposit", "principal rate years"],
  cost: ["Future cost", "principal inflation years"],
  purchasing: ["Purchasing power", "principal inflation years"],
  retirement: ["Retirement income fund", "withdrawal rate inflation years"],
  withdrawal: ["Rising withdrawals", "principal withdrawal rate inflation years"],
  xirr: ["Dated cash flows", "flows"],
};

const labels = {
  principal: "Starting amount", end: "Ending amount", monthly: "Monthly investment",
  withdrawal: "First monthly withdrawal", rate: "Annual rate", inflation: "Annual inflation",
  years: "Duration", flows: "Cash flows",
};

export function scenarioFields(id, currency) {
  return scenarios[id][1].split(" ").map(key => {
    if (key === "flows") return { key, required: true, label: labels[key], unit: currency, inputMode: "text",
      hint: "Separate entries with semicolons. Use YYYY-MM-DD, signed amount. Payments out are negative." };
    const unit = key === "years" ? "years" : ["rate", "inflation"].includes(key) ? "%" : currency;
    return { key, label: labels[key], unit, required: true };
  });
}

function dated(text) {
  const parts = text.split(";").map(item => item.trim());
  if (parts.length < 2 || parts.length > 200) return null;
  const rows = [];
  for (const item of parts) {
    const match = /^(\d{4}-\d{2}-\d{2}),\s*([+-]?)(\d+(?:\.\d{1,2})?)$/.exec(item);
    if (!match || !calendarDay(match[1])) return null;
    const amount = parsePaise(match[3]);
    if (!amount) return null;
    rows.push({ date: match[1], amount: match[2] === "-" ? -amount : amount });
  }
  return rows;
}

export function estimateScenario(id, currency, inputs) {
  const errors = {};
  const values = {};
  for (const { key, unit } of scenarioFields(id, currency)) {
    const raw = String(inputs[key] ?? "").trim();
    if (key === "flows") {
      values.flows = dated(raw);
      if (!values.flows) errors.flows = "Enter 2 to 200 valid dated amounts.";
    } else if (unit === "%") {
      if (!/^\d{1,3}(?:\.\d{1,4})?$/.test(raw) || Number(raw) > 100) errors[key] = "Use 0 to 100 percent.";
      values[key] = Number(raw) / 100;
    } else if (unit === "years") {
      if (!/^[1-9]\d?$/.test(raw)) errors.years = "Use 1 to 99 whole years.";
      values.years = Number(raw);
    } else {
      values[key] = parsePaise(raw);
      if (!values[key]) errors[key] = "Use a positive amount with up to two decimal places.";
    }
  }
  if (Object.keys(errors).length) return { errors };
  const { principal, rate, inflation, years, end, monthly, withdrawal, flows } = values;
  const result = (headlineLabel, headlineValue, assumption) => ({ result: {
    state: "estimate", headlineLabel, headlineValue, assumptions: [assumption, "No fees or taxes included."],
  } });
  const unavailable = summary => ({ result: { state: "no_solution", summary } });
  const money = (label, value, assumption) => Number.isSafeInteger(Math.round(value))
    ? result(label, display(Math.round(value), currency), assumption)
    : unavailable("The result exceeds the supported amount range.");
  const percent = value => (value * 100).toFixed(2) + "%";
  const periods = years * 12;
  switch (id) {
    case "xirr": {
      const { xirr, reason } = annualReturns(flows);
      return xirr === null ? unavailable(reason) : result("Annualized return", percent(xirr), "Actual dates and a 365-day year.");
    }
    case "cagr":
      return result("Annual growth", percent((end / principal) ** (1 / years) - 1), "No intermediate payments.");
    case "cost":
      return money("Future cost", principal * (1 + inflation) ** years, "Inflation compounds annually.");
    case "purchasing":
      return money("Value in today's money", principal / (1 + inflation) ** years, "Nominal balance stays fixed.");
    case "growth":
      return money("Ending amount", principal * (1 + rate) ** years, "Annual compounding with no further deposits.");
    case "deposit":
      return money("Maturity amount", principal * (1 + rate / 4) ** (4 * years), "Nominal annual rate compounded quarterly.");
    case "loan": {
      const payment = rate ? principal * (rate / 12) / -Math.expm1(-periods * Math.log1p(rate / 12)) : principal / periods;
      return money("Monthly payment", payment, "Fixed nominal rate, monthly reducing balance and month-end payments.");
    }
    case "sip": {
      const factor = rate ? Math.expm1(periods * Math.log1p(rate / 12)) / (rate / 12) : periods;
      return money("Ending amount", monthly * factor, "Month-end deposits with nominal annual rate compounded monthly.");
    }
    default: {
      const growth = (1 + rate) ** (1 / 12);
      let balance = principal ?? 0;
      const assumption = "Withdraw at each month start, increasing annually with inflation. The annual return is effective.";
      if (id === "retirement") {
        for (let month = periods - 1; month >= 0; month--) {
          balance = balance / growth + withdrawal * (1 + inflation) ** Math.floor(month / 12);
        }
        return money("Fund required at retirement", balance, assumption);
      }
      for (let month = 0; month < periods; month++) {
        const due = withdrawal * (1 + inflation) ** Math.floor(month / 12);
        if (Math.round(balance) < Math.round(due)) return result("First unfunded month", String(month + 1), assumption);
        balance = Math.max(0, balance - due) * growth;
      }
      return money("Remaining fund", balance, assumption);
    }
  }
}
