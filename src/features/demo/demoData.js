import { cashKey } from "../accounts/book";
import { quote } from "../accounts/fx";
import { getDefaultTargets } from "../allocation/targets";
import { localDay } from "../wealth/calendar";

/**
 * Shifts a YYYY-MM-DD calendar date by whole calendar days in UTC.
 */
function shiftDays(day, delta) {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

/**
 * Shifts a YYYY-MM-DD date by whole months, clamping day to the month's last day.
 */
function shiftMonths(day, delta, targetDay) {
  const [y, m, d] = day.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + delta, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const clamped = Math.min(targetDay ?? d, lastDay);
  const yr = String(first.getUTCFullYear()).padStart(4, "0");
  const mo = String(first.getUTCMonth() + 1).padStart(2, "0");
  const dy = String(clamped).padStart(2, "0");
  return `${yr}-${mo}-${dy}`;
}

/**
 * Builds a complete, 100% synthetic showcase profile anchored to `today`.
 * Zero real names, emails, account numbers, statements, or API keys.
 */
export function buildDemoProfile(today = localDay()) {
  const ym = offset => shiftMonths(today, offset, 1).slice(0, 7);
  const currentMonth = ym(0);
  const prevMonth = ym(-1);
  const openDate = shiftMonths(today, -6, 1);

  const assets = [
    {
      id: "demo-asset-nifty",
      name: "Nifty 50 Index Fund (Direct)",
      typeId: "mutual_funds",
      currency: "INR",
      value: 1485000,
      invested: 1120000,
      units: 6250.45,
      avgNav: 179.19,
      schemeCode: "120716",
      exposureRegion: "Asia",
      notes: "Core passive equity allocation (synthetic demo holding).",
      priceAsOf: shiftDays(today, -1),
      priceSource: "manual",
    },
    {
      id: "demo-asset-flexi",
      name: "Parag Parikh Flexi Cap (Sample)",
      typeId: "mutual_funds",
      currency: "INR",
      value: 920000,
      invested: 710000,
      units: 11420.125,
      avgNav: 62.17,
      exposureRegion: "Global / mixed",
      notes: "Diversified equity fund (synthetic demo holding).",
      priceAsOf: shiftDays(today, -1),
      priceSource: "manual",
    },
    {
      id: "demo-asset-tcs",
      name: "Apex Tech Systems (Sample Stock)",
      typeId: "stocks",
      currency: "INR",
      value: 468000,
      invested: 390000,
      shares: 120,
      avgPrice: 3250,
      cmp: 3900,
      symbol: "APEXTECH",
      exchange: "NSE",
      exposureRegion: "Asia",
      notes: "Large-cap IT equity position (demo fixture).",
      priceAsOf: shiftDays(today, -2),
      priceSource: "manual",
    },
    {
      id: "demo-asset-hdfc",
      name: "Metro Bank Corp (Sample Stock)",
      typeId: "stocks",
      currency: "INR",
      value: 356000,
      invested: 310000,
      shares: 200,
      avgPrice: 1550,
      cmp: 1780,
      symbol: "METROBK",
      exchange: "NSE",
      exposureRegion: "Asia",
      notes: "Domestic banking equity (demo fixture).",
      priceAsOf: shiftDays(today, -2),
      priceSource: "manual",
    },
    {
      id: "demo-asset-epf",
      name: "EPF & PPF Retirement Corpus",
      typeId: "epf",
      currency: "INR",
      value: 1180000,
      invested: 890000,
      exposureRegion: "Asia",
      notes: "Long-term tax-advantaged retirement savings.",
      valuationDate: shiftDays(today, -10),
    },
    {
      id: "demo-asset-fd",
      name: "Emergency Ladder FD (7.1%)",
      typeId: "fd",
      currency: "INR",
      value: 425000,
      principal: 400000,
      invested: 400000,
      rate: 7.1,
      startDate: shiftMonths(today, -11, 15),
      maturityDate: shiftMonths(today, 13, 15),
      exposureRegion: "Asia",
      notes: "Fixed deposit reserve (synthetic rate).",
    },
    {
      id: "demo-asset-gold",
      name: "Sovereign Gold Bonds",
      typeId: "gold",
      currency: "INR",
      value: 560000,
      invested: 410000,
      metalType: "gold",
      weightGrams: 72,
      exposureRegion: "Asia",
      notes: "Inflation hedge — 72 g sovereign gold.",
      valuationDate: shiftDays(today, -3),
    },
    {
      id: "demo-asset-property",
      name: "Residential Equity (Sample Flat)",
      typeId: "real_estate",
      currency: "INR",
      value: 2800000,
      invested: 2400000,
      exposureRegion: "Asia",
      notes: "Conservative self-assessed market valuation.",
      valuationDate: shiftMonths(today, -2, 1),
    },
    {
      id: "demo-asset-cash",
      name: "Liquid Cash Reserve",
      typeId: "cash",
      currency: "INR",
      value: 295000,
      invested: 295000,
      exposureRegion: "Asia",
      notes: "High-liquidity savings & emergency cash.",
    },
    {
      id: "demo-asset-us-etf",
      name: "Total US Market ETF (Sample)",
      typeId: "stocks",
      currency: "USD",
      value: 14250.5,
      invested: 11400,
      shares: 52.5,
      avgPrice: 217.14,
      cmp: 271.44,
      symbol: "USMKT",
      exchange: "NYSE",
      exposureRegion: "North America",
      notes: "USD index exposure tracked separately from INR.",
      priceAsOf: shiftDays(today, -1),
      priceSource: "manual",
    },
    {
      id: "demo-asset-us-cloud",
      name: "Cloudware Inc. (Sample RSU)",
      typeId: "stocks",
      currency: "USD",
      value: 8420,
      invested: 6200,
      shares: 40,
      avgPrice: 155,
      cmp: 210.5,
      symbol: "CLDWR",
      exchange: "NASDAQ",
      exposureRegion: "North America",
      notes: "Vested employer equity (synthetic demo ticker).",
      priceAsOf: shiftDays(today, -1),
      priceSource: "manual",
    },
  ];

  const homeStart = shiftMonths(today, -36, 5);
  const liabilities = [
    {
      id: "demo-loan-home",
      name: "Home Loan (Sample Bank)",
      typeId: "home_loan",
      currency: "INR",
      principal: 3200000,
      value: 2480000,
      interest: 8.5,
      emi: 31500,
      startDate: homeStart,
      firstEmiDate: shiftMonths(homeStart, 1, 5),
      rateChanges: [
        { date: shiftMonths(homeStart, 18, 1), rate: 8.75 },
      ],
      notes: "Floating-rate mortgage with recorded rate change.",
    },
    {
      id: "demo-loan-car",
      name: "Car Loan (EV Financing)",
      typeId: "car_loan",
      currency: "INR",
      principal: 850000,
      value: 390000,
      interest: 9.1,
      emi: 17850,
      startDate: shiftMonths(today, -24, 10),
      notes: "Five-year EV auto loan (synthetic demo record).",
    },
  ];

  const categories = [
    { id: "cat-salary", kind: "income", name: "Salary", archived: false, icon: "income", colorToken: "income" },
    { id: "cat-freelance", kind: "income", name: "Consulting & Dividends", archived: false, icon: "up", colorToken: "primary" },
    { id: "cat-housing", kind: "expense", name: "Housing & Utilities", archived: false, icon: "home", colorToken: "tertiary" },
    { id: "cat-groceries", kind: "expense", name: "Groceries & Dining", archived: false, icon: "shopping", colorToken: "warning" },
    { id: "cat-transport", kind: "expense", name: "Transport & EV", archived: false, icon: "car", colorToken: "secondary" },
    { id: "cat-loans", kind: "expense", name: "Loan EMIs", archived: false, icon: "card", colorToken: "error" },
    { id: "cat-health", kind: "expense", name: "Health & Insurance", archived: false, icon: "shield", colorToken: "success" },
    { id: "cat-travel", kind: "expense", name: "Travel & Leisure", archived: false, icon: "plane", colorToken: "info" },
  ];

  const incomes = [];
  const expenses = [];
  for (let i = 5; i >= 0; i--) {
    const moDate = dayNum => shiftMonths(today, -i, dayNum);
    const moTag = ym(-i);
    const salaryDate = moDate(1) <= today ? moDate(1) : today;
    const divDate = moDate(12) <= today ? moDate(12) : today;
    incomes.push({
      id: `demo-inc-sal-${moTag}`,
      name: "Monthly Salary",
      amount: 165000 + (i === 0 ? 0 : (5 - i) * 1500),
      currency: "INR",
      date: salaryDate,
      month: moTag,
      category: "Salary",
      categoryId: "cat-salary",
      notes: "Net salary credit (synthetic).",
    });
    if (i % 2 === 0) {
      incomes.push({
        id: `demo-inc-div-${moTag}`,
        name: "Quarterly Dividend / Interest",
        amount: 6400 + i * 350,
        currency: "INR",
        date: divDate,
        month: moTag,
        category: "Consulting & Dividends",
        categoryId: "cat-freelance",
        notes: "Index fund & bond payout.",
      });
    }
    if (i === 1 || i === 3) {
      incomes.push({
        id: `demo-inc-usd-${moTag}`,
        name: "Advisory Retainer (USD)",
        amount: 1200,
        currency: "USD",
        date: moDate(14) <= today ? moDate(14) : today,
        month: moTag,
        category: "Consulting & Dividends",
        categoryId: "cat-freelance",
        notes: "International consulting invoice.",
      });
    }

    const pushExp = (suffix, name, amount, dayNum, categoryId, extra = {}) => {
      const date = moDate(dayNum) <= today ? moDate(dayNum) : today;
      expenses.push({
        id: `demo-exp-${suffix}-${moTag}`,
        name,
        amount,
        currency: extra.currency || "INR",
        date,
        month: moTag,
        categoryId,
        notes: extra.notes || "",
        ...(extra.cashTreatment ? { cashTreatment: extra.cashTreatment } : {}),
      });
    };

    pushExp("home-emi", "Home Loan EMI", 31500, 5, "cat-loans", { notes: "Scheduled monthly mortgage debit" });
    pushExp("car-emi", "Car Loan EMI", 17850, 10, "cat-loans", { notes: "Scheduled EV loan instalment" });
    pushExp("util", "Electricity & Fiber", 4200 + (i % 3) * 450, 8, "cat-housing", { notes: "Power, water, broadband" });
    pushExp("groc", "Groceries & Market", 13800 + (i % 4) * 1150, 11, "cat-groceries", { notes: "Weekly pantry & fresh produce" });
    pushExp("dining", "Cafes & Dining", 4600 + (i % 2) * 900, 15, "cat-groceries", { notes: "Weekend meals" });
    pushExp("ev", "EV Charging & Commute", 2900 + i * 180, 16, "cat-transport", { notes: "Charging + metro pass" });
    if (i === 0 || i === 2 || i === 4) {
      pushExp("health", "Wellness & Pharmacy", 3400, 9, "cat-health", { notes: "Routine checkup" });
    }
    if (i === 1) {
      pushExp("trip", "Coastal Weekend Trip", 18500, 18, "cat-travel", { notes: "Rail + homestay" });
      incomes.push({
        id: `demo-ref-${moTag}`,
        name: "Hotel Booking Refund",
        amount: 3200,
        currency: "INR",
        date: moDate(20) <= today ? moDate(20) : today,
        month: moTag,
        cashTreatment: "refund",
        notes: "Refund offsets monthly spending.",
      });
    }
  }

  // Own-account transfer marked excluded from cash-flow totals
  expenses.push({
    id: `demo-exp-xfer-${prevMonth}`,
    name: "Move to Emergency Savings",
    amount: 25000,
    currency: "INR",
    date: shiftMonths(today, -1, 18),
    month: prevMonth,
    cashTreatment: "transfer",
    notes: "Internal savings move (excluded from spending).",
  });

  // 1 USD software subscription so USD cash flow has both income & expense
  expenses.push({
    id: `demo-exp-usd-${currentMonth}`,
    name: "Cloud Productivity Suite (USD)",
    amount: 24.99,
    currency: "USD",
    date: shiftDays(today, -2) >= `${currentMonth}-01` ? shiftDays(today, -2) : today,
    month: currentMonth,
    notes: "Billed annually-equivalent USD tool.",
  });

  // Account book — validated strictly via readBook()
  const fxDate = shiftMonths(today, -1, 12);
  const fxSentMinor = 8500000; // ₹85,000.00
  const fxReceivedMinor = 100000; // USD 1,000.00
  const fxQuote = quote(fxSentMinor, "INR", "USD", "0.0117647", "ECB reference (demo)", fxDate, fxDate);
  const linkedSalary = incomes.find(row => row.id === `demo-inc-sal-${prevMonth}`);
  const linkedGroc = expenses.find(row => row.id === `demo-exp-groc-${prevMonth}`);

  const openingSavingsMinor = 28500000; // ₹2,85,000.00
  const salMinor = Math.round(linkedSalary.amount * 100);
  const grocMinor = -Math.round(linkedGroc.amount * 100);
  const internalMoveMinor = 2500000; // ₹25,000.00
  const checkBalanceMinor = openingSavingsMinor + salMinor + grocMinor - internalMoveMinor - fxSentMinor;
  const checkDate = shiftDays(today, -5) >= fxDate ? shiftDays(today, -5) : today;

  const accountBook = {
    version: 1,
    events: [
      {
        kind: "open",
        id: "demo-acct-savings",
        date: openDate,
        name: "Apex Savings",
        group: "Primary Banking",
        type: "Savings",
        currency: "INR",
        value: openingSavingsMinor,
      },
      {
        kind: "open",
        id: "demo-acct-reserve",
        date: openDate,
        name: "Emergency Reserve",
        group: "Primary Banking",
        type: "Savings",
        currency: "INR",
        value: 15000000,
      },
      {
        kind: "open",
        id: "demo-acct-cash",
        date: openDate,
        name: "Daily Cash Wallet",
        group: "Cash",
        type: "Cash",
        currency: "INR",
        value: 850000,
      },
      {
        kind: "open",
        id: "demo-acct-usd",
        date: openDate,
        name: "Global Brokerage Cash",
        group: "Investing",
        type: "Brokerage",
        currency: "USD",
        value: 125000,
      },
      {
        kind: "open",
        id: "demo-acct-legacy",
        date: openDate,
        name: "Old Travel Card Wallet",
        group: "Archive",
        type: "Wallet",
        currency: "INR",
        value: 0,
      },
      {
        kind: "archive",
        id: "demo-ev-archive-legacy",
        date: shiftMonths(today, -3, 15),
        account: "demo-acct-legacy",
      },
      {
        kind: "link",
        id: "demo-ev-link-sal",
        date: linkedSalary.date,
        account: "demo-acct-savings",
        group: "incomes",
        sourceId: linkedSalary.id,
        value: salMinor,
        currency: "INR",
        refund: false,
        key: cashKey("incomes", linkedSalary.id),
      },
      {
        kind: "link",
        id: "demo-ev-link-groc",
        date: linkedGroc.date,
        account: "demo-acct-savings",
        group: "expenses",
        sourceId: linkedGroc.id,
        value: grocMinor,
        currency: "INR",
        refund: false,
        key: cashKey("expenses", linkedGroc.id),
      },
      {
        kind: "transfer",
        id: "demo-ev-xfer-inr",
        date: shiftMonths(today, -1, 18),
        account: "demo-acct-savings",
        to: "demo-acct-reserve",
        value: internalMoveMinor,
        received: internalMoveMinor,
        note: "Monthly emergency reserve transfer",
      },
      {
        kind: "transfer",
        id: "demo-ev-xfer-fx",
        date: fxDate,
        account: "demo-acct-savings",
        to: "demo-acct-usd",
        value: fxSentMinor,
        received: fxReceivedMinor,
        note: "USD ETF funding (demo FX rate)",
        fx: fxQuote,
      },
      {
        kind: "check",
        id: "demo-ev-check-savings",
        date: checkDate,
        account: "demo-acct-savings",
        value: checkBalanceMinor,
      },
      {
        kind: "budget",
        id: "demo-ev-budget-current",
        date: `${currentMonth}-01`,
        currency: "INR",
        value: 9500000, // ₹95,000.00 monthly limit
      },
      {
        kind: "template",
        id: "demo-tpl-fiber",
        date: openDate,
        currency: "INR",
        value: 119900,
        name: "Fiber Broadband",
        group: "expenses",
      },
      {
        kind: "template",
        id: "demo-tpl-transit",
        date: shiftDays(today, -28),
        currency: "INR",
        value: 45000,
        name: "Weekly Commute Pass",
        group: "expenses",
        weekly: true,
      },
    ],
  };

  const moneyPlan = {
    version: 1,
    categories,
    limits: [
      { categoryId: "cat-groceries", currency: "INR", month: currentMonth, limitMinor: 2200000, carryMinor: 250000 },
      { categoryId: "cat-housing", currency: "INR", month: currentMonth, limitMinor: 800000, carryMinor: 0 },
      { categoryId: "cat-transport", currency: "INR", month: currentMonth, limitMinor: 500000, carryMinor: 0 },
      { categoryId: "cat-travel", currency: "INR", month: currentMonth, limitMinor: 1000000, carryMinor: 150000 },
    ],
    rules: [
      { id: "rule-salary", pattern: "Salary", direction: "income", categoryId: "cat-salary", priority: 1, enabled: true },
      { id: "rule-groceries", pattern: "Groceries", direction: "expense", categoryId: "cat-groceries", priority: 2, enabled: true },
      { id: "rule-emi", pattern: "EMI", direction: "expense", categoryId: "cat-loans", priority: 3, enabled: true },
    ],
    skips: [],
    contributions: [
      { currency: "INR", assetId: "demo-asset-nifty", name: "Nifty 50 Index Fund (Direct)", amountMinor: 2500000 },
      { currency: "INR", assetId: "demo-asset-flexi", name: "Parag Parikh Flexi Cap (Sample)", amountMinor: 1500000 },
      { currency: "USD", assetId: "demo-asset-us-etf", name: "Total US Market ETF (Sample)", amountMinor: 50000 },
    ],
  };

  const goals = [
    {
      id: "demo-goal-emergency",
      name: "Emergency Fund (12 mo)",
      templateId: "emergency_fund",
      icon: "🛡️",
      currency: "INR",
      target: 600000,
      startingAmount: 220000,
      manualCurrent: 465000,
      current: 465000,
      trackBy: "savings",
      linkedAssetId: null,
      targetDate: shiftMonths(today, 9, 1),
      createdAt: `${openDate}T09:00:00.000Z`,
      savingsEvents: [
        { id: "demo-gc-1", currency: "INR", date: shiftMonths(today, -3, 2), amountMinor: 2500000, balanceMinor: 41500000 },
        { id: "demo-gc-2", currency: "INR", date: shiftMonths(today, -2, 2), amountMinor: 2500000, balanceMinor: 44000000 },
        { id: "demo-gc-3", currency: "INR", date: shiftMonths(today, -1, 2), amountMinor: 2500000, balanceMinor: 46500000 },
      ],
    },
    {
      id: "demo-goal-house",
      name: "Equity Corpus Milestone",
      templateId: "house",
      icon: "🏠",
      currency: "INR",
      target: 2000000,
      startingAmount: 900000,
      manualCurrent: 1200000,
      current: 1200000,
      trackBy: "asset",
      linkedAssetId: "demo-asset-nifty",
      targetDate: shiftMonths(today, 18, 1),
      createdAt: `${openDate}T09:00:00.000Z`,
    },
    {
      id: "demo-goal-travel",
      name: "Japan Autumn Trip",
      templateId: "vacation",
      icon: "✈️",
      currency: "INR",
      target: 250000,
      startingAmount: 60000,
      manualCurrent: 195000,
      current: 195000,
      trackBy: "manual",
      linkedAssetId: null,
      targetDate: shiftMonths(today, 8, 15),
      createdAt: `${openDate}T09:00:00.000Z`,
    },
    {
      id: "demo-goal-retire",
      name: "Financial Independence",
      templateId: "retirement",
      icon: "🏖️",
      currency: "INR",
      target: 25000000,
      startingAmount: 3500000,
      manualCurrent: 5619000,
      current: 5619000,
      trackBy: "manual",
      linkedAssetId: null,
      targetDate: shiftMonths(today, 180, 1),
      createdAt: `${openDate}T09:00:00.000Z`,
    },
  ];

  // 12 monthly snapshots leading up to current INR net worth
  const inrAssets = assets.filter(a => a.currency === "INR").reduce((sum, a) => sum + a.value, 0);
  const inrLiabilities = liabilities.filter(l => l.currency === "INR").reduce((sum, l) => sum + l.value, 0);
  const currentNetWorth = inrAssets - inrLiabilities;
  const snapshots = [];
  for (let i = 11; i >= 0; i--) {
    const snapDate = i === 0 ? shiftDays(today, -1) : shiftMonths(today, -i, 28);
    const ratioAssets = 0.79 + (11 - i) * (0.21 / 11) + (i % 3 === 1 ? -0.012 : 0);
    const snapAssets = i === 0 ? inrAssets : Math.round(inrAssets * Math.min(1, ratioAssets));
    const snapLiabilities = i === 0 ? inrLiabilities : Math.round(inrLiabilities + i * 24000);
    const net = snapAssets - snapLiabilities;
    snapshots.push({
      id: `demo-snap-${snapDate}`,
      date: snapDate,
      timestamp: `${snapDate}T18:30:00.000Z`,
      currency: "INR",
      value: net,
      excluded: 0,
      estimatedCount: 0,
      reviewCount: 0,
    });
  }
  // Ensure latest snapshot matches current net worth cleanly
  snapshots[snapshots.length - 1].value = currentNetWorth;

  return {
    phase: "app",
    assets,
    liabilities,
    incomes,
    expenses,
    goals,
    snapshots,
    allocationTargets: getDefaultTargets(),
    accountBook,
    moneyPlan,
  };
}
