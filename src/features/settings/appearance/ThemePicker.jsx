import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useOverlayBack } from "../../../design-system/components/OverlayHistory";
import { ActionRow, Button, ChoiceGroup, ColorField, ConnectedGroup, FileInput, IconButton, Switch, TextField } from "../../../design-system/components/Controls";
import Icon from "../../../design-system/Icon";
import { animateMenuOpen } from "../../../design-system/motion/gsapMotion";
import { useTheme } from "../../../design-system/theme/ThemeProvider";
import { backdropCapabilities, backdropModes, defaults, modes, normalizeHex, seedOf, seeds } from "../../../design-system/theme/preferences";
import "./appearance.css";

const labels = { sage: "Sage", lavender: "Lavender", ocean: "Ocean", peach: "Peach", custom: "Custom" };
const modeNames = { system: "System", light: "Light", dark: "Dark", amoled: "AMOLED" };
const modeOptions = modes.map(id => ({ id, label: modeNames[id], icon: id }));
const backdropNames = { "pixel-live": "Pixel Live", "night-window": "Night Window", "teal-brass": "Teal & Mustard", rose: "Rose-Espresso", "market-grid": "Market Grid", matte: "Matte M3" };
const backdropIcons = { "pixel-live": "pixelLive", "night-window": "dark", "teal-brass": "savings", rose: "palette", "market-grid": "marketGrid", matte: "matte" };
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
  const maxWidth = Math.min(336, Math.max(0, viewWidth - 2 * gutter));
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
  const popRect = popover.getBoundingClientRect();
  if (popRect.width > 0) {
    const ox = Math.max(0, Math.min(popRect.width, Math.round(rect.left + rect.width / 2 - popRect.left)));
    const oy = Math.max(-24, Math.min(popRect.height, Math.round(rect.top + rect.height / 2 - popRect.top)));
    return `${ox}px ${oy}px`;
  }
  return rtl ? "top left" : "top right";
}

