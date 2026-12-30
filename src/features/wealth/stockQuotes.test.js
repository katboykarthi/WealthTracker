import { exchangeDay, listingFor, quoteTiming, stockProvider, validListing } from "./stockQuotes";
import * as calendar from "./calendar";
import { savedPriceInfo, updatePrice } from "./priceUpdates";
import { priceInfo } from "./prices";
import { valueWealth } from "./valuation";
import { recordTrade } from "./trades";

const example = { symbol: "TEST", exchange: "NASDAQ", currency: "USD", datetime: "2024-05-01", close: "12.345" };
const reply = data => ({ ok: true, json: async () => ({ ...example, ...data }) });
const key = "fixture-only";
afterEach(() => jest.useRealTimers());

test("only the instrument leaves with the key header, and reviewed quotes preserve cost and trades", async () => {
  const stock = recordTrade(null, { ...example, symbol: undefined, id: "buy", kind: "buy", name: "Private",
    price: "10", date: "2024-04-30", quantity: "2", fee: "0.50" });
  const row = valueWealth([stock], [], "USD").assets[0];
  const request = jest.fn().mockResolvedValue(reply({ unexpected: key }));
  const provider = stockProvider(request);
  const quote = await provider("NASDAQ:TEST", "USD", key);
  expect(request).toHaveBeenCalledWith("https://api.twelvedata.com/quote?symbol=TEST&exchange=NASDAQ",
    expect.objectContaining({ headers: { Authorization: "apikey " + key }, cache: "no-store",
      credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" }));
  expect(await provider("NASDAQ:TEST", "USD", key)).toBe(quote);
  expect(request).toHaveBeenCalledTimes(1);
  const result = updatePrice(row, quote);
  expect(result).toMatchObject({ value: 24.69, invested: 20.5, trades: stock.trades, priceAsOf: example.datetime });
  expect(listingFor(result)).toBe("NASDAQ:TEST");
  expect(priceInfo(result, example.datetime).text).toContain("Twelve Data · NASDAQ:TEST");
  expect(priceInfo(result, example.datetime).text).toContain("may be delayed");
  expect(priceInfo({ ...result, quoteListing: "NSE:INFY" }, example.datetime).text).toContain("end of day");
  expect(priceInfo({ typeId: "mutual_funds", priceSource: "mfapi", priceAsOf: example.datetime }, example.datetime).text)
    .toContain("Fund NAV (mfapi.in · daily)");
  expect(JSON.stringify(result)).not.toContain(key);
  expect(() => updatePrice({ ...row, currency: "INR" }, quote)).toThrow();
  expect(() => updatePrice(row, { ...quote, observation: { ...quote.observation, priceAsOf: "2024-04-29" } })).toThrow();
});

test("distinguishes quote and fetch times and rejects out-of-order same-day refreshes", async () => {
  const epoch = Date.parse(example.datetime + "T13:31:00Z") / 1000;
  const request = jest.fn().mockResolvedValueOnce(reply({ last_quote_at: epoch }))
    .mockResolvedValueOnce(reply({ last_quote_at: epoch - 60 })).mockResolvedValue(reply({}));
  const provider = stockProvider(request);
  const get = force => provider("NASDAQ:TEST", "USD", key, undefined, force);
  const first = await get(false);
  expect(quoteTiming(first)).toContain("13:31 UTC");
  expect(first.observation.quotedAt).toBeUndefined();
  await expect(get(true)).rejects.toThrow(/Older/);
  await expect(get(true)).rejects.toThrow(/undated/);
  expect(await get(false)).toBe(first);
  const foreignDay = await stockProvider(async () => reply({ last_quote_at: epoch - 86400 }))("NASDAQ:TEST", "USD", key);
  expect(quoteTiming(foreignDay)).toBe("may be delayed");
  expect(quoteTiming({ currency: "INR" })).toBe("end of day");
});

test("validates quote dates against the exchange timezone rather than device date", async () => {
  const now = new Date("2025-01-02T04:00:00Z");
  jest.useFakeTimers().setSystemTime(now);
  expect(exchangeDay("INR", now)).toBe("2025-01-02");
  expect(exchangeDay("USD", now)).toBe("2025-01-01");
  const stock = { id: "s", name: "Demo", typeId: "stocks", currency: "INR", exchange: "NSE", symbol: "DEMO", shares: 2, cmp: 10, value: 20 };
  const quote = await stockProvider(async () => reply({ exchange: "NSE", symbol: "DEMO", currency: "INR", datetime: "2025-01-02", close: "15.75" }))("NSE:DEMO", "INR", key);
  expect(updatePrice({ ...stock, record: stock, costMinor: null }, quote, now)).toMatchObject({ priceAsOf: "2025-01-02", value: 31.5 });
  const marked = valueWealth([stock], [], "INR", "2025-01-01", { started: now.getTime(), quotes: new Map([["NSE:DEMO", { quote }]]) }).assets[0];
  expect(marked.note).toContain("2025-01-02 · end of day");
});

test("an older US quote cannot displace a later local price after a session restart", () => {
  // Pin the device calendar independently of the timezone running Jest.
  const now = new Date("2026-12-25T20:30:00Z");
  jest.useFakeTimers().setSystemTime(now);
  jest.spyOn(calendar, "localDay").mockReturnValue("2026-12-26");
  try {
    const stock = { typeId: "stocks", exchange: "NASDAQ", symbol: "TEST", currency: "USD",
      shares: 2, cmp: 100, value: 200, priceSource: "manual", priceAsOf: "2026-12-26",
      priceUpdatedAt: "2026-12-25T20:15:00.000Z" };
    const quote = { code: "NASDAQ:TEST", price: "90", currency: "USD", observation: {
      priceSource: "twelvedata", priceAsOf: "2026-12-24", priceUpdatedAt: now.toISOString() } };
    expect(exchangeDay("USD", now)).toBe("2026-12-25");
    expect(savedPriceInfo(stock, "USD", now).day).toBe("2026-12-26");
    expect(() => updatePrice({ ...stock, record: stock }, quote, now)).toThrow(/newer/);
    const prices = { started: now.getTime(), quotes: new Map([[quote.code, { quote }]]) };
    const marked = valueWealth([stock], [], "USD", "2026-12-26", prices).assets[0];
    expect(marked).toMatchObject({ value: 200, cmp: 100, review: true });
    expect(marked.note).toMatch(/Quote not applied/);
  } finally {
    jest.restoreAllMocks();
  }
});

test("same-day quotes use the provider observation time, not the later fetch time", () => {
  const now = new Date("2025-02-05T18:00:00Z");
  const stock = { typeId: "stocks", currency: "USD", shares: 2, priceSource: "manual",
    priceAsOf: "2025-02-05", priceUpdatedAt: "2025-02-05T17:15:00Z" };
  const quote = { currency: "USD", price: "15", code: "NASDAQ:TEST", quotedAt: "2025-02-05T17:14:00Z",
    observation: { priceSource: "twelvedata", priceAsOf: "2025-02-05", priceUpdatedAt: now.toISOString() } };
  const row = { ...stock, record: stock, costMinor: null };
  expect(() => updatePrice(row, quote, now)).toThrow(/newer/);
  expect(updatePrice(row, { ...quote, quotedAt: "2025-02-05T17:16:00Z" }, now).value).toBe(30);
});

test("Indian symbols are encoded and never guessed from holding names", async () => {
  const data = { symbol: "M&M", exchange: "NSE", currency: "INR" };
  expect(listingFor({ name: "M&M", currency: "INR" })).toBe("");
  expect(listingFor(data)).toBe("NSE:M&M");
  expect(validListing("NYSE:M&M", "INR")).toBe(false);
  expect(validListing("BSE:500001", "INR")).toBe(true);
  const request = jest.fn().mockResolvedValue(reply(data));
  expect((await stockProvider(request)("NSE:M&M", "INR", key)).price).toBe("12.345");
  expect(request.mock.calls[0][0]).toContain("symbol=M%26M&exchange=NSE");
});

test.each([{ symbol: "OTHER" }, { currency: "INR" }, { exchange: "NYSE" }, { close: "0" }, { close: "nan" },
  { datetime: "2024-04-31" }, { datetime: "2999-01-01" }, { status: "error", code: 403 }])(
  "bad or mismatched quote fails closed %j", async fields => {
    const provider = stockProvider(async () => reply(fields));
    await expect(provider("NASDAQ:TEST", "USD", key)).rejects.toThrow();
  });

test("reject invalid requests locally and stop on throttling or an invalid key", async () => {
  jest.useFakeTimers();
  const request = jest.fn().mockResolvedValueOnce(reply({ code: 429 })).mockResolvedValue({ status: 401 });
  const provider = stockProvider(request);
  await expect(provider("NASDAQ:TEST", "USD", "")).rejects.toThrow();
  await expect(provider("NASDAQ:../TEST", "USD", key)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  await expect(provider("NASDAQ:TEST", "USD", key)).rejects.toMatchObject({ stop: true });
  await expect(provider("NASDAQ:OTHER", "USD", key)).rejects.toThrow(/limit/);
  expect(request).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(60000);
  await expect(provider("NASDAQ:OTHER", "USD", key)).rejects.toThrow(/key/);
});
