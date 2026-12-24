import { equal } from "../../services/database/equal";
import { parsePaise } from "../../utils/amounts";
import { calendarDay, ledgerId } from "../accounts/identity";
import { Amount, decimal, minor, moneyFields, storedDecimal } from "./amounts";
import { localDay } from "./calendar";
import { priceFields } from "./prices";

function check(ok, message = "The trade history and holding need reconciliation.") {
  if (!ok) throw Error(message);
}

function positive(raw) {
  const amount = decimal(raw);
  check(amount?.gt(0), "Enter positive shares and a price with up to 18 decimal places.");
  return amount;
}

function validMinor(n) {
  return Number.isSafeInteger(n) && n >= 0 && parsePaise(n / 100) === n;
}

function opening(stock) {
  const quantity = decimal(stock.shares);
  const average = decimal(stock.avgPrice);
  const costMinor = minor(decimal(stock.invested)) || (quantity && average && minor(quantity.times(average)));
  check(quantity?.gt(0) && costMinor > 0 && decimal(stock.cmp)?.gt(0),
    "Edit the stock to enter its shares, purchase cost and market price before recording trades.");
  return { kind: "opening", currency: stock.currency || "INR", quantity: quantity.toFixed(), costMinor };
}

// Match oldest purchases first. Round cumulative cost sold from each lot, then
// take the difference. The last sale always consumes the remaining cent or paisa.
function sell(lots, quantity) {
  let left = quantity;
  let basis = 0;
  while (left.gt(0)) {
    const lot = lots[0];
    check(lot, "You cannot sell more shares than you hold.");
    const take = lot.remaining.lt(left) ? lot.remaining : left;
    lot.remaining = lot.remaining.minus(take);
    left = left.minus(take);
    const sold = lot.quantity.minus(lot.remaining);
    const used = sold.times(lot.cost).div(lot.quantity).toDecimalPlaces(0).toNumber();
    basis += used - lot.used;
    lot.used = used;
    if (lot.remaining.isZero()) lots.shift();
  }
  return basis;
}

function replay(rows, currency, today) {
  check(["INR", "USD"].includes(currency) && Array.isArray(rows) && rows.length > 0);
  const ids = new Set();
  const lots = [];
  let shares = new Amount(0);
  let cost = 0;
  let realized = 0;
  let lastDate = "";
  const activity = rows.map((row, index) => {
    const { kind, id, date, price, grossMinor, feeMinor, costMinor } = row;
    const quantity = positive(row.quantity);
    check(row.currency === currency && row.quantity === quantity.toFixed());
    let basis, gain = null;
    if (kind === "opening") {
      check(index === 0 && Object.keys(row).length === 4 && validMinor(costMinor) && costMinor > 0);
      basis = costMinor;
    } else {
      check(Object.keys(row).length === 8 && ledgerId(id) && !ids.has(id) && ["buy", "sell"].includes(kind));
      check(calendarDay(date) && date >= lastDate && date <= today,
        "Choose a trade date from the last recorded trade through today.");
      ids.add(id);
      lastDate = date;
      const unit = positive(price);
      check(price === unit.toFixed() && grossMinor > 0 && grossMinor === minor(quantity.times(unit)) &&
        validMinor(feeMinor), "Check the trade total and fees. Use up to two decimal places for fees.");
      if (kind === "buy") basis = grossMinor + feeMinor;
      else {
        basis = sell(lots, quantity);
        gain = grossMinor - feeMinor - basis;
        realized += gain;
      }
    }
    if (kind === "sell") {
      shares = shares.minus(quantity);
      cost -= basis;
    } else {
      lots.push({ quantity, remaining: quantity, cost: basis, used: 0 });
      shares = shares.plus(quantity);
      cost += basis;
    }
    check(validMinor(cost) && Number.isSafeInteger(realized) && shares.lt("1e18"),
      "The resulting balance is outside the supported range.");
    return { ...row, basis, gain };
  });
  return { shares, cost, realized, lastDate, activity };
}

// The backup format rejects unsafe JSON integers even when exactly representable.
function stockDecimal(amount) {
  const value = storedDecimal(amount);
  return Number.isInteger(value) && !Number.isSafeInteger(value) ? amount.toFixed() : value;
}

function fields(state, cmp) {
  const { shares, cost } = state;
  const value = minor(shares.times(positive(cmp)));
  check(value !== null, "Market value is outside the supported range.");
  const average = shares.gt(0) ? new Amount(cost).div(100).div(shares).toDecimalPlaces(18) : null;
  check(!average || average.lt("1e18"), "Average cost is outside the supported range.");
  const result = { shares: stockDecimal(shares), avgPrice: average ? stockDecimal(average) : null,
    realizedMinor: state.realized, ...moneyFields(value, cost) };
  if (Math.abs(result.pnlPct) > Number.MAX_SAFE_INTEGER) result.pnlPct = null;
  return result;
}

export function stockHistory(stock, today = localDay()) {
  check(stock.typeId === "stocks");
  if (stock.trades === undefined) return replay([opening(stock)], stock.currency || "INR", today);
  const state = replay(stock.trades, stock.currency, today);
  check(state.lastDate);
  for (const [key, value] of Object.entries(fields(state, stock.cmp))) check(stock[key] === value);
  return state;
}

export function repriceStock(stock, price) {
  const state = stockHistory(stock);
  const cmp = stockDecimal(positive(price));
  return { ...stock, cmp, ...fields(state, cmp), ...priceFields(stock, cmp) };
}

export function recordTrade(stock, input, today = localDay()) {
  const { kind, date, id, currency } = input;
  check(calendarDay(today) && ["buy", "sell"].includes(kind) && (stock || kind === "buy"));
  const quantity = positive(input.quantity);
  const price = positive(input.price);
  const trade = { id, kind, date, currency, quantity: quantity.toFixed(), price: price.toFixed(),
    grossMinor: minor(quantity.times(price)), feeMinor: parsePaise(input.fee === "" ? "0" : input.fee ?? "0") };
  if (stock) {
    stockHistory(stock, today);
    const prior = stock.trades?.find(row => row.id === id);
    if (prior) {
      check(equal(prior, trade), "This trade ID already exists with different details.");
      return stock;
    }
  }
  const rows = stock ? stock.trades ?? [opening(stock)] : [];
  const trades = [...rows, trade];
  const state = replay(trades, currency, today);
  const original = stock || { typeId: "stocks", id: "stock-" + id, name: input.name,
    cmp: stockDecimal(price), priceSource: "trade", priceAsOf: date };
  return { ...original, currency, trades, ...fields(state, original.cmp) };
}
