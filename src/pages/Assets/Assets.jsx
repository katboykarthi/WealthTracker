import { DividendReceiptsPanel } from "../../workflow-ui/portfolio-review/DividendReceiptsPanel";
import { useOffline } from "../../hooks/useOffline";
import { StockDividendDialog } from "../../features/money/CashRecords";
import { dividendStocks, linkedDividends } from "../../features/money/dividends";
import { AutomaticPrices } from "../../features/wealth/AutomaticPrices";
import { useEffect, useMemo, useState } from "react";
import { ValuationReview } from "../../features/wealth/ValuationReview";
import { PortfolioBatchDialog } from "../../features/imports/PortfolioBatchDialog";
import { AssetTypeChooserPanel } from "../../workflow-ui/planning-tools/AssetTypeChooserPanel";
import { ASSET_TYPES } from "../../constants";
import { AddAssetForm } from "../../components/forms/AssetForms";
import { Button } from "../../design-system/components/Controls";
import { EmptyState, FinancePage, Meter } from "../../design-system/components/Finance";
import { BottomSheet, Modal } from "../../design-system/components/Modal";
import { RecordBrowser, recordSorts } from "../../design-system/components/Records";
import { SegmentedBar } from "../../design-system/components/SegmentedBar";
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
import "../../features/money/money-compact.css";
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

