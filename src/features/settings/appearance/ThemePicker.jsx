import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BottomSheet } from "../../../design-system/components/Modal";
import { Button, ChoiceGroup, ConnectedGroup, IconButton, Switch, TextField } from "../../../design-system/components/Controls";
import Icon from "../../../design-system/Icon";
import { useTheme } from "../../../design-system/theme/ThemeProvider";
import { defaults, modes, normalizeHex, seedOf, seeds } from "../../../design-system/theme/preferences";
import "./appearance.css";

const labels = { sage: "Sage", lavender: "Lavender", ocean: "Ocean", peach: "Peach", custom: "Custom" };
const modeNames = { system: "System", light: "Light", dark: "Dark", amoled: "AMOLED" };
const modeOptions = modes.map(id => ({ id, label: modeNames[id], icon: id }));

function Preview({ accent }) {
  return (
    <div className="wt-preview" aria-hidden="true">
      <div><span>Live preview</span><strong>{labels[accent]}</strong></div>
      <svg viewBox="0 0 200 96" preserveAspectRatio="xMaxYMid slice">
        <circle cx="118" cy="38" r="25" fill="var(--md-sys-color-on-primary-container)" />
        <path d="M18 96 Q52 36 82 51 T155 34 Q180 12 200 15 V96Z" fill="var(--md-sys-color-tertiary)" />
        <path d="M0 96 Q50 85 85 51 T158 56 Q177 77 200 67 V96Z" fill="var(--md-sys-color-secondary)" />
        <path d="M40 96 Q82 92 127 72 T200 54 V96Z" fill="var(--md-sys-color-primary)" />
      </svg>
    </div>
  );
}

function Appearance({ close }) {
  const { theme, preview, commit } = useTheme();
  const [hex, setHex] = useState(() => seedOf(theme));
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);
  const file = useRef(null);
  const invalid = !normalizeHex(hex);

  useLayoutEffect(() => () => {
    request.current++;
    preview(null);
  }, [preview]);

  function update(patch) {
    preview(previous => ({ ...(previous ?? theme), ...patch }));
  }

  function stopImage() {
    request.current++;
    setReading(false);
    setError("");
  }

  function choose(accent) {
    stopImage();
    setHex(seedOf({ ...theme, accent }));
    update({ accent });
  }

  function custom(value) {
    stopImage();
    setHex(value);
    const customAccent = normalizeHex(value);
    if (customAccent) update({ customAccent, accent: "custom" });
  }

  async function readImage(event) {
    const image = event.target.files?.[0];
    event.target.value = "";
    if (!image) return;
    const id = ++request.current;
    setReading(true);
    setError("");
    try {
      const { seedFromFile } = await import("./image");
      const color = await seedFromFile(image);
      if (id === request.current) custom(color);
    } catch (e) {
      if (id !== request.current) return;
      setReading(false);
      setError(e.name === "ChunkLoadError" ? "Image tools unavailable. Try again when connected." : e.message);
    }
  }

  function reset() {
    stopImage();
    setHex(seedOf(defaults));
    preview(defaults);
  }

  const options = Object.entries(labels).map(([id, label]) => ({
    id, label,
    swatch: (
      <span className="wt-swatch" style={{ "--seed": seeds[id] || theme.customAccent }}>
        {theme.accent === id && <span><Icon name="check" size={16} /></span>}
      </span>
    ),
  }));

  return (
    <BottomSheet title="Appearance" wide onDismiss={() => close()} actions={
      <>
        <Button variant="text" icon="reset" onClick={reset}>Reset</Button>
        <Button variant="text" onClick={() => close()}>Cancel</Button>
        <Button disabled={invalid || reading} onClick={() => close(commit())}>Apply</Button>
      </>
    }>
      <div className="wt-appearance">
        <Preview accent={theme.accent} />
        <ChoiceGroup label="Color mode" options={modeOptions} value={theme.mode} onChange={mode => update({ mode })} />
        <ChoiceGroup label="Palette" options={options} value={theme.accent} onChange={choose} swatches />
        <div className="wt-seed">
          <TextField label="Hex color" value={hex} spellCheck={false} autoComplete="off"
            error={invalid ? "Enter six hex digits, like #386A42." : ""}
            onChange={event => custom(event.target.value)} />
          <input aria-label="Custom accent color" type="color" value={seedOf(theme)}
            onChange={event => custom(event.target.value)} />
        </div>
        <ConnectedGroup>
          <button type="button" className="wt-image-row" onClick={() => file.current.click()}>
            <span className="wt-leading"><Icon name="image" size={20} /></span>
            <span>Pick from an image<span className="wt-caption">Processed on this device</span></span>
            <Icon name="add" size={20} />
          </button>
          <Switch icon="type" label="Use system font" description={theme.systemFont ? "Device default" : "Roboto Flex"}
            checked={theme.systemFont} onChange={systemFont => update({ systemFont })} />
        </ConnectedGroup>
        <input type="file" hidden ref={file} accept="image/jpeg,image/png,image/webp" onChange={readImage} />
        {error && <span className="wt-caption" role="alert">{error}</span>}
        <span className="wt-caption" role="status">{reading ? "Reading colors…" : "Changes apply only on this device."}</span>
      </div>
    </BottomSheet>
  );
}

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [temporary, setTemporary] = useState(false);
  function close(persisted) {
    if (persisted !== undefined) setTemporary(!persisted);
    setOpen(false);
  }
  return (
    <>
      <IconButton icon="palette" label="Open theme settings" aria-haspopup="dialog"
        aria-expanded={open} onClick={() => setOpen(true)} />
      {open && <Appearance close={close} />}
      {temporary && !open && createPortal(
        <div className="wt-storage-alert" role="alert">
          Device storage unavailable. This theme lasts for this session.
          <Button variant="text" onClick={() => setTemporary(false)}>Dismiss</Button>
        </div>,
        document.body
      )}
    </>
  );
}
