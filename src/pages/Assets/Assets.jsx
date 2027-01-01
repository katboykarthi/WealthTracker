import { DividendReceiptsPanel } from "../../workflow-ui/portfolio-review/DividendReceiptsPanel";
import { useOffline } from "../../hooks/useOffline";
import { StockDividendDialog } from "../../features/money/CashRecords";
import { dividendStocks, linkedDividends } from "../../features/money/dividends";
import { AutomaticPrices } from "../../features/wealth/AutomaticPrices";
import { useEffect, useState } from "react";
import { ValuationReview } from "../../features/wealth/ValuationReview";
import { PortfolioBatchDialog } from "../../features/imports/PortfolioBatchDialog";
import { AssetTypeChooserPanel } from "../../workflow-ui/planning-tools/AssetTypeChooserPanel";
import { ASSET_TYPES } from "../../constants";
import { AddAssetForm } from "../../components/forms/AssetForms";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter, Summary } from "../../design-system/components/Finance";
import { BottomSheet, Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { formatBalance } from "../../utils/formatting";
import { assetSummary, portfolioReport } from "../../features/wealth/valuation";
import PortfolioExport from "../../features/wealth/PortfolioExport";
import StockReturnsDialog, { CombinedReturnsDialog } from "../../features/wealth/StockReturnsDialog";
import PriceUpdateDialog from "../../features/wealth/PriceUpdateDialog";
import { priceCandidates } from "../../features/wealth/priceUpdates";
import { holdingFilters } from "../../features/wealth/holdingFilters";
import { useCurrencyView } from "../../features/wealth/CurrencyView";
import { linkCandidates } from "../../features/goals/progress";
import { TradeDialog, TrackedStockEditor } from "../../features/wealth/TradeDialog";
import { InstalmentsDialog, PlanDialog } from "../../features/wealth/MonthlyPlanDialog";
import { display } from "../../features/accounts/book";
import { useTradeAccounts } from "../../features/accounts/TradeAccounts";
import "./assets.css";

const assetGroups = [
  { id: "plans", label: "Recurring investments", items: [
    { id: "plan-fd", label: "Recurring deposit", icon: "calendar" },
    { id: "plan-mutual_funds", label: "Mutual fund SIP", icon: "timeline" },
  ] },
  { id: "cash", label: "Cash, deposits and retirement", items: ASSET_TYPES.filter(t => ["cash", "fd", "epf"].includes(t.id)) },
  { id: "markets", label: "Market investments", items: ASSET_TYPES.filter(t => ["stocks", "mutual_funds", "bonds", "crypto"].includes(t.id)) },
  { id: "other", label: "Property, metals and other assets", items: ASSET_TYPES.filter(t =>
    !["cash", "fd", "epf", "stocks", "mutual_funds", "bonds", "crypto"].includes(t.id)) },
];

const typeOf = asset => ASSET_TYPES.find(t => t.id === asset.typeId) || ASSET_TYPES.find(t => t.id === "other");
function byKnown(field, direction = -1) {
  return (a, b) => a[field] == null || b[field] == null
    ? Number(a[field] == null) - Number(b[field] == null) : direction * (a[field] - b[field]);
}
const sorts = recordSorts(asset => asset.value, [
  { label: "Highest gain", compare: byKnown("gain") },
  { label: "Lowest gain", compare: byKnown("gain", 1) },
  { label: "Most invested", compare: byKnown("cost") },
]);

function quantity(asset) {
  const grams = asset.holdingType === "physical" || (asset.weightGrams != null && asset.units == null);
  const qty = grams ? asset.weightGrams : asset.shares ?? asset.units ?? asset.quantity;
  if (qty == null) return "—";
  const unit = asset.shares != null ? (String(qty) === "1" ? "share" : "shares") : grams ? "g" : "units";
  return qty.toLocaleString("en-IN", { maximumFractionDigits: 18 }) + " " + unit;
}

function returnLabel(gain, cost) {
  return cost > 0 ? (gain > 0 ? "+" : "") + (gain / cost * 100).toFixed(2) + "%" : "No cost basis";
}

function ReportDetails({ report, current }) {
  if (report.currency !== "INR" || !Number.isSafeInteger(report.valueMinor)) return null;
  return <details className="wt-caption">
    <summary>Original report</summary>
    <div>As of {report.asOf || "unknown date"}</div>
    <div>Unit price {report.price ? "INR " + report.price : "not provided"}</div>
    <div>Reported value {display(report.valueMinor, "INR")}</div>
    {current != null && <div>Current unit price INR {current}</div>}
  </details>;
}

export default function AssetsPage({
  book, saveTrades, incomes, cash, saveEvent, addIncome,
  holdings, goals, currency: primary, onAdd, onUpdate, onDelete, openAssetComposerRequest, onConsumeAssetComposerRequest,
}) {
  const [editor, setEditor] = useState(null);
  const offline = useOffline();
  const accounts = useTradeAccounts(book);
  const posted = new Set(accounts ? [...accounts.tradeLinks.values()].map(event => event.assetId) : []);
  const { rows: assets, currency, picker, setCurrency } = useCurrencyView(holdings, primary);
  const { totalAssets: total, cost, gain, covered } = assetSummary(assets);
  const eligible = dividendStocks(holdings, currency);
  const dividends = linkedDividends(holdings, currency, incomes ?? []);
  const report = portfolioReport(assets, currency);
  const prices = priceCandidates(assets);
  const close = () => setEditor(null);

  useEffect(() => {
    if (!openAssetComposerRequest) return;
    const typeId = ASSET_TYPES.some(t => t.id === openAssetComposerRequest.typeId)
      ? openAssetComposerRequest.typeId : "stocks";
    setEditor({ typeId });
    onConsumeAssetComposerRequest?.();
  }, [openAssetComposerRequest, onConsumeAssetComposerRequest]);

  function save(asset, addAnother = false) {
    if (editor.record) {
      const fields = { ...asset };
      delete fields.id;
      const next = { ...editor.record, ...fields };
      if (next.symbol !== editor.record.symbol || next.exchange !== editor.record.exchange) delete next.quoteListing;
      onUpdate(next, editor.record);
    } else onAdd(asset);
    if (!addAnother) close();
  }

  const columns = [
    { label: "Asset", render: a => <>{a.name}<span className="wt-caption">{typeOf(a).label}</span>
      {a.note && <span className="wt-caption">{a.note}</span>}
      {a.record.holdingImport?.report && <ReportDetails report={a.record.holdingImport.report} current={a.cmp} />}
      {a.trades && Number.isSafeInteger(a.realizedMinor) && ["INR", "USD"].includes(currency) &&
        <span className="wt-caption">Realized <span className="money">{display(a.realizedMinor || 0, currency)}</span></span>}</> },
    { label: "Quantity", numeric: true, render: quantity },
    { label: "Current value", numeric: true, render: a => formatBalance(a.value, a.currency || currency) },
    { label: "Invested", numeric: true, render: a => formatBalance(a.cost, currency) },
    { label: "Gain / loss", numeric: true, render: a => a.gain == null ? "—" : (
      <span className={a.gain >= 0 ? "wt-gain" : "wt-loss"}>
        {formatBalance(a.gain, currency, true)}
        <span className="wt-caption">{returnLabel(a.gain, a.cost)}</span>
      </span>
    ) },
    { label: "Allocation", numeric: true, render: a => total === null ? "—" : (
      <Meter label={a.name + " allocation"} percent={total > 0 ? (a.value / total * 100).toFixed(1) : 0} />
    ) },
  ];

  return (
    <FinancePage title="Assets" action={<div className="wt-form-actions">
      <Button variant="tonal" onClick={() => setEditor({ trade: true })}>Buy stock</Button>
      {saveTrades && assets.some(row => row.typeId === "stocks") && ["INR", "USD"].includes(currency) &&
        <Button variant="tonal" onClick={() => setEditor({ batch: true })}>Batch activity</Button>}
      <Button icon="add" onClick={() => setEditor({})}>Add asset</Button>
    </div>}>
      {picker}
      <AutomaticPrices holdings={holdings} currency={primary} />
      {currency !== primary && <span className="wt-caption" role="status">{currency} holdings are excluded from {primary} snapshots.</span>}
      {assets.length === 0
        ? <EmptyState icon="wallet" title="No assets yet">Add savings, investments or property to track your wealth.</EmptyState>
        : <>
            <Summary items={[
              { label: "Current value", icon: "wallet", value: formatBalance(total, currency) },
              { label: "Known cost", icon: "savings", tone: "neutral", value: formatBalance(cost, currency),
                detail: covered + " of " + assets.length + " with cost" },
              { label: "Gain / loss", icon: gain == null ? "timeline" : gain >= 0 ? "up" : "down",
                tone: gain == null ? "neutral" : gain >= 0 ? "success" : "error",
                value: formatBalance(gain, currency, true), detail: returnLabel(gain, cost) },
            ]} />
            {(report || prices.length > 0) && <div className="wt-form-actions">
              {assets.some(row => row.typeId === "stocks" && row.trades?.length) &&
                <Button variant="tonal" onClick={() => setEditor({ performance: true })}>Performance</Button>}
              {holdings.some(row => row.typeId === "stocks" && row.currency === "USD" && row.trades?.length) &&
                <Button variant="tonal" onClick={() => setEditor({ combined: true })}>Combined stock returns</Button>}
              {prices.length > 0 && <Button variant="tonal" onClick={() => setEditor({ prices })}>Update prices</Button>}
              {assets.some(row => ["epf", "gold", "real_estate"].includes(row.typeId)) &&
                <Button variant="tonal" onClick={() => setEditor({ valuations: true })}>Review valuations</Button>}
              {report && <Button variant="text" icon="download" onClick={() => setEditor({ report })}>Export portfolio</Button>}
            </div>}
            {total === null && <span role="alert">Check missing, invalid or out-of-range asset values.</span>}
            {covered < assets.length && <span className="wt-caption">Gain and return include only assets with a known cost.</span>}
            <RecordBrowser key={currency} label="assets" records={assets} sorts={sorts} columns={columns}
              canDelete={row => !posted.has(row.id)}
              quickFilters={holdingFilters}
              rowKey={row => assets.indexOf(row)} selectionKey={row => row.record}
              describe={a => <>
                {a.name} · {typeOf(a).label} · {formatBalance(a.value, a.currency || currency)}
                {a.monthlyPlan && <span className="wt-caption">This also deletes the plan’s payment history.</span>}
                {posted.has(a.id) ? <span role="alert">Reverse the linked cash entries in Accounts before deleting this stock.</span>
                  : a.record.trades && <span className="wt-caption">This also deletes the stock’s entire trade history.</span>}
                {goals.filter(goal => linkCandidates(goal, holdings).includes(a)).map((goal, index) =>
                  <span key={index} className="wt-caption">
                    {goal.name} will use its fallback balance of {formatBalance(goal.manualCurrent ?? goal.current ?? 0, primary)}.
                  </span>)}
              </>}
              filter={{ label: "Asset type", options: ASSET_TYPES, value: a => typeOf(a).id }}
              rowActions={a => [
                ...(a.monthlyPlan && a.amountMinor != null
                  ? [{ id: "instalments", label: "Instalments", icon: "calendar", onSelect: () => setEditor({ instalments: true, record: a.record }) }]
                  : []),
                ...(cash && addIncome && eligible.get(a.id) === a
                  ? [{ id: "record-dividend", label: "Record dividend", icon: "income", onSelect: () => setEditor({ dividend: a }) }]
                  : []),
                ...(dividends.has(a)
                  ? [{ id: "dividends", label: "Dividends", icon: "receipt", onSelect: () => setEditor({ receipts: dividends.get(a), stock: a }) }]
                  : []),
                ...(a.typeId === "stocks" && ["INR", "USD"].includes(currency)
                  ? [{ id: "trades", label: "Trades", icon: "timeline", onSelect: () => setEditor({ trade: true, record: a.record }) }]
                  : []),
              ]}
              onEdit={({ record }) => setEditor(record.monthlyPlan ? { record, plan: record.typeId }
                : { record, typeId: record.typeId || "other" })} onDelete={onDelete} />
          </>}
      {editor?.trade && <TradeDialog stock={editor.record} currency={currency} close={close}
        book={book} accounts={accounts} saveLinked={async (batch, unit) => {
          await saveTrades(batch);
          setCurrency(unit);
          close();
        }}
        save={asset => { save(asset); setCurrency(asset.currency); }} />}
      {editor?.valuations && <ValuationReview assets={assets} close={close}
        edit={record => setEditor({ record, typeId: record.typeId })} />}
      {editor?.batch && <PortfolioBatchDialog {...{ holdings, incomes, currency, close }} save={saveTrades} />}
      {editor?.report && <PortfolioExport report={editor.report} close={close} />}
      {editor?.dividend && <StockDividendDialog stock={editor.dividend}
        {...{ cash, book, holdings, saveEvent, addIncome, close }} />}
      {editor?.receipts && <Modal wide title={"Dividends for " + editor.stock.name} onDismiss={close}>
        <DividendReceiptsPanel holdingName={editor.stock.name} currency={currency} offline={offline}
          closedPosition={["0", 0].includes(editor.stock.shares)}
          totalLabel={editor.receipts.total === null ? "Review amounts" : display(editor.receipts.total, currency)}
          receipts={editor.receipts.rows.map(({ entry, amount }) => ({
            id: JSON.stringify(entry.id), label: entry.name, date: entry.date, notes: entry.notes,
            amountLabel: display(amount, currency), sourceLabel: entry.statement ? "Statement" : "",
          }))}
          onRecordDividend={cash && addIncome && eligible.get(editor.stock.id) === editor.stock
            ? () => setEditor({ dividend: editor.stock }) : undefined} />
        <Button onClick={close}>Back to holdings</Button>
      </Modal>}
      {editor?.performance && <StockReturnsDialog holdings={holdings} currency={currency} incomes={incomes} close={close} />}
      {editor?.combined && <CombinedReturnsDialog holdings={holdings} incomes={incomes} close={close} />}
      {editor?.prices && <PriceUpdateDialog rows={editor.prices} save={saveTrades} close={close} />}
      {editor?.plan && <PlanDialog asset={editor.record} typeId={editor.plan}
        currency={currency === "USD" ? "USD" : "INR"} close={close}
        save={asset => { save(asset); setCurrency(asset.currency); }} />}
      {editor?.instalments && <InstalmentsDialog asset={editor.record} save={save} close={close} />}
      {editor && Object.keys(editor).length === 0 && (
        <BottomSheet title="Choose asset type" wide onDismiss={close}>
          <AssetTypeChooserPanel groups={assetGroups} onCancel={close}
            onSelectType={id => setEditor(id.startsWith("plan-") ? { plan: id.slice(5) } : { typeId: id })} />
        </BottomSheet>
      )}
      {editor?.typeId && (
        <Modal title={(editor.record ? "Edit " : "Add ") + typeOf(editor).label} wide onDismiss={close}>
          {editor.record?.trades !== undefined
            ? <TrackedStockEditor stock={editor.record} save={save} close={close} />
            : <AddAssetForm typeId={editor.typeId} editData={editor.record} onSave={save}
              onCancel={editor.record ? close : () => setEditor({})} />}
        </Modal>
      )}
    </FinancePage>
  );
}
