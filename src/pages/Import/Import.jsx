import { useEffect, useState, useRef } from "react";
import { PageSection, PageHeader, PageTitle, notifyApp } from "../../components/shared/ui";
import { buttonStyles } from "../../styles";
import { parseHdfcStatementFile } from "../../services/hdfcImportService";
import StatementReview from "../../features/imports/StatementReview";
import { Modal } from "../../design-system/components/Modal";
import { Button } from "../../design-system/components/Controls";
import Icon from "../../design-system/Icon";

function PillToggle({ options, selected, onChange }) {
  return (
    <div style={{ display: "inline-flex", background: "var(--md-sys-color-surface-container-high)", borderRadius: 8, padding: 4 }}>
      {options.map((opt) => (
        <button
          key={opt.value}
          aria-pressed={selected === opt.value}
          onClick={() => onChange(opt.value)}
          style={{
            background: selected === opt.value ? "var(--md-sys-color-secondary-container)" : "transparent",
            color: selected === opt.value ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)",
            border: "none",
            borderRadius: 6,
            padding: "6px 14px",
            fontSize: 13,
            fontWeight: selected === opt.value ? 600 : 500,
            cursor: "pointer",
            transition: "all 0.2s"
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function Dropzone({ accept, onDropFile, title, subtitle }) {
  const [isDrag, setIsDrag] = useState(false);
  const fileInput = useRef();

  return (
    <div
      role="button"
      aria-label={title}
      tabIndex={0}
      onKeyDown={event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          fileInput.current?.click();
        }
      }}
      onDragOver={(e) => { e.preventDefault(); setIsDrag(true); }}
      onDragLeave={() => setIsDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDrag(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropFile(file);
      }}
      onClick={() => fileInput.current?.click()}
      style={{
        border: `2px dashed ${isDrag ? "#38bdf8" : "var(--md-sys-color-outline)"}`,
        borderRadius: 12,
        padding: "40px 20px",
        textAlign: "center",
        cursor: "pointer",
        background: isDrag ? "rgba(56, 189, 248, 0.05)" : "var(--md-sys-color-surface-container)",
        transition: "all 0.2s ease"
      }}
    >
      <input type="file" ref={fileInput} accept={accept} style={{ display: "none" }} onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onDropFile(file);
        e.target.value = '';
      }} />
      <div style={{ fontSize: 32, marginBottom: 12 }}><Icon name="upload" size={32} /></div>
      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--md-sys-color-on-surface)", marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 13, color: "var(--md-sys-color-on-surface-variant)" }}>{subtitle}</div>
    </div>
  );
}

export default function ImportPage({
  currency,
  isMobile,
  onImportHoldings,
  incomes,
  expenses,
  onImportStatement,
  onUndoStatement,
}) {
  const [activeTab, setActiveTab] = useState("wealth");

  // Wealth states
  const [wealthSource, setWealthSource] = useState("broker");
  const [wealthMode, setWealthMode] = useState("update");

  // Money states
  const [moneySource, setMoneySource] = useState("bank");

  const [recentImports, setRecentImports] = useState([]);

  const [review, setReview] = useState(null);
  const [undo, setUndo] = useState(null);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);

  const handleAngelOneImport = async (file) => {
    const id = ++request.current;
    setBusy(true);
    try {
      const { parseAngelOneHoldingsFile, buildAngelOneAssetEntries } = await import("../../services/angelOneImportService");
      const entries = buildAngelOneAssetEntries(await parseAngelOneHoldingsFile(file), currency);
      if (id !== request.current) return;
      if (!entries?.length) {
        notifyApp("No valid holdings found.", "warning");
        return;
      }
      onImportHoldings?.(entries, wealthMode);
      setRecentImports(prev => [{ id: Date.now(), title: file.name, count: entries.length, type: 'wealth', date: new Date() }, ...prev]);
      notifyApp(`Imported ${entries.length} holding${entries.length !== 1 ? "s" : ""}.`, "success");
    } catch (error) {
      if (id === request.current) notifyApp(error.name === "ChunkLoadError"
        ? "Importer unavailable. Reconnect and try again." : "Choose a valid Angel One Excel file.", "error");
    } finally {
      if (id === request.current) setBusy(false);
    }
  };

  const handleHdfcImport = async file => {
    const id = ++request.current;
    setBusy(true);
    try {
      const rows = await parseHdfcStatementFile(file);
      if (id !== request.current) return;
      if (!rows.length) notifyApp("No transactions found.", "warning");
      else setReview({ rows, title: file.name });
    } catch (error) {
      if (id === request.current) notifyApp(error.name === "ChunkLoadError"
        ? "Spreadsheet tools unavailable. Reconnect and try again." : "Choose an HDFC CSV or Excel statement up to 10 MB.", "error");
    } finally {
      if (id === request.current) setBusy(false);
    }
  };

  function confirmStatement(batch, id, count) {
    onImportStatement(batch);
    setRecentImports(prev => [{ id, title: review.title, count, type: "money", date: new Date() }, ...prev]);
    setReview(null);
    notifyApp("Added " + count + " entries. You can undo this on the Import page.", "success");
  }

  return (
    <PageSection $isMobile={isMobile}>
      {busy && <div role="status">Reading file…</div>}
      {review && <StatementReview rows={review.rows} incomes={incomes} expenses={expenses}
        onDismiss={() => setReview(null)} onConfirm={confirmStatement} />}
      {undo && <Modal title="Undo statement import?" onDismiss={() => setUndo(null)} actions={
        <>
          <Button variant="text" onClick={() => setUndo(null)}>Cancel</Button>
          <Button onClick={() => {
            onUndoStatement(undo.id);
            setRecentImports(items => items.filter(item => item.id !== undo.id));
            setUndo(null);
          }}>Undo import</Button>
        </>
      }>
        Remove the {undo.count} entries added from {undo.title}? Earlier records will stay unchanged.
      </Modal>}
      <PageHeader $isMobile={isMobile} style={{ flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
        <PageTitle title="Import" subtitle="Bulk import assets, income & expenses" />
      </PageHeader>

      <div style={{ display: "flex", gap: "10px", marginBottom: "20px", flexWrap: "wrap" }}>
        <button
          onClick={() => setActiveTab('wealth')}
          style={{
            ...buttonStyles.primary,
            background: activeTab === 'wealth' ? buttonStyles.primary.background : "var(--md-sys-color-surface-container-highest)",
            border: activeTab === 'wealth' ? buttonStyles.primary.border : "1px solid var(--md-sys-color-outline-variant)",
            boxShadow: activeTab === 'wealth' ? buttonStyles.primary.boxShadow : "none",
            color: activeTab === 'wealth' ? "var(--md-sys-color-on-primary)" : "var(--md-sys-color-on-surface-variant)"
          }}
        >
          Assets
        </button>
        <button
          onClick={() => setActiveTab('money')}
          style={{
            ...buttonStyles.primary,
            background: activeTab === 'money' ? buttonStyles.primary.background : "var(--md-sys-color-surface-container-highest)",
            border: activeTab === 'money' ? buttonStyles.primary.border : "1px solid var(--md-sys-color-outline-variant)",
            boxShadow: activeTab === 'money' ? buttonStyles.primary.boxShadow : "none",
            color: activeTab === 'money' ? "var(--md-sys-color-on-primary)" : "var(--md-sys-color-on-surface-variant)"
          }}
        >
          Income & Expenses
        </button>
      </div>

      <div style={{ background: "var(--md-sys-color-surface-container-low)", borderRadius: "16px", border: "1px solid var(--md-sys-color-outline-variant)", padding: isMobile ? 20 : 32, paddingBottom: 40 }}>
        {activeTab === 'wealth' && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16 }}>
              <PillToggle
                options={[{label: "Import from Broker", value: "broker"}, {label: "Standard Import", value: "standard"}]}
                selected={wealthSource}
                onChange={setWealthSource}
              />
              {wealthSource === 'broker' && (
                <PillToggle
                  options={[{label: "Append", value: "append"}, {label: "Update by Name", value: "update"}]}
                  selected={wealthMode}
                  onChange={setWealthMode}
                />
              )}
            </div>

            {wealthSource === 'broker' && (
              <div style={{ background: "rgba(14, 165, 233, 0.05)", padding: "12px 16px", borderRadius: 8, fontSize: 13, color: "var(--md-sys-color-on-surface)", border: "1px solid rgba(14, 165, 233, 0.2)" }}>
                <strong style={{ color: "var(--md-sys-color-primary)" }}>{wealthMode === 'update' ? 'Update by Name mode: ' : 'Append mode: '}</strong>
                {wealthMode === 'update'
                  ? "Assets whose names match existing ones will have their value, quantity, and price updated. Assets not in this file are left untouched, and new names are added as fresh entries."
                  : "All assets in the file will be added as new entries. Existing assets remain untouched."}
              </div>
            )}

            <div>
              <h3 style={{ margin: "0 0 16px 0", color: "var(--md-sys-color-on-surface)", fontSize: 18 }}>Upload holdings file</h3>
              {wealthSource === 'broker' ? (
                <Dropzone
                  accept=".xls,.xlsx"
                  onDropFile={handleAngelOneImport}
                  title="Drag & drop your file here"
                  subtitle="or click to browse · Excel · up to 2,000 rows"
                />
              ) : (
                <Dropzone
                  accept=".csv,.xls,.xlsx"
                  onDropFile={() => notifyApp("Standard import coming soon!", "warning")}
                  title="Drag & drop your custom file here"
                  subtitle="or click to browse · CSV, Excel"
                />
              )}
            </div>

            {wealthSource === 'broker' && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 14, color: "var(--md-sys-color-on-surface-variant)" }}>Choose an Angel One holdings report.</div>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--md-sys-color-on-surface-variant)", fontWeight: 600, textTransform: "uppercase" }}>Broker</span>
                  <div style={{ background: "var(--md-sys-color-surface-container-highest)", padding: "6px 12px", borderRadius: 6, fontSize: 13, color: "var(--md-sys-color-on-surface)", fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="up" size={20} /> Angel One
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'money' && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16 }}>
              <PillToggle
                options={[{label: "Import from Bank", value: "bank"}, {label: "Standard Import", value: "standard"}]}
                selected={moneySource}
                onChange={setMoneySource}
              />
            </div>

            <div>
              <h3 style={{ margin: "0 0 16px 0", color: "var(--md-sys-color-on-surface)", fontSize: 18 }}>Upload statement</h3>
              {moneySource === 'bank' ? (
                <Dropzone
                  accept=".csv,.xls,.xlsx"
                  onDropFile={handleHdfcImport}
                  title="Drag & drop your file here"
                  subtitle="or click to browse · HDFC CSV or Excel · up to 10 MB"
                />
              ) : (
                <Dropzone
                  accept=".csv,.xls,.xlsx"
                  onDropFile={() => notifyApp("Standard import coming soon!", "warning")}
                  title="Drag & drop your custom file here"
                  subtitle="or click to browse · CSV, Excel"
                />
              )}
            </div>

            {moneySource === 'bank' && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 14, color: "var(--md-sys-color-on-surface-variant)" }}>Review dates, amounts and possible duplicates before adding entries.</div>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
                  <span style={{ fontSize: 13, color: "var(--md-sys-color-on-surface-variant)", fontWeight: 600, textTransform: "uppercase" }}>Bank</span>
                  <div style={{ background: "var(--md-sys-color-surface-container-highest)", padding: "6px 12px", borderRadius: 6, fontSize: 13, color: "var(--md-sys-color-on-surface)", fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="wealth" size={20} /> HDFC Bank
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ marginTop: 40 }}>
        <h3 style={{ color: "var(--md-sys-color-on-surface)", fontSize: 16, margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: 8 }}>
          <Icon name="history" size={20} /> Recent imports
        </h3>
        {recentImports.length === 0 ? (
          <div style={{ padding: "24px", textAlign: "center", color: "var(--md-sys-color-on-surface-variant)", fontSize: 14, background: "var(--md-sys-color-surface-container-low)", borderRadius: 12, border: "1px dashed var(--md-sys-color-outline-variant)" }}>
            none yet
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {recentImports.map((imp) => (
              <div key={imp.id} style={{ display: "flex", flexWrap: "wrap", overflowWrap: "anywhere", gap: 8, justifyContent: "space-between", alignItems: "center", padding: "16px", background: "var(--md-sys-color-surface-container-low)", borderRadius: 12, border: "1px solid var(--md-sys-color-outline-variant)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ fontSize: 20 }}><Icon name={imp.type === "wealth" ? "up" : "wealth"} size={20} /></div>
                  <div>
                    <div style={{ color: "var(--md-sys-color-on-surface)", fontSize: 14, fontWeight: 500 }}>{imp.title}</div>
                    <div style={{ color: "var(--md-sys-color-on-surface-variant)", fontSize: 12, marginTop: 2 }}>
                      {imp.date.toLocaleTimeString()} · {imp.type === 'wealth' ? 'Broker' : 'Bank'}
                    </div>
                  </div>
                </div>
                <div style={{ color: "var(--md-sys-color-primary)", fontSize: 13, fontWeight: 600 }}>
                  +{imp.count} items
                </div>
                {imp.type === "money" && <Button variant="tonal" onClick={() => setUndo(imp)}>Undo</Button>}
              </div>
            ))}
          </div>
        )}
      </div>
    </PageSection>
  );
}
