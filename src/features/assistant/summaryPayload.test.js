import { buildAssistantSummary, roundAggregate, roundPercent } from "./summaryPayload";

describe("summaryPayload privacy and rounding", () => {
  test("rounds INR and USD aggregates and percentages deterministically", () => {
    expect(roundAggregate(123456.78, "INR")).toBe(123000);
    expect(roundAggregate(4321, "INR")).toBe(4300);
    expect(roundAggregate(452, "INR")).toBe(450);
    expect(roundAggregate(2345, "USD")).toBe(2300);
    expect(roundAggregate(456, "USD")).toBe(460);
    expect(roundAggregate(null, "INR")).toBeNull();
    expect(roundPercent(25, 100)).toBe(25);
    expect(roundPercent(1, 3)).toBe(33.3);
    expect(roundPercent(10, 0)).toBeNull();
  });

  test("strips all names, tickers, account numbers, notes, emails, and transaction details", () => {
    const payload = buildAssistantSummary({
      wealth: {
        currency: "INR",
        totalAssets: 154321.45,
        totalLiabilities: 31234.56,
        netWorth: 123086.89,
        assets: [
          {
            id: "secret-id-1",
            name: "SECRET_HOLDING_INFOSYS",
            symbol: "INFY",
            quoteListing: "NSE:INFY",
            accountNumber: "999988887777",
            note: "PRIVATE_NOTE_DO_NOT_SEND",
            typeId: "stocks",
            currency: "INR",
            amountMinor: 10045678,
          },
          {
            name: "SECRET_FD_HDFC",
            typeId: "fd",
            currency: "INR",
            amountMinor: 5386467,
          },
        ],
        holdings: [
          { id: "secret-id-1", name: "SECRET_HOLDING_INFOSYS", currency: "INR", value: 100456.78 },
          { id: "secret-usd", name: "APPLE_PRIVATE", currency: "USD", value: 1200 },
        ],
        liabilities: [{ name: "SECRET_HOME_LOAN_BANK", principal: 31234.56 }],
      },
      cash: {
        currency: "INR",
        incomes: [{ name: "ACME_SALARY_PAYROLL", amount: 85432.12, date: "2026-12-01", notes: "CONFIDENTIAL" }],
        expenses: [{ name: "LANDLORD_NAME_RENT", amount: 25123.45, date: "2026-12-02", notes: "ACCT_1234" }],
      },
      goals: [{ name: "SECRET_HOUSE_GOAL", target: 200000, current: 50000 }],
      allocation: { draft: { stocks: 60, fixed_income: 40 } },
    });

    const serialized = JSON.stringify(payload);
    for (const forbidden of [
      "SECRET_HOLDING_INFOSYS",
      "INFY",
      "999988887777",
      "PRIVATE_NOTE_DO_NOT_SEND",
      "SECRET_FD_HDFC",
      "APPLE_PRIVATE",
      "SECRET_HOME_LOAN_BANK",
      "ACME_SALARY_PAYROLL",
      "CONFIDENTIAL",
      "LANDLORD_NAME_RENT",
      "ACCT_1234",
      "SECRET_HOUSE_GOAL",
      "2026-12-01",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }

    expect(payload).toMatchObject({
      scope: "aggregate_only_no_pii",
      currency: "INR",
      roundedNetWorth: 123000,
      roundedTotalAssets: 154000,
      roundedTotalLiabilities: 31000,
      debtToAssetPercent: 20.2,
      holdingCount: 2,
      usdHoldingsCount: 1,
      liabilityCount: 1,
      allocation: [
        { assetClass: "stocks", roundedTotal: 100000, sharePercent: 65.1, targetPercent: 60 },
        { assetClass: "fixed_income", roundedTotal: 54000, sharePercent: 34.9, targetPercent: 40 },
      ],
      cashFlow: {
        currency: "INR",
        roundedIncome: 85000,
        roundedExpenses: 25000,
        roundedNet: 60000,
        savingsRatePercent: 70.6,
      },
      goals: {
        count: 1,
        trackedCount: 1,
        aggregateProgressPercent: 25,
      },
    });
  });

  test("excludes all Gmail-derived records from AI totals, counts, and holdings", () => {
    const payload = buildAssistantSummary({
      wealth: {
        currency: "INR",
        totalAssets: 500000,
        totalLiabilities: 120000,
        netWorth: 380000,
        assets: [
          { id: "manual-1", typeId: "stocks", currency: "INR", amountMinor: 10000000 },
          { id: "gmail-1", source: "gmail", typeId: "cash", currency: "INR", amountMinor: 40000000 },
        ],
        holdings: [
          { id: "manual-1", currency: "INR", value: 100000 },
          { id: "gmail-usd", source: "gmail", currency: "USD", value: 5000 },
        ],
        liabilities: [
          { id: "loan-1", amountMinor: 2000000 },
          { id: "card-gmail", sourceMeta: { kind: "gmail_statement" }, amountMinor: 10000000 },
        ],
      },
      cash: {
        currency: "INR",
        incomes: [
          { id: "inc-manual", name: "Manual Salary", amount: "50000.00" },
          { id: "inc-gmail", source: "gmail", name: "Gmail Refund", amount: "99000.00" },
        ],
        expenses: [
          { id: "exp-manual", name: "Manual Rent", amount: "20000.00" },
          { id: "exp-gmail-1", source: "gmail", name: "HDFC Alert", amount: "15000.00" },
          { id: "exp-gmail-2", statement: { source: "gmail" }, name: "ICICI Statement", amount: "8000.00" },
        ],
      },
      goals: [],
      allocation: { draft: {} },
    });

    expect(payload.holdingCount).toBe(1);
    expect(payload.usdHoldingsCount).toBe(0);
    expect(payload.liabilityCount).toBe(1);
    expect(payload.roundedTotalAssets).toBe(100000);
    expect(payload.roundedTotalLiabilities).toBe(20000);
    expect(payload.roundedNetWorth).toBe(80000);
    expect(payload.cashFlow).toEqual({
      currency: "INR",
      roundedIncome: 50000,
      roundedExpenses: 20000,
      roundedNet: 30000,
      savingsRatePercent: 60,
    });
  });
});