function holdingInitial(name) {
  const match = String(name || "").trim().match(/[A-Za-z0-9]/);
  return match ? match[0].toUpperCase() : "A";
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
  const [detail, setDetail] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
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

  const assetDistribution = useMemo(() => {
    if (total === null || total <= 0) return [];
    const grouped = new Map();
    for (const asset of assets) {
      if (asset.amountMinor == null || asset.amountMinor <= 0) continue;
      const type = typeOf(asset);
      grouped.set(type.id, { key: type.id, label: type.label, value: (grouped.get(type.id)?.value || 0) + asset.amountMinor });
    }
    const sorted = [...grouped.values()].sort((a, b) => b.value - a.value);
    const colors = sorted.map((item, idx) => ({
      ...item,
      color: "var(--md-sys-color-chart" + (idx % 6) + ")",
    }));
    if (colors.length <= 3) return colors;
    const head = colors.slice(0, 2);
    const restValue = colors.slice(2).reduce((sum, item) => sum + item.value, 0);
    return restValue > 0 ? [...head, { key: "other", label: "Other", value: restValue, color: "var(--md-sys-color-outline)" }] : head;
  }, [assets, total]);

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

  const renderCompactRow = a => {
    const qty = quantity(a);
    const realized = a.trades && Number.isSafeInteger(a.realizedMinor) && ["INR", "USD"].includes(currency)
      ? `Realized ${display(a.realizedMinor || 0, currency)}` : "";
    const meta = [typeOf(a).label, qty !== "—" && qty, a.note, realized].filter(Boolean).join(" · ");
    const gainTone = a.gain == null ? undefined : a.gain >= 0 ? "wt-gain" : "wt-loss";
    return (
      <>
        <span className="wt-compact-avatar" aria-hidden="true">{holdingInitial(a.name)}</span>
        <span className="wt-compact-main">
          <span className="wt-compact-name">{a.name}</span>
          <span className="wt-compact-meta">{meta}</span>
        </span>
        <span className="wt-compact-right">
          <span className="wt-compact-stack">
            <strong className="money">{formatBalance(a.value, a.currency || currency)}</strong>
            {a.gain != null && a.cost > 0 && (
              <span className={"wt-compact-sub " + gainTone}>{returnLabel(a.gain, a.cost)}</span>
            )}
          </span>
          <span className="wt-compact-chevron" aria-hidden="true">›</span>
        </span>
      </>
    );
  };

  const renderDeleteWarnings = a => (
    <>
      <span>{a.name} · {typeOf(a).label} · {formatBalance(a.value, a.currency || currency)}</span>
      {a.monthlyPlan && <span className="wt-caption">This also deletes the plan’s payment history.</span>}
      {posted.has(a.id) ? <span role="alert">Reverse the linked cash entries in Accounts before deleting this stock.</span>
        : a.record.trades && <span className="wt-caption">This also deletes the stock’s entire trade history.</span>}
      {goals.filter(goal => linkCandidates(goal, holdings).includes(a)).map((goal, index) =>
        <span key={index} className="wt-caption">
          {goal.name} will use its fallback balance of {formatBalance(goal.manualCurrent ?? goal.current ?? 0, primary)}.
        </span>)}
    </>
  );

  const gainTone = gain == null ? undefined : gain >= 0 ? "wt-gain" : "wt-loss";

  return (
    <FinancePage title="Assets" hideTitle action={<div className="wt-form-actions">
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
            <section className="wt-money-hero" aria-label="Portfolio summary">
              <div className="wt-money-hero-top">
                <div className="wt-money-hero-summary">
                  <span className="wt-money-hero-label">Current value</span>
                  <p className="wt-money-hero-value money">{formatBalance(total, currency)}</p>
                  <span className="wt-money-hero-meta">
                    {assets.length} {assets.length === 1 ? "holding" : "holdings"} · {covered} of {assets.length} with cost
                  </span>
                </div>
              </div>
              <div className="wt-compact-kpis-2">
                <div className="wt-insights-kpi">
                  <span className="wt-insights-kpi-label">Known cost</span>
                  <strong className="wt-insights-kpi-value money">{formatBalance(cost, currency)}</strong>
                </div>
                <div className="wt-insights-kpi">
                  <span className="wt-insights-kpi-label">Gain / loss</span>
                  <strong className={"wt-insights-kpi-value money" + (gainTone ? " " + gainTone : "")}>
                    {formatBalance(gain, currency, true)}
                  </strong>
                  <span className="wt-caption">{returnLabel(gain, cost)}</span>
                </div>
              </div>
              {assetDistribution.length > 0 && (
                <SegmentedBar items={assetDistribution} label="Holdings allocation by asset class" />
              )}
              {(total === null || covered < assets.length) && (
                <div className="wt-money-notices">
                  {total === null && <span role="alert">Check missing, invalid or out-of-range asset values.</span>}
                  {covered < assets.length && <span className="wt-caption">Gain and return include only assets with a known cost.</span>}
                </div>
              )}
            </section>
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
            <RecordBrowser key={currency} label="assets" sorts={sorts} columns={columns} records={assets}
              compactFilters toolbarTitle="Holdings" compactRows renderCompactRow={renderCompactRow}
              onOpenDetail={row => setDetail(row)}
              getSearchText={a => [a.name, typeOf(a).label, a.symbol].filter(Boolean).join(" ")}
              canDelete={row => !posted.has(row.id)}
              quickFilters={holdingFilters}
              rowKey={row => assets.indexOf(row)} selectionKey={row => row.record}
              describe={renderDeleteWarnings}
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
      {detail && (
        <Modal title={detail.name} onDismiss={() => setDetail(null)}>
          <p className="wt-detail-amount money">{formatBalance(detail.value, detail.currency || currency)}</p>
          <dl className="wt-detail-dl">
            <div className="wt-detail-row"><dt>Type</dt><dd>{typeOf(detail).label}</dd></div>
            {quantity(detail) !== "—" && <div className="wt-detail-row"><dt>Quantity</dt><dd>{quantity(detail)}</dd></div>}
            {detail.cost != null && <div className="wt-detail-row"><dt>Invested</dt><dd className="money">{formatBalance(detail.cost, currency)}</dd></div>}
            {detail.gain != null && (
              <div className="wt-detail-row">
                <dt>Gain / loss</dt>
                <dd className={"money " + (detail.gain >= 0 ? "wt-gain" : "wt-loss")}>
                  {formatBalance(detail.gain, currency, true)} ({returnLabel(detail.gain, detail.cost)})
                </dd>
              </div>
            )}
            {total > 0 && detail.value != null && (
              <div className="wt-detail-row"><dt>Allocation</dt><dd>{(detail.value / total * 100).toFixed(1)}%</dd></div>
            )}
            {detail.trades && Number.isSafeInteger(detail.realizedMinor) && ["INR", "USD"].includes(currency) && (
              <div className="wt-detail-row"><dt>Realized P&amp;L</dt><dd className="money">{display(detail.realizedMinor || 0, currency)}</dd></div>
            )}
            {detail.note && <div className="wt-detail-row"><dt>Notes</dt><dd>{detail.note}</dd></div>}
          </dl>
          {detail.record.holdingImport?.report && (
            <ReportDetails report={detail.record.holdingImport.report} current={detail.cmp} />
          )}
          {posted.has(detail.id) && (
            <span role="alert" className="wt-caption">Reverse the linked cash entries in Accounts before deleting this stock.</span>
          )}
          <div className="wt-detail-actions">
            {detail.monthlyPlan && detail.amountMinor != null && (
              <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ instalments: true, record: detail.record }); }}>Instalments</Button>
            )}
            {cash && addIncome && eligible.get(detail.id) === detail && (
              <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ dividend: detail }); }}>Record dividend</Button>
            )}
            {dividends.has(detail) && (
              <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ receipts: dividends.get(detail), stock: detail }); }}>Dividends</Button>
            )}
            {detail.typeId === "stocks" && ["INR", "USD"].includes(currency) && (
              <Button variant="tonal" onClick={() => { setDetail(null); setEditor({ trade: true, record: detail.record }); }}>Trades</Button>
            )}
            <Button variant="tonal" onClick={() => {
              const rec = detail.record;
              setDetail(null);
              setEditor(rec.monthlyPlan ? { record: rec, plan: rec.typeId } : { record: rec, typeId: rec.typeId || "other" });
            }}>Edit</Button>
            <Button variant="danger" disabled={posted.has(detail.id)} onClick={() => {
              const target = detail;
              setDetail(null);
              setDeleteTarget(target);
            }}>Delete</Button>
          </div>
        </Modal>
      )}
      {deleteTarget && (
        <Modal title="Delete asset?" onDismiss={() => setDeleteTarget(null)} actions={
          <>
            <Button variant="text" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" disabled={posted.has(deleteTarget.id)} onClick={() => {
              onDelete(deleteTarget.record);
              setDeleteTarget(null);
            }}>Delete</Button>
          </>
        }>
          <div className="wt-form">{renderDeleteWarnings(deleteTarget)}</div>
        </Modal>
      )}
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
