import { createQuoteSession, refreshListings, refreshWindow, stockListing } from "./automaticQuotes";
import { valueWealth } from "./valuation";

const stock = Object.freeze({ id: "a", typeId: "stocks", source: "angelone", currency: "INR",
  symbol: "DEMO", exchange: "NSE", shares: "1.5", invested: 10, cmp: 12, value: 18 });
const listing = "NSE:DEMO";
const day = "2025-01-02";
const reply = { ok: true, json: async () => ({ symbol: "DEMO", exchange: "NSE", currency: "INR",
  datetime: day, close: "20.01" }) };
const quote = { code: listing, currency: "INR", price: "20.01", observation: {
  priceSource: "twelvedata", priceAsOf: day, priceUpdatedAt: day + "T08:00:00.000Z" } };
const prices = (item, started = 1) => ({ quotes: new Map([[listing, item]]), started });

test("automatic valuations preserve the immutable ledger and separate exchanges", () => {
  const other = { ...stock, exchange: "BSE" };
  const wealth = valueWealth([stock, other], [{ value: 5 }], "INR", day, prices({ quote }));
  expect(wealth).toMatchObject({ totalAssets: 48.02, cost: 20, gain: 28.02, netWorth: 43.02 });
  expect(wealth.holdings[0].record).toBe(stock);
  expect(wealth.holdings[0].note).toContain("08:00 UTC");
  expect(wealth.holdings[1].value).toBe(18);
  expect(valueWealth([stock], [], "INR", day).totalAssets).toBe(18);
});

test("partial failure retains the last quote or saved amount, and newer manual prices win", () => {
  const read = (row, item) => valueWealth([row], [], "INR", day, prices(item)).holdings[0];
  expect(read(stock, { quote, failed: true })).toMatchObject({ value: 30.02, review: true });
  expect(read(stock, { failed: true })).toMatchObject({ value: 18, review: true });
  expect(read(stock, { quote: { ...quote, currency: "USD" } }).value).toBe(18);
  expect(read({ ...stock, priceUpdatedAt: day, priceSource: "manual" }, { quote }).value).toBe(18);
  expect(stockListing({ ...stock, exchange: "" }, "INR")).toBe("");
  expect(stockListing({ ...stock, shares: 0 }, "INR")).toBe("");
});

test("requests share an in-flight lookup and refresh now bypasses only the cache", async () => {
  const request = jest.fn().mockResolvedValue(reply);
  const session = createQuoteSession("fixture", request);
  const lookup = force => session.lookup(listing, "INR", force);
  const [first, second] = await Promise.all([lookup(), lookup(true)]);
  expect(first).toBe(second);
  await lookup();
  expect(request).toHaveBeenCalledTimes(1);
  await lookup(true);
  expect(request).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(session)).not.toContain("fixture");
});

test("quota stops the batch and cancellation drops late responses", async () => {
  const request = jest.fn().mockResolvedValueOnce(reply).mockResolvedValue({ status: 429 });
  const session = createQuoteSession("fixture", request);
  const listings = new Map([[listing, "INR"], ["NSE:TWO", "INR"], ["NSE:THREE", "INR"]]);
  const publish = jest.fn();
  expect(await refreshListings(session, listings, () => false, publish, "force")).toMatch(/limit/);
  expect(publish.mock.calls.map(([code, result]) => [code, result?.price])).toEqual([
    [listing, "20.01"], ["NSE:TWO", undefined],
  ]);
  await expect(session.lookup(listing, "INR", true)).rejects.toMatchObject({ stop: true });
  expect(request).toHaveBeenCalledTimes(2);
  publish.mockClear();
  let cancelled = false;
  const work = refreshListings(session, listings, () => cancelled, publish, "resume");
  cancelled = true;
  await work;
  expect(publish).not.toHaveBeenCalled();
});

test("a rate-limited Indian holding gets the next scheduled lookup after cooldown", async () => {
  const request = jest.fn().mockResolvedValueOnce(reply).mockResolvedValueOnce({ status: 429 })
    .mockResolvedValue({ ok: true, json: async () => ({ ...await reply.json(), symbol: "TWO" }) });
  const session = createQuoteSession("fixture", request);
  const listings = new Map([[listing, "INR"], ["NSE:TWO", "INR"]]);
  const publish = jest.fn();
  const run = time => refreshListings(session, listings, () => false, publish, "timer", new Date(time));
  jest.useFakeTimers();
  try {
    await run("2025-01-02T10:00:00Z");
    jest.advanceTimersByTime(900000);
    await run("2025-01-02T10:15:00Z");
    expect(publish).toHaveBeenLastCalledWith("NSE:TWO", expect.objectContaining({ price: "20.01" }));
    expect(request).toHaveBeenCalledTimes(3);
  } finally {
    jest.useRealTimers();
  }
});

test("the session limits Indian timer checks independently without blocking manual refresh", async () => {
  const session = createQuoteSession("fixture", jest.fn());
  session.lookup = jest.fn().mockResolvedValue(quote);
  const run = (time, mode = "timer") => refreshListings(session, new Map([[listing, "INR"]]),
    () => false, jest.fn(), mode, new Date("2025-01-02T" + time + "Z"));
  await run("09:59");
  await run("10:00");
  await run("10:15");
  await run("10:30", "force");
  await run("11:00");
  expect(session.lookup.mock.calls.map(call => call[2])).toEqual([false, true, false]);
});

test.each([
  ["INR", "2025-01-02T03:44Z", false], ["INR", "2025-01-02T03:45Z", false],
  ["INR", "2025-01-02T10:00Z", true], ["INR", "2025-01-04T10:00Z", false],
  ["INR", "2025-01-02T13:00Z", false],
  ["USD", "2025-01-02T13:30Z", false], ["USD", "2025-07-02T13:30Z", true],
  ["USD", "2025-07-02T20:00Z", false],
])("market window %s at %s", (currency, now, expected) => {
  expect(refreshWindow(currency, new Date(now))).toBe(expected);
});
