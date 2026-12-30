import { ShellContext } from "../../navigation/ShellStatus";
import { HelpAndInstallPanel } from "../../../workflow-ui/specialist-assets/HelpAndInstallPanel";
import { PreferencesAndChannelsPanel } from "../../../workflow-ui/specialist-assets/PreferencesAndChannelsPanel";
import { useOffline } from "../../../hooks/useOffline";
import { useContext, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useOverlayBack } from "../../../design-system/components/OverlayHistory";
import { ActionRow, Button, ChoiceGroup, ColorField, ConnectedGroup, FileInput, IconButton, Switch, TextField } from "../../../design-system/components/Controls";
import Icon from "../../../design-system/Icon";
import { useTheme } from "../../../design-system/theme/ThemeProvider";
import { backdropModes, defaults, modes, normalizeHex, seedOf, seeds } from "../../../design-system/theme/preferences";
import "./appearance.css";

const labels = { sage: "Sage", lavender: "Lavender", ocean: "Ocean", peach: "Peach", custom: "Custom" };
const modeNames = { system: "System", light: "Light", dark: "Dark", amoled: "AMOLED" };
const modeOptions = modes.map(id => ({ id, label: modeNames[id], icon: id }));
const backdropNames = { "pixel-live": "Pixel Live", rose: "Rose-Espresso", "market-grid": "Market Grid", matte: "Matte M3" };
const backdropIcons = { "pixel-live": "pixelLive", rose: "palette", "market-grid": "marketGrid", matte: "matte" };
const backdropOptions = backdropModes.map(id => ({ id, label: backdropNames[id], icon: backdropIcons[id] }));

function placePopover(trigger, popover) {
  if (!trigger || !popover) return;
  const rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const viewLeft = viewport?.offsetLeft ?? 0;
  const viewTop = viewport?.offsetTop ?? 0;
  const viewWidth = viewport?.width ?? document.documentElement.clientWidth;
  const viewHeight = viewport?.height ?? window.innerHeight;
  const gutter = 12;
  const rtl = getComputedStyle(trigger).direction === "rtl";
  const maxWidth = Math.min(384, Math.max(0, viewWidth - 2 * gutter));
  const width = Math.min(popover.offsetWidth || maxWidth, maxWidth);
  const preferredTop = Math.max(viewTop + gutter, Math.round(rect.bottom + 8));
  const endOffset = viewWidth >= 1024
    ? gutter
    : rtl
      ? Math.max(gutter, Math.min(rect.left - viewLeft, viewWidth - width - gutter))
      : Math.max(gutter, Math.min(viewLeft + viewWidth - rect.right, viewWidth - width - gutter));
  popover.style.setProperty("--wt-popover-top", `${preferredTop}px`);
  popover.style.insetBlockStart = `${preferredTop}px`;
  popover.style.insetInlineEnd = `${endOffset}px`;
  popover.style.maxBlockSize = `${Math.max(160, Math.round(viewTop + viewHeight - preferredTop - gutter))}px`;
}

function Preview({ accent, backdrop }) {
  return (
    <div className="wt-preview" data-backdrop={backdrop} aria-hidden="true">
      <div><span>Live preview</span><strong>{labels[accent]} · {backdropNames[backdrop] || backdropNames["pixel-live"]}</strong></div>
      <svg viewBox="0 0 200 96" preserveAspectRatio="xMaxYMid slice">
        <circle cx="118" cy="38" r="25" fill="var(--md-sys-color-on-primary-container)" />
        <path d="M18 96 Q52 36 82 51 T155 34 Q180 12 200 15 V96Z" fill="var(--md-sys-color-tertiary)" />
        <path d="M0 96 Q50 85 85 51 T158 56 Q177 77 200 67 V96Z" fill="var(--md-sys-color-secondary)" />
        <path d="M40 96 Q82 92 127 72 T200 54 V96Z" fill="var(--md-sys-color-primary)" />
      </svg>
    </div>
  );
}

