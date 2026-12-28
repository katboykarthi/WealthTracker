import { equal } from "../../services/database/equal";
import { parsePaise } from "../../utils/amounts";
import { calendarDay, ledgerId } from "../accounts/identity";
import { brokerKey, normalized, validBroker } from "../imports/brokerIdentity";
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

const originalFields = ["currency", "shares", "avgPrice", "value", "invested", "pnl", "pnlPct", "cmp"];

function checkOriginal(original, row) {
  for (const [key, value] of Object.entries(original)) {
    check(originalFields.includes(key));
    if (key === "currency") check(value === row.currency);
    else if (key === "pnl" || key === "pnlPct") check(value === null || Number.isFinite(value));
    else check((value === null && ["avgPrice", "invested"].includes(key)) || decimal(value));
  }
  const start = opening(original);
  check(start.currency === row.currency && row.quantity === start.quantity && row.costMinor === start.costMinor &&
    minor(decimal(original.value)) !== null);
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

export const isAction = kind => kind === "split" || kind === "bonus";

function applyAction(row, shares, lots) {
  const { kind, count, per, market } = row;
  const ratio = n => typeof n === "string" && /^[1-9]\d{0,8}$/.test(n);
  const cash = Object.hasOwn(row, "cashMinor");
  check(Object.keys(row).length === (cash ? 9 : 7) && positive(market).toFixed() === market);
  if (cash) {
    check(validMinor(row.cashMinor) && row.cashMinor > 0, "Enter positive net proceeds with up to two decimal places.");
    check(row.settledFrom === shares.toFixed(), "An earlier edit changed the shares used for a fractional settlement.");
  }
  check(shares.gt(0), "This action requires an open position.");
  check(ratio(count) && ratio(per) && (kind !== "split" || count !== per),
    "Use positive whole numbers up to 9 digits. A split must change the share count.");
  function divide(numerator) {
    const result = numerator.div(per);
    check(result.decimalPlaces() <= 18 && result.times(per).eq(numerator),
      "A remaining lot would need more than 18 decimal places. Check the ratio and any cash settlement.");
    return result;
  }
  // Work in numerator units until the fraction has been removed. This also
  // handles non-terminating entitlements such as one third without rounding.
  const total = shares.times(count);
  const whole = total.div(per).toDecimalPlaces(0, Amount.ROUND_DOWN);
  const fraction = total.minus(whole.times(per));
  if (cash) check(fraction.gt(0), "This action has no fractional share to settle.");
  const quantity = cash ? whole : divide(total);
  const settlement = cash ? { fraction: fraction.toFixed() + " / " + per, basis: 0 } : {};
  if (kind === "bonus") {
    if (quantity.gt(0)) lots.push({ quantity, remaining: quantity, cost: 0, used: 0 });
    return { ...settlement, shares: shares.plus(quantity) };
  }
  // Only the unsold portion participates. Carry each lot's exact unspent
  // minor units forward so a later sale cannot allocate any prior cost twice.
  for (const lot of lots) {
    lot.quantity = lot.remaining = lot.remaining.times(count);
    lot.cost -= lot.used;
    lot.used = 0;
  }
  if (cash) settlement.basis = sell(lots, fraction);
  for (const lot of lots) {
    lot.quantity = lot.remaining = divide(lot.remaining);
    lot.cost -= lot.used;
    lot.used = 0;
  }
  return { ...settlement, shares: quantity };
}

function replay(rows, currency, today, newActionsFrom = rows.length) {
  check(["INR", "USD"].includes(currency) && Array.isArray(rows) && rows.length > 0);
  const ids = new Set();
  const references = new Set();
  const actions = new Set();
  let brokerAccount;
  const lots = [];
  let shares = new Amount(0);
  let cost = 0;
  let realized = 0;
  let lastDate = "";
  const activity = rows.map((row, index) => {
    const { kind, id, date, price, grossMinor, feeMinor, costMinor } = row;
    check(row.currency === currency);
    if (kind !== "opening") {
      check(ledgerId(id) && !ids.has(id));
      check(calendarDay(date) && date >= lastDate && date <= today,
        "Choose a date from the last recorded activity through today.");
      ids.add(id);
      lastDate = date;
    }
    if (isAction(kind)) {
      const key = kind + date;
      check(!actions.has(key), "This action is already recorded for that date. Correct it in history.");
      actions.add(key);
      const before = shares;
      // Only newly created rows may capture the pre-action quantity.
      // Previously saved settlement quantities must match on every replay.
      if (index >= newActionsFrom && Object.hasOwn(row, "cashMinor")) row.settledFrom = before.toFixed();
      const result = applyAction(row, shares, lots);
      shares = result.shares;
      check(shares.lt("1e18"), "The resulting share count is too large.");
      const entry = { ...row, before: before.toFixed(), after: shares.toFixed() };
      if (result.fraction) {
        const gain = row.cashMinor - result.basis;
        cost -= result.basis;
        realized += gain;
        check(validMinor(cost) && Number.isSafeInteger(realized));
        return { ...entry, fraction: result.fraction, basis: result.basis, gain };
      }
      return entry;
    }
    const quantity = positive(row.quantity);
    check(row.quantity === quantity.toFixed());
    let basis, gain = null;
    if (kind === "opening") {
      check(index === 0 && Object.keys(row).length === (row.original ? 5 : 4) && validMinor(costMinor) && costMinor > 0);
      if (row.original) checkOriginal(row.original, row);
      basis = costMinor;
    } else {
      const imported = Object.hasOwn(row, "broker");
      check(Object.keys(row).length === (imported ? 9 : 8) && ["buy", "sell"].includes(kind));
      if (imported) {
        check(validBroker(row.broker, date, today));
        const key = brokerKey(row.broker.account, row.broker.reference);
        brokerAccount ??= normalized(row.broker.account);
        check(!references.has(key) && brokerAccount === normalized(row.broker.account));
        references.add(key);
      }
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
  return { shares, cost, realized, lastDate, activity, brokerAccount };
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
  if (state.brokerAccount && stock.holdingImport?.account) {
    check(state.brokerAccount === normalized(stock.holdingImport.account));
  }
  for (const [key, value] of Object.entries(fields(state, stock.cmp))) check(stock[key] === value);
  return state;
}

export function repriceStock(stock, price) {
  const state = stockHistory(stock);
  const cmp = stockDecimal(positive(price));
  return { ...stock, cmp, ...fields(state, cmp), ...priceFields(stock, cmp) };
}

function actionRow(input) {
  const { kind, id, date, currency, count, per } = input;
  check(isAction(kind));
  const market = positive(input.market);
  const action = { kind, id, date, currency, count, per, market: market.toFixed() };
  if (input.cash !== undefined && input.cash !== "") action.cashMinor = parsePaise(input.cash);
  return action;
}

// Replay the entire file group once, including intermediate fractional settlements.
export function appendActions(stock, inputs, today = localDay()) {
  stockHistory(stock, today);
  check(inputs.length);
  const existing = stock.trades ?? [opening(stock)];
  const trades = [...existing, ...inputs.map(actionRow)];
  const currency = stock.currency || "INR";
  const state = replay(trades, currency, today, existing.length);
  const cmp = stockDecimal(positive(trades.at(-1).market));
  return { ...stock, trades, currency, cmp, ...fields(state, cmp), ...priceFields(null, cmp) };
}

export function recordAction(stock, input, originalId, today = localDay()) {
  const history = stockHistory(stock, today);
  const action = actionRow(input);
  const { id, currency, market } = action;
  const trades = stock.trades?.slice() ?? [opening(stock)];
  const existing = trades.find(row => row.id === id);
  if (Object.hasOwn(action, "cashMinor")) {
    action.settledFrom = existing?.settledFrom ?? (originalId
      ? history.activity.find(row => row.id === originalId)?.before : history.shares.toFixed());
  }
  if (existing) {
    check(equal(existing, action), "This action ID already exists with different details.");
    return stock;
  }
  if (originalId) {
    const index = trades.findIndex(row => row.id === originalId);
    check(index >= 0 && isAction(trades[index].kind));
    trades[index] = action;
  } else trades.push(action);
  const state = replay(trades, currency, today);
  const cmp = stockDecimal(positive(market));
  return { ...stock, trades, currency, cmp, ...fields(state, cmp), ...priceFields(originalId ? stock : null, cmp) };
}

export function correctTrade(stock, originalId, input, today = localDay()) {
  stockHistory(stock, today);
  const index = stock.trades.findIndex(row => row.id === originalId);
  const prior = stock.trades[index];
  check(prior && !prior.broker && ["buy", "sell"].includes(prior.kind) && prior.id !== input.id,
    "Undo the broker import before correcting this trade.");
  const updated = tradeRow(input);
  const trades = stock.trades.slice();
  trades[index] = updated;
  const state = replay(trades, stock.currency, today);
  const quote = index === 0 && stock.priceSource === "trade"
    ? { cmp: stockDecimal(positive(updated.price)), priceAsOf: updated.date } : {};
  return { ...stock, ...quote, trades, ...fields(state, quote.cmp ?? stock.cmp) };
}

export function removeBrokerBatch(stock, batchId, today = localDay()) {
  stockHistory(stock, today);
  check(batchId && stock.trades?.some(row => row.broker?.batchId === batchId));
  const removed = [];
  const trades = [];
  for (const trade of stock.trades) {
    if (trade.broker?.batchId !== batchId) {
      check(!removed.length, "Later trades depend on this import. Undo is unavailable.");
      trades.push(trade);
    } else if (trade.id.startsWith("fill-" + batchId + "-")) {
      removed.push(trade);
    } else {
      // IDs assigned before import belong to manually recorded trades.
      const { broker, ...manual } = trade;
      trades.push(manual);
    }
  }
  if (!trades.length) {
    check(stock.id === "stock-" + removed[0].id && stock.priceSource === "trade" && !stock.notes,
      "This holding has been edited since import. Undo would discard those changes.");
    return null;
  }
  const state = replay(trades, stock.currency, today);
  const result = { ...stock, trades, ...fields(state, stock.cmp) };
  if (!state.lastDate) {
    // Preserve the broker's rounded value unless the price has since changed.
    delete result.trades;
    delete result.realizedMinor;
    const prior = trades[0].original;
    if (prior && prior.cmp === stock.cmp) {
      for (const key of originalFields) delete result[key];
      Object.assign(result, prior);
    }
  }
  return result;
}

export function tradeRow(input) {
  const { kind, date, id, currency } = input;
  check(["buy", "sell"].includes(kind));
  const quantity = positive(input.quantity);
  const price = positive(input.price);
  return { id, kind, date, currency, quantity: quantity.toFixed(), price: price.toFixed(),
    grossMinor: minor(quantity.times(price)), feeMinor: parsePaise(input.fee === "" ? "0" : input.fee ?? "0") };
}

// A reviewed file may contain many fills for one stock. Replay them together
// so the cost to check a batch does not grow quadratically with its length.
export function appendTrades(stock, additions, name, today, links = new Map()) {
  check(calendarDay(today) && (stock || additions[0]?.kind === "buy"), "A new holding must start with a buy.");
  if (stock) stockHistory(stock, today);
  const rows = stock ? stock.trades ?? [opening(stock)] : [];
  if (stock && !stock.trades && additions[0]?.broker) {
    rows[0].original = Object.fromEntries(originalFields.filter(key => Object.hasOwn(stock, key))
      .map(key => [key, stock[key]]));
  }
  const linked = rows.map(row => {
    if (!links.has(row.id)) return row;
    check(row.kind !== "opening" && !row.broker);
    return { ...row, broker: links.get(row.id) };
  });
  check(linked.filter((row, i) => row !== rows[i]).length === links.size);
  const trades = [...linked, ...additions];
  const currency = stock ? stock.currency || "INR" : additions[0].currency;
  const state = replay(trades, currency, today);
  if (state.brokerAccount && stock?.holdingImport?.account) {
    check(state.brokerAccount === normalized(stock.holdingImport.account));
  }
  const original = stock || { typeId: "stocks", id: "stock-" + additions[0].id, name,
    cmp: stockDecimal(positive(additions[0].price)), priceSource: "trade", priceAsOf: additions[0].date };
  return { ...original, currency, trades, ...fields(state, original.cmp) };
}

export function recordTrade(stock, input, today = localDay()) {
  const trade = tradeRow(input);
  if (stock) {
    const prior = stock.trades?.find(row => row.id === trade.id);
    if (prior) {
      stockHistory(stock, today);
      check(equal(prior, trade), "This trade ID already exists with different details.");
      return stock;
    }
  }
  return appendTrades(stock, [trade], input.name, today);
}
