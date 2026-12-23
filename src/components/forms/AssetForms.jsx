import { useEffect, useRef, useState } from "react";
import { Button, SelectField, TextField } from "../../design-system/components/Controls";
import BasicAssetForm from "../../features/wealth/BasicAssetForm";
import { InvestmentForm, Notes, NumericField, PnlPreview, PriceLookup } from "../../features/wealth/InvestmentForm";
import { sanitizeInput } from "../../utils/security";
import { formatBalance } from "../../utils/formatting";
import { getCachedPrice, setCachedPrice } from "../../services/priceService";
import { NSE_STOCKS } from "../../data/nseStocks";

function StocksForm({ onSave, onCancel, editData }) {
  const [error, setError] = useState("");
  const [stockName, setStockName] = useState(editData?.name || editData?.stockName || "");
  const [symbol, setSymbol] = useState(editData?.symbol || "");
  const [exchange, setExchange] = useState(editData?.exchange || "NSE");
  const [shares, setShares] = useState(editData?.shares?.toString() || "");
  const [avgPrice, setAvgPrice] = useState(editData?.avgPrice?.toString() || "");
  const [cmp, setCmp] = useState(editData?.cmp?.toString() || "");
  const [notes, setNotes] = useState(editData?.notes || "");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const query = stockName.trim().toLowerCase();
  const suggestions = query.length < 2 ? [] : NSE_STOCKS.filter(stock =>
    stock.name.toLowerCase().includes(query) || stock.symbol.toLowerCase().includes(query)
  ).slice(0, 8);

  const selectStock = (stock) => {
    setStockName(stock.name);
    setSymbol(stock.symbol);
    setExchange(stock.exchange);
    setShowSuggestions(false);
  };

  const sharesNum = parseFloat(shares) || 0;
  const avgNum = parseFloat(avgPrice) || 0;
  const cmpNum = parseFloat(cmp) || 0;
  const invested = sharesNum * avgNum;
  const currentValue = sharesNum * cmpNum;

  const save = () => {
    const sanitizedName = sanitizeInput(stockName, "text");
    if (!sanitizedName || sharesNum <= 0 || cmpNum <= 0 || !Number.isFinite(currentValue + invested)) {
      setError("Please enter stock name, shares, and current price.");
      return;
    }
    if (cmpNum > 0 && symbol) {
      setCachedPrice(symbol, exchange, cmpNum);
    }
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "stocks",
      name: sanitizedName,
      symbol,
      exchange,
      shares: sharesNum,
      avgPrice: avgNum,
      cmp: cmpNum,
      invested,
      value: currentValue,
      pnl: currentValue - invested,
      pnlPct: invested > 0 ? ((currentValue - invested) / invested) * 100 : 0,
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
      priceUpdatedAt: new Date().toISOString(),
    });
  };

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <div onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setShowSuggestions(false); }}>
        <TextField label="Stock name" required value={stockName} autoComplete="off" maxLength={255}
          onFocus={() => setShowSuggestions(true)} placeholder="Name or NSE symbol"
          onChange={event => { setStockName(event.target.value); setShowSuggestions(true); }} />
        {showSuggestions && suggestions.length > 0 && (
          <div className="wt-suggestions">
            {suggestions.map(stock => (
              <Button variant="tonal" key={stock.symbol} onClick={() => selectStock(stock)}>
                {stock.name}<span className="wt-caption">{stock.symbol} · {stock.exchange}</span>
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="wt-form-row">
        <TextField label="Symbol" value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} />
        <SelectField label="Exchange" value={exchange} onChange={e => setExchange(e.target.value)}>
          <option>NSE</option><option>BSE</option>
        </SelectField>
      </div>
      <div className="wt-form-row">
        <NumericField label="Shares" value={shares} set={setShares} required />
        <NumericField label="Average price (₹)" value={avgPrice} set={setAvgPrice} />
      </div>
      <NumericField label="Current market price (₹)" value={cmp} set={setCmp} required />
      <PriceLookup key={symbol + exchange} symbol={symbol} exchange={exchange} set={setCmp} />
      <PnlPreview invested={invested} currentValue={currentValue} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function MutualFundForm({ onSave, onCancel, editData }) {
  const [error, setError] = useState("");
  const [fundName, setFundName] = useState(editData?.name || "");
  const [schemeCode, setSchemeCode] = useState(editData?.schemeCode || editData?.symbol || "");
  const [units, setUnits] = useState(editData?.units?.toString() || "");
  const [avgNav, setAvgNav] = useState(editData?.avgNav?.toString() || "");
  const [currentNav, setCurrentNav] = useState(editData?.cmp?.toString() || "");
  const [notes, setNotes] = useState(editData?.notes || "");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("");
  const [navStatus, setNavStatus] = useState("");
  const navRequest = useRef(null);

  useEffect(() => {
    if (query.length < 3) return;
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
  }, [query]);

  useEffect(() => {
    if (!schemeCode) return;
    const controller = new AbortController();
    navRequest.current = controller;
    setNavStatus("Fetching NAV…");
    fetch("https://api.mfapi.in/mf/" + encodeURIComponent(schemeCode) + "/latest", { signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        const nav = data?.data?.[0]?.nav;
        if (!(Number(nav) > 0)) throw Error();
        if (!controller.signal.aborted) {
          setCurrentNav(String(nav));
          setNavStatus("Fetched NAV for scheme " + schemeCode + ".");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setNavStatus("NAV unavailable. Check the price manually.");
      });
    return () => controller.abort();
  }, [schemeCode]);

  function search(name) {
    navRequest.current?.abort();
    setSchemeCode("");
    setNavStatus("");
    setFundName(name);
    setResults([]);
    setQuery(name.trim());
    setStatus(name.trim().length >= 3 ? "Searching…" : "");
  }

  function selectFund(fund) {
    setFundName(fund.schemeName || fund.name || "");
    setSchemeCode(String(fund.schemeCode || ""));
    setCurrentNav("");
    setQuery("");
    setStatus("");
    setResults([]);
  }

  const unitsNum = parseFloat(units) || 0;
  const avgNavNum = parseFloat(avgNav) || 0;
  const currentNavNum = parseFloat(currentNav) || 0;
  const invested = unitsNum * avgNavNum;
  const currentValue = unitsNum * currentNavNum;

  const buildPayload = () => {
    const sanitizedName = sanitizeInput(fundName, "text");
    if (!sanitizedName || unitsNum <= 0 || currentNavNum <= 0 || !Number.isFinite(invested + currentValue)) {
      setError("Please enter fund name, units held, and current NAV.");
      return null;
    }
    if (currentNavNum > 0 && schemeCode) {
      setCachedPrice(schemeCode, "MUTUALFUND", currentNavNum);
    }
    return {
      id: editData?.id ?? Date.now(),
      typeId: "mutual_funds",
      name: sanitizedName,
      symbol: schemeCode,
      schemeCode,
      exchange: "MUTUALFUND",
      units: unitsNum,
      avgNav: avgNavNum,
      cmp: currentNavNum,
      invested,
      value: currentValue,
      pnl: currentValue - invested,
      pnlPct: invested > 0 ? ((currentValue - invested) / invested) * 100 : 0,
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
      priceUpdatedAt: new Date().toISOString(),
    };
  };

  const save = () => { const p = buildPayload(); if (p) onSave(p); };
  const saveAndAdd = () => {
    const p = buildPayload();
    if (p) {
      onSave(p, true);
      setQuery(""); setResults([]); setStatus(""); setNavStatus(""); setError("");
      setFundName(""); setSchemeCode(""); setUnits(""); setAvgNav(""); setCurrentNav(""); setNotes("");
    }
  };

  function tags(name) {
    return [name.match(/direct|regular/i)?.[0], name.match(/growth|idcw|dividend/i)?.[0]]
      .filter(Boolean).join(" · ");
  }

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error} saveAndAdd={saveAndAdd}>
      <TextField label="Fund name" value={fundName} onChange={event => search(event.target.value)}
        required maxLength={255} autoComplete="off" hint="Searches mfapi.in after three characters." />
      {status && <span role="status" className="wt-caption">{status}</span>}
      {results.length > 0 && (
        <div className="wt-suggestions">
          {results.map(fund => (
            <Button key={fund.schemeCode} variant="tonal" onClick={() => selectFund(fund)}>
              {fund.schemeName}<span className="wt-caption">#{fund.schemeCode} {tags(fund.schemeName || "")}</span>
            </Button>
          ))}
        </div>
      )}
      <div className="wt-form-row">
        <NumericField label="Units held" value={units} set={setUnits} required />
        <NumericField label="Average NAV (₹)" value={avgNav} set={setAvgNav} />
      </div>
      <NumericField label="Current NAV (₹)" value={currentNav} required
        set={value => { navRequest.current?.abort(); setNavStatus(""); setCurrentNav(value); }} />
      {schemeCode && <span role="status" className="wt-caption">Scheme #{schemeCode} · {navStatus || "Manual NAV"}</span>}
      {currentValue > 0 && <span className="wt-caption">{units} units × ₹{currentNav} NAV</span>}
      <PnlPreview invested={invested} currentValue={currentValue} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function GoldForm({ onSave, onCancel, editData }) {
  const [error, setError] = useState("");
  const METAL_TYPES = ["Gold", "Silver", "Platinum", "Other"];
  const [metalType, setMetalType] = useState(editData?.metalType || "Gold");
  const [holdingType, setHoldingType] = useState(editData?.holdingType || "physical");
  // Physical fields
  const [weightGrams, setWeightGrams] = useState(editData?.weightGrams?.toString() || "");
  const [pricePerGram, setPricePerGram] = useState(editData?.pricePerGram?.toString() || "");
  const [physicalInvested, setPhysicalInvested] = useState(editData?.invested?.toString() || "");
  // Digital fields
  const [units, setUnits] = useState(editData?.units?.toString() || "");
  const [avgBuyPrice, setAvgBuyPrice] = useState(editData?.avgPrice?.toString() || "");
  const [livePrice, setLivePrice] = useState(editData?.cmp?.toString() || "");
  const [notes, setNotes] = useState(editData?.notes || "");

  const GOOGLE_SYMBOLS = { Gold: "GOLD", Silver: "SILVER", Platinum: "PLAT" };
  const gfSymbol = GOOGLE_SYMBOLS[metalType] || metalType.toUpperCase();

  // Derived
  const isPhysical = holdingType === "physical";
  const currentValue = isPhysical
    ? (parseFloat(weightGrams) || 0) * (parseFloat(pricePerGram) || 0)
    : (parseFloat(units) || 0) * (parseFloat(livePrice) || 0);
  const invested = isPhysical
    ? parseFloat(physicalInvested) || 0
    : (parseFloat(units) || 0) * (parseFloat(avgBuyPrice) || 0);

  const save = () => {
    if (currentValue <= 0 || !Number.isFinite(currentValue + invested)) { setError("Please fill all required fields."); return; }
    if (livePrice && gfSymbol) setCachedPrice(gfSymbol, "COMMODITY", parseFloat(livePrice));
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "gold",
      name: `${metalType} (${holdingType === "physical" ? "Physical" : "Digital"})`,
      metalType, holdingType,
      weightGrams: parseFloat(weightGrams) || null,
      pricePerGram: parseFloat(pricePerGram) || null,
      units: parseFloat(units) || null,
      avgPrice: parseFloat(avgBuyPrice) || null,
      cmp: parseFloat(livePrice) || null,
      invested, value: currentValue,
      pnl: currentValue - invested,
      pnlPct: invested > 0 ? ((currentValue - invested) / invested) * 100 : 0,
      currency: editData?.currency || "INR", notes: sanitizeInput(notes, "text"),
      priceUpdatedAt: new Date().toISOString(),
    });
  };

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <div className="wt-form-row">
        <SelectField label="Metal" value={metalType} onChange={e => setMetalType(e.target.value)}>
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
          <NumericField label="Price per gram (₹)" value={pricePerGram} set={setPricePerGram} required />
        </div>
        <NumericField label="Total invested (₹)" value={physicalInvested} set={setPhysicalInvested} />
      </> : <>
        <div className="wt-form-row">
          <NumericField label="Units held" value={units} set={setUnits} required />
          <NumericField label="Average price (₹)" value={avgBuyPrice} set={setAvgBuyPrice} />
        </div>
        <NumericField label="Current price (₹)" value={livePrice} set={setLivePrice} required />
      </>}
      <PriceLookup key={gfSymbol + holdingType} symbol={gfSymbol} exchange="COMMODITY"
        set={isPhysical ? setPricePerGram : setLivePrice} />
      <PnlPreview invested={invested} currentValue={currentValue} />
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function FixedDepositForm({ onSave, onCancel, editData }) {
  const [error, setError] = useState("");
  const [bankName, setBankName] = useState(editData?.bankName || editData?.name?.replace(/ FD$/, "") || "");
  const [principal, setPrincipal] = useState(editData?.principal?.toString() || editData?.value?.toString() || "");
  const [rate, setRate] = useState(editData?.rate?.toString() || "");
  const [tenureMonths, setTenureMonths] = useState(editData?.tenureMonths?.toString() || "");
  const [startDate, setStartDate] = useState(editData?.startDate || "");
  const [notes, setNotes] = useState(editData?.notes || "");

  // Auto-calculate maturity date
  const maturityDate = (() => {
    if (!startDate || !tenureMonths) return "";
    const d = new Date(startDate);
    if (isNaN(d)) return "";
    d.setMonth(d.getMonth() + parseInt(tenureMonths, 10));
    return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : "";
  })();

  // Accrued value today (compound interest, quarterly compounding)
  const currentValue = (() => {
    const p = parseFloat(principal) || 0;
    const r = parseFloat(rate) || 0;
    if (!p || !r || !startDate) return p;
    const start = new Date(startDate);
    const today = new Date();
    const yearsElapsed = Math.max(0, (today - start) / (1000 * 60 * 60 * 24 * 365.25));
    return p * Math.pow(1 + (r / 100) / 4, 4 * yearsElapsed);
  })();

  // Full maturity amount
  const maturityAmount = (() => {
    const p = parseFloat(principal) || 0;
    const r = parseFloat(rate) || 0;
    const t = (parseFloat(tenureMonths) || 0) / 12;
    if (!p || !r || !t) return p;
    return p * Math.pow(1 + (r / 100) / 4, 4 * t);
  })();

  const save = () => {
    const sanitizedBank = sanitizeInput(bankName, "text");
    const p = parseFloat(principal) || 0;
    if (!sanitizedBank || p <= 0 || !Number.isFinite(currentValue + maturityAmount)) { setError("Enter bank name and principal amount."); return; }
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "fd",
      name: `${sanitizedBank} FD`,
      bankName: sanitizedBank,
      principal: p, rate: parseFloat(rate) || 0,
      tenureMonths: parseInt(tenureMonths, 10) || 0,
      startDate, maturityDate,
      maturityAmount: Math.round(maturityAmount),
      value: Math.round(currentValue),
      invested: p,
      pnl: Math.round(currentValue - p),
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
    });
  };

  return (
    <InvestmentForm onCancel={onCancel} editing={editData} save={save} error={error}>
      <TextField label="Bank or institution" required value={bankName} maxLength={250}
        onChange={e => setBankName(e.target.value)} />
      <div className="wt-form-row">
        <NumericField label="Principal (₹)" value={principal} set={setPrincipal} required />
        <NumericField label="Annual interest (%)" value={rate} set={setRate} />
      </div>
      <div className="wt-form-row">
        <NumericField label="Tenure (months)" value={tenureMonths} set={setTenureMonths} step="1" />
        <TextField label="Start date" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
      </div>
      {Number(principal) > 0 && (
        <div className="wt-preview money">
          <div>Maturity date <strong>{maturityDate || "—"}</strong></div>
          <div>Current value <strong>{formatBalance(Math.round(currentValue))}</strong></div>
          <div>Maturity amount <strong>{formatBalance(Math.round(maturityAmount))}</strong></div>
          <span className="wt-caption">Estimate with quarterly compounding.</span>
        </div>
      )}
      <Notes value={notes} set={setNotes} />
    </InvestmentForm>
  );
}

function CryptoForm({ onSave, onCancel, editData }) {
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
  const [livePrice, setLivePrice] = useState(editData?.cmp?.toString() || "");
  const [notes, setNotes] = useState(editData?.notes || "");

  const qty = parseFloat(quantity) || 0;
  const avg = parseFloat(avgBuyPrice) || 0;
  const live = parseFloat(livePrice) || 0;
  const invested = qty * avg;
  const currentValue = qty * live;

  const selectCoin = (coin) => {
    setCoinName(coin.name);
    setSymbol(coin.symbol);
    const cached = getCachedPrice(coin.symbol, "CRYPTO");
    if (symbol !== coin.symbol) setLivePrice(cached ? String(cached.price) : "");
  };

  const save = () => {
    const sanitizedName = sanitizeInput(coinName, "text");
    if (!sanitizedName || qty <= 0 || live <= 0 || !Number.isFinite(invested + currentValue)) { setError("Enter coin name, quantity, and live price."); return; }
    if (live > 0 && symbol) setCachedPrice(symbol, "CRYPTO", live);
    onSave({
      id: editData?.id ?? Date.now(),
      typeId: "crypto",
      name: sanitizedName,
      symbol, exchange: "CRYPTO",
      units: qty, avgPrice: avg,
      cmp: live, invested, value: currentValue,
      pnl: currentValue - invested,
      pnlPct: invested > 0 ? ((currentValue - invested) / invested) * 100 : 0,
      currency: editData?.currency || "INR",
      notes: sanitizeInput(notes, "text"),
      priceUpdatedAt: new Date().toISOString(),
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
        <TextField label="Symbol" value={symbol} onChange={e => setSymbol(e.target.value.toUpperCase())} />
      </div>
      <div className="wt-form-row">
        <NumericField label="Quantity" value={quantity} set={setQuantity} required />
        <NumericField label="Average price (₹)" value={avgBuyPrice} set={setAvgBuyPrice} />
      </div>
      <NumericField label="Current price (₹)" value={livePrice} set={setLivePrice} required />
      <PriceLookup key={symbol} symbol={symbol} exchange="CRYPTO" set={setLivePrice} />
      <PnlPreview invested={invested} currentValue={currentValue} />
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