function Appearance({ id, triggerRef, close, privacy }) {
  const headingId = useId();
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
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

  useOverlayBack(true, () => ({ dismiss: () => close() }));

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const trigger = triggerRef?.current;
    if (!dialog) return undefined;
    const supportsPopover = typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function";
    if (supportsPopover) {
      try {
        dialog.showPopover();
      } catch {
        dialog.setAttribute("open", "");
      }
    } else {
      dialog.setAttribute("open", "");
    }
    const reposition = event => {
      if (event?.type === "scroll" && event.target instanceof Node && dialog.contains(event.target)) return;
      placePopover(trigger, dialog);
    };
    reposition();
    closeBtnRef.current?.focus({ preventScroll: true });

    const onPointerDown = event => {
      const target = event.target;
      if (dialog.contains(target) || trigger?.contains(target)) return;
      close(undefined, false);
    };
    const onKeyDown = event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("scroll", reposition);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("scroll", reposition);
      if (supportsPopover && dialog.matches?.(":popover-open")) {
        try {
          dialog.hidePopover();
        } catch {
          dialog.removeAttribute("open");
        }
      } else {
        dialog.removeAttribute("open");
      }
    };
    // Close is recreated per render; keep mount/unmount tied to dialog lifecycle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggerRef]);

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

  const options = Object.entries(labels).map(([accentId, label]) => ({
    id: accentId,
    label,
    swatch: (
      <span className="wt-swatch" style={{ "--seed": seeds[accentId] || theme.customAccent }}>
        {theme.accent === accentId && <span><Icon name="check" size={16} /></span>}
      </span>
    ),
  }));

  return createPortal(
    <dialog
      ref={dialogRef}
      id={id}
      className="wt-appearance-popover"
      popover="manual"
      aria-labelledby={headingId}
    >
      <header>
        <h2 id={headingId}>Appearance</h2>
        <IconButton ref={closeBtnRef} icon="close" label="Close" onClick={() => close()} />
      </header>
      <div className="wt-popover-content">
        <div className="wt-appearance">
          <Preview accent={theme.accent} backdrop={theme.backdrop} />
          <ChoiceGroup label="Color mode" options={modeOptions} value={theme.mode} onChange={mode => update({ mode })} />
          <ChoiceGroup label="Background" options={backdropOptions} value={theme.backdrop} onChange={backdrop => update({ backdrop })} />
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
      </div>
      <footer>
        <Button variant="text" icon="reset" onClick={reset}>Reset</Button>
        <Button variant="text" onClick={() => close()}>Cancel</Button>
        <Button disabled={invalid || reading} onClick={event => {
          const rect = event.currentTarget?.getBoundingClientRect?.();
          const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
          if (privacy && hide !== privacy.privateView) privacy.changePrivacy(hide);
          close(commit(origin));
        }}>Apply</Button>
      </footer>
    </dialog>,
    document.body
  );
}

export default function ThemePicker({ privacy }) {
  const popoverId = useId();
  const triggerRef = useRef(null);
  const restoreFocusRef = useRef(true);
  const wasOpenRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [temporary, setTemporary] = useState(false);
  useLayoutEffect(() => {
    if (wasOpenRef.current && !open && restoreFocusRef.current && triggerRef.current?.isConnected) {
      triggerRef.current.focus({ preventScroll: true });
    }
    wasOpenRef.current = open;
  }, [open]);
  function close(persisted, restoreFocus = true) {
    restoreFocusRef.current = restoreFocus;
    if (persisted !== undefined) setTemporary(!persisted);
    setOpen(false);
  }
  return (
    <>
      <IconButton ref={triggerRef} icon="palette" label="Open theme settings" aria-haspopup="dialog"
        aria-expanded={open} aria-controls={open ? popoverId : undefined}
        onClick={() => {
          restoreFocusRef.current = true;
          setOpen(value => !value);
        }} />
      {open && <Appearance id={popoverId} triggerRef={triggerRef} close={close} privacy={privacy} />}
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
