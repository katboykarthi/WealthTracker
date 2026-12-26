import { useStockPrefill } from "../../features/wealth/AutomaticPrices";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import BasicAssetForm from "../../features/wealth/BasicAssetForm";
import { InvestmentForm, Notes, NumericField, PnlPreview, PriceLookup } from "../../features/wealth/InvestmentForm";
import { sanitizeInput } from "../../utils/security";
import { decimal, editPosition, positionFields, sameNumber } from "../../features/wealth/amounts";
import FixedDepositForm from "../../features/wealth/FixedDepositForm";
import { cacheObservation, navObservation, priceFields, priceInfo } from "../../features/wealth/prices";
import { localDay } from "../../features/wealth/calendar";
import { getCachedPrice, setCachedPrice } from "../../services/priceService";
import { NSE_STOCKS } from "../../data/nseStocks";

function useQuote(initial) {
  const [quote, setQuote] = useState({ value: String(initial ?? ""), observation: null });
  const change = useCallback((value, observation = null) => setQuote({ value, observation }), []);
  return [quote.value, change, quote.observation];
}

function saveQuote(record, price, observation, symbol, exchange) {
  const fields = priceFields(record, price, observation);
  if (symbol && fields.priceSource === "manual" && (record?.currency || "INR") === "INR") {
    setCachedPrice(symbol, exchange, price);
  }
  return fields;
}

const invalidPosition = "Check the quantity, price and optional cost. The total must be at least 0.01 and within the supported range.";

