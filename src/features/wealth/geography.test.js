import { exposure } from "./geography";

const stock = { id: 0, name: "Holding", typeId: "stocks", currency: "USD", amountMinor: 7500 };
const data = [stock, { ...stock, id: "0", typeId: "cash", amountMinor: 2500 },
  { ...stock, id: 1, currency: "INR" }];

test("geography only uses explicit choices and keeps unknown value in the denominator", () => {
  const choices = new Map([[0, "Asia"]]);
  expect(exposure(data, "USD", "all", choices)).toMatchObject({
    totalLabel: "USD 100.00", unassignedShareLabel: "25.0%",
    regions: [{ id: "Asia", percent: 75 }, { unknown: true, percent: 25 }],
  });
  expect(exposure(data, "USD", "equity", choices).regions).toEqual([
    expect.objectContaining({ id: "Asia", percent: 100 }),
  ]);
  expect(exposure([stock, stock], "USD", "all", choices).unassignedShareLabel).toBe("100.0%");
  expect(exposure(data, "USD", "all", new Map()).regions[0].unknown).toBe(true);
});

test("no misleading weights for missing, overflowing or zero values", () => {
  for (const amountMinor of [null, -1, Number.MAX_SAFE_INTEGER]) {
    expect(exposure([{ ...stock, amountMinor }, data[1]], "USD", "all", new Map()).state).toBe("error");
  }
  expect(exposure([{ ...stock, amountMinor: 0 }], "USD", "all", new Map()).regions[0].percent).toBeUndefined();
});
