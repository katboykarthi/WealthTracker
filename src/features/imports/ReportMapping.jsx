import { useEffect, useRef, useState } from "react";
import { Button, SelectField } from "../../design-system/components/Controls";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Modal } from "../../design-system/components/Modal";
import ColumnMappingReview from "./ColumnMappingReview";
import UploadPreview from "./UploadPreview";
import { layout, normalizeReport, reports } from "./reports";
import { feeComponents } from "./tradeCharges";
import { mappingSample, suggestColumns } from "./mappingAi";

const dates = [{ id: "dmy", label: "Day first or ISO" }, { id: "mdy", label: "Month first or ISO" }];
const signs = [
  { id: "split", label: "Separate debit and credit" },
  { id: "signed", label: "Signed amount (negative debit)" },
  { id: "direction", label: "Amount with direction" },
];

export default function ReportMapping({ file, onDismiss, onReview }) {
  const [index, setIndex] = useState(file.index);
  const [report, setReport] = useState(file.report);
  return <MappingForm key={report + index} {...{ file, index, report, onDismiss, onReview }}>
    <div className="wt-form-row">
      {!file.bank && <SelectField label="Report type" value={report} onChange={e => setReport(e.target.value)}>
        <option value="trade_book">Trade book</option>
        <option value="holdings_snapshot">Holdings snapshot</option>
        <option value="broker_ledger">Broker cash ledger</option>
      </SelectField>}
      <SelectField label="Header row" value={index} onChange={e => setIndex(Number(e.target.value))}>
        {file.rows.slice(0, 25).map((row, i) => row.length <= 100 && row.some(cell => String(cell).trim()) &&
          <option key={i} value={i}>{i + 1} · {row.slice(0, 4).join(" / ").slice(0, 70)}</option>)}
      </SelectField>
    </div>
  </MappingForm>;
}

function MappingForm({ file, index, report, children, onDismiss, onReview }) {
  const header = file.rows[index];
  const [{ headers, ...initial }] = useState(() => layout(header, report));
  const [mapping, setMapping] = useState(initial.mapping);
  const [suggestions, setSuggestions] = useState(initial.suggestions);
  const [format, setFormat] = useState("dmy");
  const [convention, setConvention] = useState(initial.convention);
  const [zeroFees, setZeroFees] = useState(false);
  const [combineFees, setCombineFees] = useState(false);
  const fees = report === "trade_book" && feeComponents(header);
  const [error, setError] = useState("");
  const [ai, setAi] = useState(() => ({
    provider: "your browser’s on-device model", redactedSample: mappingSample(header, report), consented: false,
  }));
  const active = useRef();
  useEffect(() => () => active.current?.abort(), []);
  const cash = report === "broker_ledger" || file.bank;

  function change(id, value) {
    if (ai?.busy) {
      active.current?.abort();
      active.current = null;
      setAi({ ...ai, consented: false, busy: false });
    }
    setError("");
    setMapping(current => ({ ...current, [id]: value }));
    setSuggestions(current => ({ ...current, [id]: null }));
    if (id === "fee") {
      setZeroFees(false);
      setCombineFees(false);
    }
  }

  async function request() {
    if (!ai.consented || ai.busy) return;
    const controller = new AbortController();
    active.current = controller;
    const timeout = setTimeout(() => controller.abort(), 20000);
    setAi({ ...ai, busy: true, error: "" });
    try {
      const result = await suggestColumns({ consent: ai.consented, sample: ai.redactedSample, signal: controller.signal });
      if (controller !== active.current) return;
      const additions = {};
      const notes = {};
      for (const [id, number] of Object.entries(result)) {
        const column = headers[number - 1];
        if (id in mapping || Object.values(mapping).includes(column)) continue;
        additions[id] = column;
        notes[id] = { reason: "On-device AI suggestion. Check before review." };
      }
      setMapping({ ...mapping, ...additions });
      setSuggestions({ ...suggestions, ...notes });
      setAi({ ...ai, consented: false, error: Object.keys(additions).length ? "" : "No additional matches." });
    } catch {
      if (controller !== active.current) return;
      setAi({ ...ai, consented: false, error: "On-device AI unavailable or response unusable." });
    } finally {
      clearTimeout(timeout);
    }
  }

  function review() {
    try {
      const rows = normalizeReport(file, { report, index, format, convention, mapping, zeroFees, combineFees });
      onReview({ rows, wealth: !file.bank, standard: file.bank, trades: report === "trade_book",
        ledger: report === "broker_ledger", mode: file.fallback ? file.mode : "update" });
    } catch (problem) { setError(problem.message); }
  }

  return <Modal title="Map report" wide onDismiss={onDismiss} actions={<>
    {error && <span className="wt-mapping-note" role="alert">{error}</span>}
    <Button variant="text" onClick={onDismiss}>Cancel</Button>
    <Button disabled={ai?.busy} onClick={review}>Review rows</Button>
  </>}>
    <div className="wt-form">
      {file.fallback && <p className="wt-mapping-note" role="status">
        The file opened, but the headings didn’t match the Angel One holdings format.
        Check the report type and header row, then match the columns below.
      </p>}
      <UploadPreview institution={file.bank ? "" : "Angel One"} fileType={file.type} reportType={report}
        worksheet={["CSV", "TSV"].includes(file.type) ? "" : "First worksheet"}
        notice={report === "broker_ledger" ? "Review only. No ledger movements will be posted." :
          "Confirm the layout and use one INR account per file. No changes until you confirm the selected rows."} />
      {children}
      {fees && !mapping.fee && (fees.ambiguous
        ? <p className="wt-mapping-note">Check for overlapping or unfamiliar charges. Map the complete total fees column.</p>
        : fees.parts.length ? <Checkbox checked={combineFees} onChange={value => { setCombineFees(value); setError(""); }}>
          Add these per-trade fees in INR · {fees.parts.map(part => headers[part.index]).join(", ")}.
          Each charge must have a value, including zero.
        </Checkbox> : <Checkbox checked={zeroFees} onChange={value => { setZeroFees(value); setError(""); }}>
          This report excludes fees. Use zero fees for these trades.
        </Checkbox>)}
      {fees && mapping.fee && fees.parts.length > 0 &&
        <p className="wt-mapping-note">Only the mapped total fees will be used. Check that it includes all charges.</p>}
      <ColumnMappingReview {...{ headers, mapping, suggestions }} fields={reports[report]}
        onChangeMapping={change} onRejectSuggestion={id => change(id, "")}
        dateFormat={format} dateFormats={report === "holdings_snapshot" && !mapping.asOf ? [] : dates} onChangeDateFormat={setFormat}
        signConvention={convention} signConventions={cash ? signs : []}
        onChangeSignConvention={value => { setConvention(value); setError(""); }}
        aiConsent={ai} onChangeConsent={consented => setAi({ ...ai, consented })}
        onRequestSuggestions={request} onDeclineAi={() => setAi(null)} />
    </div>
  </Modal>;
}
