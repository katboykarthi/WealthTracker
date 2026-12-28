import { act } from "react";
import { createRoot } from "react-dom/client";
import { QuoteContext, useStockSession } from "./useStockSession";
import { AutomaticPrices, useStockPrefill } from "./AutomaticPrices";

const mockConsent = jest.fn(() => null);
jest.mock("../../workflow-ui/pricing-recovery/AutoPriceConsentCard", () => ({
  AutoPriceConsentCard: props => mockConsent(props),
}));

const originalFetch = global.fetch;
const assets = [{ typeId: "stocks", shares: 2, exchange: "NSE", symbol: "DEMO" }];
const listing = "NSE:DEMO";
const reply = { ok: true, json: async () => ({ exchange: "NSE", symbol: "DEMO",
  currency: "INR", close: "15.75", datetime: "2025-01-02" }) };
let root, settings, input, setPrice;
function Form({ code }) {
  input = useStockPrefill(code, "INR", setPrice);
  return null;
}
function Harness({ owner, code, rows }) {
  settings = useStockSession(owner, rows, "INR");
  return <QuoteContext.Provider value={settings}><Form code={code} /></QuoteContext.Provider>;
}
const empty = [];
const render = (owner, code = "", rows = empty) =>
  act(async () => root.render(<Harness owner={owner} code={code} rows={rows} />));

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  global.fetch = jest.fn().mockResolvedValue(reply);
  jest.useFakeTimers().setSystemTime(new Date("2025-01-02T10:00:00Z"));
  root = createRoot(document.createElement("div"));
  setPrice = jest.fn();
});

afterEach(() => {
  act(() => root.unmount());
  global.fetch = originalFetch;
  jest.useRealTimers();
});

test("an existing listing does not access pause state or fetch before opt-in", () => {
  act(() => root.render(<QuoteContext.Provider value={{ session: null }}>
    <AutomaticPrices holdings={assets} currency="INR" />
  </QuoteContext.Provider>));
  expect(mockConsent).toHaveBeenCalledWith(expect.objectContaining({
    sessionActive: false, status: "off", listings: [], missingListingsCount: 0,
  }));
  expect(fetch).not.toHaveBeenCalled();
});

test("consent is scoped to one owner and foreground refresh respects pauses", async () => {
  await render("one", "", assets);
  expect(fetch).not.toHaveBeenCalled();
  await act(async () => settings.enable("fixture"));
  expect(settings.prices.quotes.get(listing).quote.price).toBe("15.75");
  await act(async () => jest.advanceTimersByTimeAsync(900000));
  expect(fetch).toHaveBeenCalledTimes(2);
  await act(async () => jest.advanceTimersByTimeAsync(900000));
  expect(fetch).toHaveBeenCalledTimes(2);
  await act(async () => jest.advanceTimersByTimeAsync(2700000));
  expect(fetch).toHaveBeenCalledTimes(3);
  await act(async () => settings.toggle(listing));
  expect(settings.prices.quotes.size).toBe(0);
  await act(async () => jest.advanceTimersByTimeAsync(3600000));
  expect(fetch).toHaveBeenCalledTimes(3);
  await render("two", "", assets);
  expect(settings.session).toBeNull();
  expect(settings.prices).toBeNull();
  await render("one", "", assets);
  expect(settings.session).toBeNull();
});

test.each(["manual", "different listing", "disable"])("late lookup after %s never fills the form", async reason => {
  let finish;
  fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await render("one", listing);
  await act(async () => settings.enable("fixture"));
  await act(async () => jest.advanceTimersByTimeAsync(650));
  expect(fetch).toHaveBeenCalledTimes(1);
  if (reason === "manual") {
    act(() => input.change("20"));

  } else if (reason === "disable") {
    act(() => settings.disable());

  } else await render("one", "BSE:DEMO");
  await act(async () => finish(reply));
  expect(fetch.mock.calls[0][1].signal.aborted).toBe(reason === "disable");
  expect(setPrice.mock.calls).toEqual(reason === "manual" ? [["20", undefined]] : []);
});

test("retry fills the same new stock after a transient failure", async () => {
  fetch.mockRejectedValueOnce(new Error("offline"));
  await render("one", listing);
  await act(async () => settings.enable("fixture"));
  await act(async () => jest.advanceTimersByTimeAsync(650));
  expect(setPrice).not.toHaveBeenCalled();
  act(() => input.retry());
  await act(async () => jest.advanceTimersByTimeAsync(650));
  expect(setPrice).toHaveBeenCalledWith("15.75", expect.objectContaining({ quoteListing: listing }));
  expect(input.retry).toBeNull();
});
