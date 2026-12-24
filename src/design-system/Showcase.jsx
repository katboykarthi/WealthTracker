import { useRef, useState } from "react";
import ThemePicker from "../features/settings/appearance/ThemePicker";
import { Button, ChoiceGroup, ConnectedGroup, Progress, Switch, TextField } from "./components/Controls";
import { Modal, BottomSheet } from "./components/Modal";
import { ChoiceMenu } from "./components/ChoiceMenu";
import { Checkbox } from "./components/Checkbox";
import { FilterChip, InputChip } from "./components/Chips";
import "./showcase.css";

export default function Showcase() {
  const [overlay, setOverlay] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [progress, setProgress] = useState("60");
  const [name, setName] = useState("");
  const [sort, setSort] = useState("high");
  const [imported, setImported] = useState(false);
  const [sample, setSample] = useState(true);
  const [rows, setRows] = useState([true, false]);
  const controls = useRef(null);
  const dismiss = () => setOverlay("");
  const Dialog = overlay === "Sheet" ? BottomSheet : Modal;
  return (
    <main className="wt-showcase">
      <header><h1>Design system</h1><ThemePicker /></header>
      <section>
        <h2>Color roles</h2>
        <div className="wt-samples">
          {["primary", "secondary", "tertiary", "success", "error", "warning", "info"].map(role =>
            <div key={role} style={{ background: "var(--md-sys-color-" + role + "-container)",
              color: "var(--md-sys-color-on-" + role + "-container)" }}>
              <span style={{ background: "var(--md-sys-color-" + role + ")" }} />{role}
            </div>
          )}
        </div>
      </section>
      <section>
        <h2>Controls</h2>
        <ConnectedGroup>
          <Switch icon="plan" label="Show progress" description="Toggle the example below"
            checked={enabled} onChange={setEnabled} />
          <Switch icon="money" label="Disabled" checked={false} disabled />
        </ConnectedGroup>
        {enabled && <>
          <ChoiceGroup label="Example progress" value={progress} onChange={setProgress}
            options={["0", "30", "60", "100"].map(id => ({ id, label: id + "%" }))} />
          <Progress label="Example" value={Number(progress)} />
        </>}
        <TextField label="Example name" value={name} onChange={e => setName(e.target.value)}
          hint="Up to 12 characters" error={name.length > 12 ? "Shorten the name to 12 characters." : ""} />
      </section>
      <section>
        <h2 ref={controls} tabIndex={-1}>Menus and chips</h2>
        <ChoiceMenu label="Example order" value={sort} onChange={setSort} options={[
          { id: "high", label: "Highest amount" },
          { id: "unavailable", label: "Most recent", disabled: true },
          { id: "low", label: "Lowest amount" },
          { id: "long", label: "Earliest scheduled payment date first" },
        ]} />
        <div className="wt-chips" role="group" aria-label="Example filters">
          <FilterChip label="Imported" icon="history" selected={imported} onChange={setImported} />
          <FilterChip label="Unavailable" selected={false} disabled />
          {sample
            ? <InputChip label="Monthly household expenses" removeLabel="Remove Monthly household expenses"
                onRemove={() => { setSample(false); controls.current.focus(); }} />
            : <Button variant="text" onClick={() => { setSample(true); controls.current.focus(); }}>Restore example</Button>}
        </div>
      </section>
      <section>
        <h2>Selection</h2>
        <Checkbox checked={rows.every(Boolean)} mixed={rows[0] !== rows[1]}
          onChange={next => setRows([next, next])}>Select available records</Checkbox>
        {["Household purchases and recurring monthly payments", "Travel"].map((name, index) => (
          <Checkbox key={name} checked={rows[index]}
            onChange={next => setRows(rows.map((row, i) => i === index ? next : row))}>{name}</Checkbox>
        ))}
        <Checkbox disabled checked={false}>Unavailable until the date is corrected</Checkbox>
      </section>
      <section>
        <h2>Overlays</h2>
        <div className="wt-samples">
          <Button onClick={() => setOverlay("Dialog")}>Open dialog</Button>
          <Button variant="tonal" onClick={() => setOverlay("Sheet")}>Open sheet</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>
      {overlay && <Dialog title={overlay} onDismiss={dismiss} actions={<Button onClick={dismiss}>Done</Button>}>
        Check focus return, Escape and scrolling at narrow widths.
      </Dialog>}
    </main>
  );
}
