import { getCachedPrice, setCachedPrice } from "./priceService";

afterEach(() => {
  sessionStorage.clear();
  jest.useRealTimers();
});

test("cached decimal prices retain precision and expire without crossing units", () => {
  jest.useFakeTimers();
  const price = "1000.111111111111111111";
  const now = Date.now();
  setCachedPrice("gold", "GRAM", price);
  expect(getCachedPrice("GOLD", "GRAM")).toEqual({ price, updatedAt: new Date(now) });
  expect(getCachedPrice("GOLD", "COMMODITY")).toBeNull();
  jest.setSystemTime(now + 15 * 60 * 1000 + 1);
  expect(getCachedPrice("GOLD", "GRAM")).toBeNull();
});

test.each([true, [12], "NaN", "0", -3])("the cache rejects an invalid quote %j", price => {
  setCachedPrice("sample", "NSE", price);
  expect(getCachedPrice("sample", "NSE")).toBeNull();
});
