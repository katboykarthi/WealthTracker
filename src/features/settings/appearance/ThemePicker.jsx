import { ShellContext } from "../../navigation/ShellStatus";
import { HelpAndInstallPanel } from "../../../workflow-ui/specialist-assets/HelpAndInstallPanel";
import { PreferencesAndChannelsPanel } from "../../../workflow-ui/specialist-assets/PreferencesAndChannelsPanel";
import { useOffline } from "../../../hooks/useOffline";
import { useContext, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BottomSheet } from "../../../design-system/components/Modal";
import { ActionRow, Button, ChoiceGroup, ColorField, ConnectedGroup, FileInput, IconButton, Switch, TextField } from "../../../design-system/components/Controls";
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

function Appearance({ close, privacy }) {
  const shell = useContext(ShellContext);
  const offline = useOffline();
  const [hide, setHide] = useState(privacy?.privateView ?? false);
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

  async function readImage([image]) {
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
        <Button disabled={invalid || reading} onClick={event => {
          const rect = event.currentTarget?.getBoundingClientRect?.();
          const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
          if (privacy && hide !== privacy.privateView) privacy.changePrivacy(hide);
          close(commit(origin));
        }}>Apply</Button>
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
          <ColorField label="Custom accent color" value={seedOf(theme)} onChange={custom} />
        </div>
        <ConnectedGroup>
          <ActionRow className="wt-image-row" onClick={() => file.current.click()}
            leading={<span className="wt-leading"><Icon name="image" size={20} /></span>}
            label="Pick from an image" description="Processed on this device"
            trailing={<Icon name="add" size={20} />} />
          <Switch icon="type" label="Use system font" description={theme.systemFont ? "Device default" : "Roboto Flex"}
            checked={theme.systemFont} onChange={systemFont => update({ systemFont })} />
        </ConnectedGroup>
        {privacy && <details>
          <summary>Privacy, help and installation</summary>
          <PreferencesAndChannelsPanel themeLabel={modeNames[theme.mode]} hideAmounts={hide}
            onToggleHideAmounts={setHide} channels={[
              { id: "device", label: "In-app notices", availability: "local_only" },
              { id: "external", label: "Email and push notifications", availability: "unavailable" },
            ]} />
          <p>Apply to hide the financial page on this device. Navigation stays available. Anyone with access to this screen can reveal the page.</p>
          {privacy.temporary && <p role="alert">Storage unavailable. Privacy changes last for this session.</p>}
          <HelpAndInstallPanel {...shell} offline={offline} guides={[
            { id: "imports", title: "Review an import", summary: "Check dates, currency and duplicate rows before confirming the import." },
            { id: "prices", title: "Check a valuation", summary: "Open Wealth and review the price source and observation date before saving a new value." },
            { id: "backup", title: "Recover a profile", summary: "Open Import, save a recovery copy and review the proposed changes before restoring." },
          ]} />
        </details>}
        <FileInput hidden ref={file} aria-label="Theme image" accept="image/jpeg,image/png,image/webp" onFiles={readImage} />
        {error && <span className="wt-caption" role="alert">{error}</span>}
        <span className="wt-caption" role="status">{reading ? "Reading colors…" : "Changes apply only on this device."}</span>
      </div>
    </BottomSheet>
  );
}

export default function ThemePicker({ privacy }) {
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
      {open && <Appearance close={close} privacy={privacy} />}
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