function useSuggestionList(items, open, onSelect, onClose) {
  const listId = useId();
  const [active, setActive] = useState(-1);
  const visible = open && items.length > 0;
  const activeIndex = visible && active >= 0 && active < items.length ? active : -1;
  const inputProps = {
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-expanded": visible,
    "aria-controls": visible ? listId : undefined,
    "aria-activedescendant": activeIndex >= 0 ? listId + "-" + activeIndex : undefined,
    onKeyDown(event) {
      if (!visible || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive(current => (current + 1) % items.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(current => (current <= 0 ? items.length - 1 : current - 1));
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        setActive(-1);
        onSelect(items[activeIndex]);
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setActive(-1);
        onClose();
      }
    },
  };
  return { listId, visible, activeIndex, resetActive: () => setActive(-1), inputProps };
}

function StocksForm({ onSave, onCancel, editData }) {
  const unit = editData?.currency && editData.currency !== "INR" ? editData.currency : "₹";
  const [error, setError] = useState("");
  const [stockName, setStockName] = useState(editData?.name || editData?.stockName || "");
  const [symbol, setSymbol] = useState(editData?.symbol || "");
  const [exchange, setExchange] = useState(editData?.exchange || "NSE");
  const [shares, setShares] = useState(editData?.shares?.toString() || "");
  const [avgPrice, setAvgPrice] = useState(editData?.avgPrice?.toString() || "");
  const [cmp, setCmp, observation] = useQuote(editData?.cmp);
  const [notes, setNotes] = useState(editData?.notes || "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const prefill = useStockPrefill(editData ? "" : exchange + ":" + symbol.trim(), editData?.currency || "INR", setCmp);
  const query = stockName.trim().toLowerCase();
  const suggestions = query.length < 2 ? [] : NSE_STOCKS.filter(stock =>
    stock.name.toLowerCase().includes(query) || stock.symbol.toLowerCase().includes(query)
  ).slice(0, 8);

  const selectStock = (stock) => {
    if (symbol !== stock.symbol || exchange !== stock.exchange) setCmp("");
    setStockName(stock.name);
    setSymbol(stock.symbol);
    setExchange(stock.exchange);
    setShowSuggestions(false);
  };
  const stockList = useSuggestionList(suggestions, showSuggestions, selectStock, () => setShowSuggestions(false));

  const original = (editData?.symbol || "") === symbol && (editData?.exchange || "NSE") === exchange
    ? editData : { currency: editData?.currency };
  const position = editPosition(original, shares, cmp, avgPrice);
  const save = () => {
    const sanitizedName = sanitizeInput(stockName, "text");
    if (!sanitizedName || !position) return setError(!sanitizedName ? "Enter the stock name." : invalidPosition);
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "stocks",
      name: sanitizedName,
      symbol,
      exchange,
      shares: position.quantity,
      avgPrice: position.average,
      cmp: position.price,
      ...positionFields(position),
      ...saveQuote(original, position.price, observation, symbol, exchange),
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
    });
  };

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <div onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) { setShowSuggestions(false); stockList.resetActive(); } }}>
        <TextField label="Stock name" required value={stockName} autoComplete="off" maxLength={255}
          {...stockList.inputProps}
          onFocus={() => setShowSuggestions(true)} placeholder="Name or NSE symbol"
          onChange={event => { setStockName(event.target.value); setShowSuggestions(true); stockList.resetActive(); }} />
        {stockList.visible && (
          <div id={stockList.listId} role="listbox" aria-label="Stock suggestions" className="wt-suggestions">
            {suggestions.map((stock, index) => (
              <Button variant="tonal" key={stock.symbol} id={stockList.listId + "-" + index}
                role="option" aria-selected={index === stockList.activeIndex} tabIndex={-1}
                onMouseDown={event => event.preventDefault()}
                onClick={() => { stockList.resetActive(); selectStock(stock); }}>
                {stock.name}<span className="wt-caption">{stock.symbol} · {stock.exchange}</span>
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="wt-form-row">
        <TextField label="Symbol" value={symbol} onChange={e => {
          if (cmp) setCmp("");
          setSymbol(e.target.value.toUpperCase());
        }} />
        <SelectField label="Exchange" value={exchange} onChange={e => { setExchange(e.target.value); setCmp(""); }}>
          <option>NSE</option><option>BSE</option>
        </SelectField>
      </div>
      <div className="wt-form-row">
        <NumericField label="Shares" value={shares} set={setShares} required />
        <NumericField label={"Average price (" + unit + ")"} value={avgPrice} set={setAvgPrice} />
      </div>
      <NumericField label={"Current market price (" + unit + ")"} value={cmp} set={prefill.change} required />
      {prefill.status && <span className="wt-caption" role="status">{prefill.status}</span>}
      {prefill.retry && <Button type="button" variant="text" onClick={prefill.retry}>Retry quote</Button>}
      {unit === "₹" && <PriceLookup key={symbol + exchange} symbol={symbol} exchange={exchange} set={prefill.change} />}
      <PnlPreview position={position} currency={editData?.currency} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function MutualFundForm({ onSave, onCancel, editData }) {
  const unit = editData?.currency && editData.currency !== "INR" ? editData.currency : "₹";
  const [error, setError] = useState("");
  const [fundName, setFundName] = useState(editData?.name || "");
  const [schemeCode, setSchemeCode] = useState(editData?.schemeCode || editData?.symbol || "");
  const [units, setUnits] = useState(editData?.units?.toString() || "");
  const [avgNav, setAvgNav] = useState(editData?.avgNav?.toString() || "");
  const [currentNav, setCurrentNav, navSource] = useQuote(editData?.cmp);
  const [requestedScheme, setRequestedScheme] = useState("");
  const [notes, setNotes] = useState(editData?.notes || "");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(true);
  const [status, setStatus] = useState("");
  const [navStatus, setNavStatus] = useState("");
  const navRequest = useRef(null);

  useEffect(() => {
    if (query.length < 3 || unit !== "₹") return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("https://api.mfapi.in/mf/search?q=" + encodeURIComponent(query),
          { signal: controller.signal });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!Array.isArray(data)) throw Error();
        if (!controller.signal.aborted) {
          setResults(data.slice(0, 15));
          setStatus(data.length ? "" : "No matching schemes. You can enter values manually.");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("Search unavailable. You can enter values manually.");
      }
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, unit]);

  useEffect(() => {
    if (!requestedScheme || requestedScheme !== schemeCode) return;
    const controller = new AbortController();
    navRequest.current = controller;
    setNavStatus("Fetching NAV…");
    fetch("https://api.mfapi.in/mf/" + encodeURIComponent(schemeCode) + "/latest", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(data => {
        const nav = data?.data?.[0]?.nav;
        if (!decimal(nav)?.gt(0) || (data.meta?.scheme_code != null && String(data.meta.scheme_code) !== schemeCode)) {
          throw Error();
        }
        if (!controller.signal.aborted) {
          const observation = navObservation(data.data[0].date);
          setCurrentNav(String(nav), observation);
          setNavStatus("Fetched NAV · " + (observation.priceAsOf || "date unknown"));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setNavStatus("NAV unavailable. Check the price manually.");
      });
    return () => controller.abort();
  }, [requestedScheme, schemeCode, setCurrentNav]);

  function search(name) {
    navRequest.current?.abort();
    if (schemeCode) setCurrentNav("");
    setSchemeCode("");
    setRequestedScheme("");
    setNavStatus("");
    setFundName(name);
    setResults([]);
    setShowResults(true);
    fundList.resetActive();
    setQuery(name.trim());
    setStatus(unit === "₹" && name.trim().length >= 3 ? "Searching…" : "");
  }

  function selectFund(fund) {
    setFundName(fund.schemeName || fund.name || "");
    const code = String(fund.schemeCode || "");
    setSchemeCode(code);
    setRequestedScheme(code);
    setCurrentNav("");
    setQuery("");
    setStatus("");
    setResults([]);
    setShowResults(false);
  }
  const fundList = useSuggestionList(results, showResults, selectFund, () => setShowResults(false));

  const original = (editData?.schemeCode || editData?.symbol || "") === schemeCode
    ? editData : { currency: editData?.currency };
  const position = editPosition(original, units, currentNav, avgNav);
  const previousNav = editData && sameNumber(currentNav, original?.cmp)
    ? priceInfo(editData, localDay())?.text : null;

  const buildPayload = () => {
    const sanitizedName = sanitizeInput(fundName, "text");
    if (!sanitizedName || !position) {
      setError(!sanitizedName ? "Enter the fund name." : invalidPosition);
      return null;
    }
    return {
      id: editData?.id ?? Date.now(),
      typeId: "mutual_funds",
      name: sanitizedName,
      symbol: schemeCode,
      schemeCode,
      exchange: "MUTUALFUND",
      units: position.quantity,
      avgNav: position.average,
      cmp: position.price,
      ...positionFields(position),
      ...saveQuote(original, position.price, navSource, schemeCode, "MUTUALFUND"),
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
    };
  };

  const save = () => { const p = buildPayload(); if (p) onSave(p); };
  const saveAndAdd = () => {
    const p = buildPayload();
    if (p) {
      onSave(p, true);
      setQuery(""); setResults([]); setStatus(""); setNavStatus(""); setError("");
      setFundName(""); setSchemeCode(""); setRequestedScheme(""); setUnits(""); setAvgNav(""); setCurrentNav(""); setNotes("");
    }
  };

  function tags(name) {
    return [name.match(/direct|regular/i)?.[0], name.match(/growth|idcw|dividend/i)?.[0]]
      .filter(Boolean).join(" · ");
  }

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error} saveAndAdd={saveAndAdd}>
      <div onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) { setShowResults(false); fundList.resetActive(); } }}>
        <TextField label="Fund name" value={fundName} onChange={event => search(event.target.value)}
          {...fundList.inputProps} onFocus={() => setShowResults(true)}
          required maxLength={255} autoComplete="off" hint={unit === "₹" ? "Searches mfapi.in after three characters." : "Use a manual NAV in " + unit + "."} />
        {status && <span role="status" className="wt-caption">{status}</span>}
        {fundList.visible && (
          <div id={fundList.listId} role="listbox" aria-label="Fund suggestions" className="wt-suggestions">
            {results.map((fund, index) => (
              <Button key={fund.schemeCode} id={fundList.listId + "-" + index} variant="tonal"
                role="option" aria-selected={index === fundList.activeIndex} tabIndex={-1}
                onMouseDown={event => event.preventDefault()}
                onClick={() => { fundList.resetActive(); selectFund(fund); }}>
                {fund.schemeName}<span className="wt-caption">#{fund.schemeCode} {tags(fund.schemeName || "")}</span>
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="wt-form-row">
        <NumericField label="Units held" value={units} set={setUnits} required />
        <NumericField label={"Average NAV (" + unit + ")"} value={avgNav} set={setAvgNav} />
      </div>
      <NumericField label={"Current NAV (" + unit + ")"} value={currentNav} required
        set={value => { navRequest.current?.abort(); setRequestedScheme(""); setNavStatus(""); setCurrentNav(value); }} />
      {schemeCode && <span role="status" className="wt-caption">Scheme #{schemeCode} · {navStatus || previousNav || "Manual NAV"}</span>}
      {schemeCode && !requestedScheme && (!editData?.currency || editData.currency === "INR") &&
        <Button variant="tonal" onClick={() => setRequestedScheme(schemeCode)}>Refresh NAV</Button>}
      {position && <span className="wt-caption">{units} units × {currentNav} NAV</span>}
      <PnlPreview position={position} currency={editData?.currency} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function GoldForm({ onSave, onCancel, editData }) {
  const unit = editData?.currency && editData.currency !== "INR" ? editData.currency : "₹";
  const [error, setError] = useState("");
  const [purity, setPurity] = useState(editData?.purityPercent ?? "");
  const [valuationDate, setValuationDate] = useState(editData?.valuationDate ?? "");
  const METAL_TYPES = ["Gold", "Silver", "Platinum", "Other"];
  const [metalType, setMetalType] = useState(editData?.metalType || "Gold");
  const [holdingType, setHoldingType] = useState(editData?.holdingType || "physical");
  // Physical fields
  const [weightGrams, setWeightGrams] = useState(editData?.weightGrams?.toString() || "");
  const [pricePerGram, setPricePerGram, gramSource] = useQuote(editData?.pricePerGram);
  const [physicalInvested, setPhysicalInvested] = useState(editData?.invested?.toString() || "");
  // Digital fields
  const [units, setUnits] = useState(editData?.units?.toString() || "");
  const [avgBuyPrice, setAvgBuyPrice] = useState(editData?.avgPrice?.toString() || "");
  const [livePrice, setLivePrice, quoteSource] = useQuote(editData?.cmp);
  const [notes, setNotes] = useState(editData?.notes || "");

  const GOOGLE_SYMBOLS = { Gold: "GOLD", Silver: "SILVER", Platinum: "PLAT" };
  const gfSymbol = GOOGLE_SYMBOLS[metalType] || metalType.toUpperCase();

  // Derived
  const isPhysical = holdingType === "physical";
  const original = editData?.holdingType === holdingType && editData?.metalType === metalType
    ? editData : { currency: editData?.currency };
  const position = isPhysical
    ? editPosition(original, weightGrams, pricePerGram, "", { totalCost: physicalInvested })
    : editPosition(original, units, livePrice, avgBuyPrice);

  const save = () => {
    if (!position) return setError(invalidPosition);
    if (isPhysical && purity.trim() && (!/^\d{1,3}(?:\.\d{1,4})?$/.test(purity.trim()) ||
        Number(purity) <= 0 || Number(purity) > 100)) return setError("Check purity. Enter a percentage above zero and up to 100.");
    if (valuationDate > localDay()) return setError("Use a valuation date through today.");
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "gold",
      name: `${metalType} (${holdingType === "physical" ? "Physical" : "Digital"})`,
      metalType, holdingType, purityPercent: isPhysical ? purity.trim() : "", valuationDate,
      weightGrams: isPhysical ? position.quantity : null,
      pricePerGram: isPhysical ? position.price : null,
      units: isPhysical ? null : position.quantity,
      avgPrice: isPhysical ? null : position.average,
      cmp: isPhysical ? null : position.price,
      ...positionFields(position),
      ...saveQuote(original, position.price, isPhysical ? gramSource : quoteSource,
        gfSymbol, isPhysical ? "GRAM" : "COMMODITY"),
      currency: editData?.currency || "INR", notes: sanitizeInput(notes, "text"),
    });
  };

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <div className="wt-form-row">
        <SelectField label="Metal" value={metalType} onChange={e => {
          setMetalType(e.target.value);
          setPricePerGram("");
          setLivePrice("");
        }}>
          {METAL_TYPES.map(metal => <option key={metal}>{metal}</option>)}
        </SelectField>
        <SelectField label="Holding type" value={holdingType} onChange={e => setHoldingType(e.target.value)}>
          <option value="physical">Physical</option>
          <option value="digital">Digital (SGB / ETF)</option>
        </SelectField>
      </div>
      {isPhysical ? <>
        <div className="wt-form-row">
          <NumericField label="Weight (grams)" value={weightGrams} set={setWeightGrams} required />
          <NumericField label={"Price per gram (" + unit + ")"} value={pricePerGram} set={setPricePerGram} required />
        </div>
        <TextField label="Purity (%)" inputMode="decimal" value={purity} onChange={e => setPurity(e.target.value)}
          hint="For reference only. Use a price per gram that already reflects purity." />
        <NumericField label={"Total invested (" + unit + ")"} value={physicalInvested} set={setPhysicalInvested} />
      </> : <>
        <div className="wt-form-row">
          <NumericField label="Units held" value={units} set={setUnits} required />
          <NumericField label={"Average price (" + unit + ")"} value={avgBuyPrice} set={setAvgBuyPrice} />
        </div>
        <NumericField label={"Current price (" + unit + ")"} value={livePrice} set={setLivePrice} required />
      </>}
      <TextField label="Valuation date" type="date" value={valuationDate} max={localDay()} onChange={e => setValuationDate(e.target.value)} />
      {unit === "₹" && <PriceLookup key={gfSymbol + holdingType} symbol={gfSymbol} exchange="COMMODITY" cacheExchange={isPhysical ? "GRAM" : "COMMODITY"}
        set={isPhysical ? setPricePerGram : setLivePrice} />}
      <PnlPreview position={position} currency={editData?.currency} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function CryptoForm({ onSave, onCancel, editData }) {
  const unit = editData?.currency && editData.currency !== "INR" ? editData.currency : "₹";
  const [error, setError] = useState("");
  const POPULAR_COINS = [
    { symbol: "BTC", name: "Bitcoin" },
    { symbol: "ETH", name: "Ethereum" },
    { symbol: "BNB", name: "BNB" },
    { symbol: "SOL", name: "Solana" },
    { symbol: "XRP", name: "XRP" },
    { symbol: "ADA", name: "Cardano" },
    { symbol: "DOGE", name: "Dogecoin" },
    { symbol: "MATIC", name: "Polygon" },
    { symbol: "DOT", name: "Polkadot" },
    { symbol: "AVAX", name: "Avalanche" },
  ];

  const [coinName, setCoinName] = useState(editData?.name || "");
  const [symbol, setSymbol] = useState(editData?.symbol || "");
  const [quantity, setQuantity] = useState(editData?.units?.toString() || "");
  const [avgBuyPrice, setAvgBuyPrice] = useState(editData?.avgPrice?.toString() || "");
  const [livePrice, setLivePrice, quoteSource] = useQuote(editData?.cmp);
  const [notes, setNotes] = useState(editData?.notes || "");

  const original = (editData?.symbol || "") === symbol ? editData : { currency: editData?.currency };
  const position = editPosition(original, quantity, livePrice, avgBuyPrice);

  const selectCoin = (coin) => {
    setCoinName(coin.name);
    setSymbol(coin.symbol);
    const cached = unit === "₹" && getCachedPrice(coin.symbol, "CRYPTO");
    if (symbol !== coin.symbol) setLivePrice(cached ? String(cached.price) : "",
      cached ? cacheObservation(cached.updatedAt) : null);
  };

  const save = () => {
    const sanitizedName = sanitizeInput(coinName, "text");
    if (!sanitizedName || !position) return setError(!sanitizedName ? "Enter the coin name." : invalidPosition);
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "crypto",
      name: sanitizedName,
      symbol, exchange: "CRYPTO",
      units: position.quantity, avgPrice: position.average,
      cmp: position.price,
      ...positionFields(position),
      ...saveQuote(original, position.price, quoteSource, symbol, "CRYPTO"),
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
    });
  };

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <div className="wt-coins" role="group" aria-label="Popular coins">
        {POPULAR_COINS.map(coin => (
          <Button key={coin.symbol} variant={symbol === coin.symbol ? "filled" : "tonal"}
            aria-pressed={symbol === coin.symbol} onClick={() => selectCoin(coin)}>
            {coin.symbol}
          </Button>
        ))}
      </div>
      <div className="wt-form-row">
        <TextField label="Coin name" required value={coinName} onChange={e => setCoinName(e.target.value)} />
        <TextField label="Symbol" value={symbol} onChange={e => {
          if (symbol && livePrice) setLivePrice("");
          setSymbol(e.target.value.toUpperCase());
        }} />
      </div>
      <div className="wt-form-row">
        <NumericField label="Quantity" value={quantity} set={setQuantity} required />
        <NumericField label={"Average price (" + unit + ")"} value={avgBuyPrice} set={setAvgBuyPrice} />
      </div>
      <NumericField label={"Current price (" + unit + ")"} value={livePrice} set={setLivePrice} required />
      {unit === "₹" && <PriceLookup key={symbol} symbol={symbol} exchange="CRYPTO" set={setLivePrice} />}
      <PnlPreview position={position} currency={editData?.currency} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

const editors = {
  stocks: StocksForm, mutual_funds: MutualFundForm, gold: GoldForm, fd: FixedDepositForm, crypto: CryptoForm,
};

export function AddAssetForm({ typeId, ...props }) {
  const Editor = Object.hasOwn(editors, typeId) ? editors[typeId] : BasicAssetForm;
  return <Editor key={typeId} typeId={typeId} {...props} />;
}

export default AddAssetForm;
