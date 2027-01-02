import { buildDistribution } from "./distribution";

describe("buildDistribution", () => {
  test("groups expense rows by category using integer minor units and buckets excess into Other", () => {
    const categories = [
      { id: "food", name: "Food" },
      { id: "bills", name: "Bills" },
      { id: "travel", name: "Travel" },
      { id: "health", name: "Health" },
      { id: "books", name: "Books" },
    ];
    const rows = [
      { name: "Lunch", amount: 10.1, categoryId: "food" },
      { name: "Dinner", amount: 20.2, categoryId: "food" },
      { name: "Power", amount: 25, categoryId: "bills" },
      { name: "Train", amount: 15, categoryId: "travel" },
      { name: "Clinic", amount: 5, categoryId: "health" },
      { name: "Novel", amount: 4.7, categoryId: "books" },
      { name: "Self transfer", amount: 999, cashTreatment: "transfer", categoryId: "bills" },
    ];
    const result = buildDistribution(rows, { kind: "expense", categories, limit: 3 });
    expect(result).toEqual([
      { key: "Food", label: "Food", minor: 3030, value: 30.3 },
      { key: "Bills", label: "Bills", minor: 2500, value: 25 },
      { key: "Travel", label: "Travel", minor: 1500, value: 15 },
      { key: "__other__", label: "Other", minor: 970, value: 9.7 },
    ]);
  });

  test("groups income rows by incomeType label and skips transfers and refunds", () => {
    const rows = [
      { name: "ACME PAY", amount: 50000, incomeType: "salary" },
      { name: "Bonus", amount: 10000, incomeType: "salary" },
      { name: "Savings bank interest paid", amount: 2450, incomeType: "interest" },
      { name: "Cashback refund", amount: 500, cashTreatment: "refund" },
      { name: "Transfer in", amount: 9000, cashTreatment: "transfer" },
    ];
    const result = buildDistribution(rows, { kind: "income", limit: 3 });
    expect(result).toEqual([
      { key: "Salary", label: "Salary", minor: 6000000, value: 60000 },
      { key: "Interest", label: "Interest", minor: 245000, value: 2450 },
    ]);
  });

  test("returns [] if any included row has an invalid or non-positive amount", () => {
    expect(buildDistribution([
      { name: "Coffee", amount: 10 },
      { name: "Broken", amount: "bad" },
    ])).toEqual([]);
    expect(buildDistribution([
      { name: "Zero", amount: 0 },
    ])).toEqual([]);
  });

  test("uses readable shortened name when expense has no categoryId", () => {
    const result = buildDistribution([
      { name: "UPI payment to Swiggy", amount: 235 },
      { name: "Amazon Seller Services Pvt Ltd", amount: 899 },
    ], { kind: "expense", limit: 3 });
    expect(result.map(item => item.label)).toEqual(["Amazon", "Swiggy"]);
  });

  test("keeps manual displayName override for uncategorized labels", () => {
    const result = buildDistribution([
      { name: "NEFT/12345/ACME", displayName: "Rent", amount: 15000 },
    ], { kind: "expense", limit: 3 });
    expect(result).toEqual([{ key: "Rent", label: "Rent", minor: 1500000, value: 15000 }]);
  });
});
