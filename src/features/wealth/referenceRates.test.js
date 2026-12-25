import { rateOnOrBefore, referenceProvider } from "./referenceRates";

const today = "2025-01-05";
const quote = { base: "USD", quote: "INR", date: "2025-01-03", rate: 85.123 };
const response = data => ({ ok: true, json: async () => data });

test("fixed public requests omit credentials, refresh on demand and separate latest from history", async () => {
  const request = jest.fn().mockResolvedValueOnce(response(quote))
    .mockResolvedValueOnce(response([quote])).mockResolvedValue(response({ ...quote, rate: 86 }));
  const rates = referenceProvider(request);
  const latest = await rates(today);
  expect(latest).toMatchObject({ rate: "85.123", date: quote.date, automatic: true });
  expect(await rates(today)).toBe(latest);
  const history = await rates(today, { history: true });
  expect(rateOnOrBefore(history, today)).toEqual({ date: today, asOf: quote.date, rate: "85.123" });
  expect(await rates(today, { history: true })).toBe(history);
  expect(request.mock.calls.map(call => call[0])).toEqual([
    "https://api.frankfurter.dev/v2/providers/ecb/rate/usd/inr",
    "https://api.frankfurter.dev/v2/providers/ecb/rates?base=USD&quotes=INR&from=1999-01-01",
  ]);
  expect(request.mock.calls[0][1]).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" });
  expect((await rates(today, { refresh: true })).rate).toBe("86");
  await rates("2025-01-06");
  expect(request).toHaveBeenCalledTimes(4);
});

test.each([{ base: "EUR" }, { quote: "USD" }, { rate: 0 }, { rate: -1 }, { rate: "85" },
  { rate: Infinity }, { date: "2025-01-06" }, { date: "2024-12-28" }, { date: "2024-02-30" }])(
  "rejects wrong, invalid or stale latest rates %j", async fields => {
    const rates = referenceProvider(async () => response({ ...quote, ...fields }));
    await expect(rates(today)).rejects.toThrow();
  });

test("missing, duplicate and failed responses do not populate the cache", async () => {
  const request = jest.fn().mockResolvedValueOnce({ ok: false, status: 429 })
    .mockResolvedValueOnce(response([])).mockResolvedValueOnce(response([quote, quote]))
    .mockResolvedValueOnce(response([quote]));
  const rates = referenceProvider(request);
  const history = () => rates(today, { history: true });
  for (let i = 0; i < 3; i++) await expect(history()).rejects.toThrow();
  const data = await history();
  expect(rateOnOrBefore(data, "2025-01-02")).toBeNull();
  expect(rateOnOrBefore(data, "2025-01-10").asOf).toBe(quote.date);
  expect(rateOnOrBefore(data, "2025-01-11")).toBeNull();
});