function Appearance({ id, triggerRef, close, privacy }) {
  const headingId = useId();
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const fileRef = useRef(null);
  const imageRequestRef = useRef(0);
  const { theme, preview, commit } = useTheme();
  const [hex, setHex] = useState(() => seedOf(theme));
  const [reading, setReading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [hideDetails, setHideDetails] = useState(Boolean(privacy?.privateView));

  const capability = backdropCapabilities[theme.backdrop] || backdropCapabilities["pixel-live"];
  const allowedModes = capability.modes;
  const hasModes = allowedModes.length > 0;
  const hasPalette = capability.supportsPalette;
  const invalidHex = hasPalette && theme.accent === "custom" && !normalizeHex(hex);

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
    const origin = reposition();
    animateMenuOpen(dialog, origin);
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
    imageRequestRef.current++;
    preview(null);
  }, [preview]);

  function stopImageRead() {
    imageRequestRef.current++;
    setReading(false);
    setImageError("");
  }

  function update(patch) {
    preview(previous => ({ ...(previous ?? theme), ...patch }));
  }

  function chooseBackdrop(backdrop) {
    const nextCap = backdropCapabilities[backdrop] || backdropCapabilities["pixel-live"];
    const nextMode = nextCap.modes.length > 0 && !nextCap.modes.includes(theme.mode)
      ? nextCap.modes[0]
      : theme.mode;
    update({ backdrop, mode: nextMode });
  }

  function chooseAccent(accent) {
    stopImageRead();
    setHex(seedOf({ ...theme, accent }));
    update({ accent });
  }

  function chooseCustomHex(value) {
    stopImageRead();
    setHex(value);
    const customAccent = normalizeHex(value);
    if (customAccent) update({ customAccent, accent: "custom" });
  }

  async function readImage([image]) {
    if (!image) return;
    const reqId = ++imageRequestRef.current;
    setReading(true);
    setImageError("");
    try {
      const { seedFromFile } = await import("./image");
      const color = await seedFromFile(image);
      if (reqId === imageRequestRef.current) chooseCustomHex(color);
    } catch (error) {
      if (reqId !== imageRequestRef.current) return;
      setReading(false);
      setImageError(error.name === "ChunkLoadError"
        ? "Image tools unavailable. Try again when connected."
        : error.message);
    }
  }

  function resetAll() {
    stopImageRead();
    setHex(seedOf(defaults));
    setHideDetails(false);
    preview(defaults);
  }

  const scopedModeOptions = modeOptions.map(option => ({
    ...option,
    disabled: !allowedModes.includes(option.id),
  }));

  const paletteOptions = Object.entries(labels).map(([accentId, label]) => ({
    id: accentId,
    label,
    swatch: (
      <span className="wt-swatch" style={{ "--seed": seeds[accentId] || theme.customAccent }}>
        {theme.accent === accentId && hasPalette && <span><Icon name="check" size={14} /></span>}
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
          <ChoiceGroup
            label="Background"
            options={backdropOptions}
            value={theme.backdrop}
            onChange={chooseBackdrop}
          />
          <ChoiceGroup
            label="Color mode"
            options={scopedModeOptions}
            value={theme.mode}
            disabled={!hasModes}
            hint={!hasModes ? "Not used by Rose-Espresso." : undefined}
            onChange={mode => update({ mode })}
          />
          <ChoiceGroup
            label="Palette"
            options={paletteOptions}
            value={theme.accent}
            disabled={!hasPalette}
            hint={!hasPalette ? "Fixed Rose-Espresso palette." : undefined}
            onChange={chooseAccent}
            swatches
          />
          {hasPalette && theme.accent === "custom" && (
            <div className="wt-seed">
              <TextField
                label="Hex color"
                value={hex}
                spellCheck={false}
                autoComplete="off"
                error={invalidHex ? "Enter six hex digits, like #386A42." : ""}
                onChange={event => chooseCustomHex(event.target.value)}
              />
              <ColorField label="Custom accent color" value={normalizeHex(hex) || seedOf(theme)} onChange={chooseCustomHex} />
            </div>
          )}
          <details className="wt-appearance-more">
            <summary>Customize & privacy</summary>
            <div className="wt-appearance-more-body">
              <ConnectedGroup>
                {hasPalette && (
                  <ActionRow
                    className="wt-image-row"
                    onClick={() => fileRef.current?.click()}
                    leading={<span className="wt-leading"><Icon name="image" size={20} /></span>}
                    label="Pick from an image"
                    description="Processed on this device, never stored"
                    trailing={<Icon name="add" size={20} />}
                  />
                )}
                <Switch
                  icon="type"
                  label="Use system font"
                  description={theme.systemFont ? "Device default" : "Roboto Flex"}
                  checked={Boolean(theme.systemFont)}
                  onChange={systemFont => update({ systemFont })}
                />
                {privacy && (
                  <Switch
                    icon="visibilityOff"
                    label="Hide financial details"
                    description="Removes amounts from screen and screen readers (shortcut: P)"
                    checked={hideDetails}
                    onChange={setHideDetails}
                  />
                )}
              </ConnectedGroup>
              {privacy?.temporary && (
                <span className="wt-caption" role="alert">Storage unavailable. Privacy setting lasts for this session.</span>
              )}
              {reading && <span className="wt-caption" role="status">Reading colors…</span>}
              {imageError && <span className="wt-caption" role="alert">{imageError}</span>}
              <FileInput hidden ref={fileRef} aria-label="Theme image" accept="image/jpeg,image/png,image/webp" onFiles={readImage} />
            </div>
          </details>
        </div>
      </div>
      <footer>
        <Button variant="text" icon="reset" onClick={resetAll}>Reset</Button>
        <Button variant="text" onClick={() => close()}>Cancel</Button>
        <Button disabled={invalidHex || reading} onClick={event => {
          if (privacy && hideDetails !== Boolean(privacy.privateView)) {
            privacy.changePrivacy(hideDetails);
          }
          const rect = event.currentTarget?.getBoundingClientRect?.();
          const origin = rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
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
