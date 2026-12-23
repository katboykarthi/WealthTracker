import { useState } from "react";
import ThemePicker from "../features/settings/appearance/ThemePicker";
import { Button, ChoiceGroup, ConnectedGroup, Progress, Switch, TextField } from "./components/Controls";
import { Modal, BottomSheet } from "./components/Modal";
import "./showcase.css";

export default function Showcase() {
  const [overlay, setOverlay] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [progress, setProgress] = useState("60");
  const [name, setName] = useState("");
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
