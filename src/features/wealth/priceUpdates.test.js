import { fundCode, fundProvider, priceCandidates, updatePrice } from "./priceUpdates";
import { valueWealth } from "./valuation";
import { importPatch } from "../imports/patch";

const day = "2025-02-28";
const now = new Date(2025, 1, 28);
const fund = { id: "f", name: "Private", currency: "INR", typeId: "mutual_funds", schemeCode: "123",
  units: "2.5", cmp: 10, invested: 20.05, value: 25, priceSource: "manual", priceAsOf: "2025-02-27" };
const row = valueWealth([fund], [], "INR", day).assets[0];
const reply = (code = 123, nav = "11.11", date = "28-02-2025") => ({
  ok: true, json: async () => ({ meta: { scheme_code: code }, data: [{ nav, date }] }),
});
afterEach(() => jest.useRealTimers());

test("only scheme codes leave the browser, and the provider caches dated quotes for 15 minutes", async () => {
  jest.useFakeTimers().setSystemTime(now);
  const request = jest.fn().mockResolvedValue(reply());
  const provider = fundProvider(request);
  const quote = await provider(fundCode(row));
  expect(request).toHaveBeenCalledWith("https://api.mfapi.in/mf/123/latest",
    expect.objectContaining({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" }));
  expect(await provider("123")).toBe(quote);
  expect(request).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(900000);
  await provider("123");
  expect(request).toHaveBeenCalledTimes(2);
  const updated = updatePrice(row, quote, now);
  expect(updated).toMatchObject({ priceAsOf: day, priceSource: "mfapi", cmp: 11.11, invested: 20.05,
    value: 27.78, pnl: 7.73, units: "2.5" });
  const batch = { changes: new Map([[fund, updated]]), additions: [] };
  expect(importPatch({ assets: [fund] }, batch)).toEqual({ assets: [updated] });
  expect(() => importPatch({ assets: [{ ...fund }] }, batch)).toThrow();
  expect(fund.value).toBe(25);
});

test("the provider stops at a rate limit and retries only after cooldown", async () => {
  jest.useFakeTimers().setSystemTime(now);
  const request = jest.fn().mockResolvedValueOnce({ status: 429 }).mockResolvedValue(reply());
  const provider = fundProvider(request);
  await expect(provider("123")).rejects.toMatchObject({ limited: true });
  await expect(provider("456")).rejects.toMatchObject({ limited: true });
  expect(request).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(60000);
  expect((await provider("123")).price).toBe("11.11");
});

test("currency, identity, provider, bad data and older observations cannot overwrite a quote", async () => {
  const usd = { ...row, currency: "USD" };
  expect(fundCode(usd)).toBeNull();
  expect(fundCode({ ...row, schemeCode: "../private" })).toBeNull();
  expect(priceCandidates([row, { typeId: "stocks", currency: "USD", shares: 0 }])).toEqual([row]);
  for (const invalid of [reply(456), reply(123, "0"), reply(123, "1", "29-02-2025"),
    reply(123, "1", "01-01-2999"), { ok: false }]) {
    await expect(fundProvider(async () => invalid)("123")).rejects.toThrow();
  }
  const older = await fundProvider(async () => reply(123, "11", "01-01-2025"))("123");
  expect(() => updatePrice(row, older, now)).toThrow(/newer/);
  expect(() => updatePrice(usd, older, now)).toThrow(/currency/);
  expect(() => updatePrice(row, { price: "-1" }, now)).toThrow();
  expect(updatePrice(row, { price: "10" }, now)).toMatchObject({ priceAsOf: day, priceSource: "manual", value: 25 });
});
