import { useEffect, useRef, useState } from "react";
import Icon from "../../design-system/Icon";
import styled from "@emotion/styled";
import { THEME_ACCENTS, THEME_MODES } from "../../styles";

const accentLabels = { sage: "Sage", lavender: "Lavender", ocean: "Ocean", peach: "Peach", custom: "Custom" };
const accentSwatches = { sage: "#7eb782", lavender: "#b99bed", ocean: "#59b9dd", peach: "#f19b75" };

const Popover = styled.div({
  position: "absolute", top: "calc(100% + 10px)", right: 0, zIndex: 400,
  maxHeight: "calc(100dvh - 100px)", overflowY: "auto",
  "@media (max-width: 767px)": { position: "fixed", top: "calc(68px + env(safe-area-inset-top, 0px))", right: 16 },
  width: "min(344px, calc(100vw - 32px))", padding: 16,
  borderRadius: 28, background: "var(--md-sys-color-surface-container-high)",
  border: "1px solid var(--md-sys-color-outline-variant)", boxShadow: "var(--elevation-2)",
  color: "var(--md-sys-color-on-surface)",
});
const IconButton = styled.button({
  width: 44, height: 44, borderRadius: "50%", border: "none", display: "grid", placeItems: "center",
  background: "var(--md-sys-color-surface-container-high)", color: "var(--md-sys-color-on-surface)",
  fontSize: 20, transition: "background var(--motion-short) ease, transform var(--motion-short) var(--motion-emphasized)",
  "&:hover": { background: "var(--md-sys-color-secondary-container)" },
});
const Segments = styled.div({ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 4, padding: 4, borderRadius: 16, background: "var(--md-sys-color-surface-container-highest)" });
const Segment = styled.button(({ $active }) => ({ border: "none", minHeight: 38, padding: "0 5px", borderRadius: 12, fontSize: 12, fontWeight: 700, color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)", background: $active ? "var(--md-sys-color-secondary-container)" : "transparent" }));
const Swatch = styled.button(({ $color, $active }) => ({ width: 40, height: 40, borderRadius: 14, border: $active ? "3px solid var(--md-sys-color-on-surface)" : "2px solid transparent", outline: $active ? "2px solid var(--md-sys-color-primary)" : "none", outlineOffset: 2, background: $color, transition: "transform var(--motion-short) var(--motion-emphasized)", "&:hover": { transform: "scale(1.08)" } }));

export default function ThemePicker({ theme, setTheme }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  const update = (next) => setTheme((current) => ({ ...current, ...next }));
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <IconButton type="button" aria-label="Open theme settings" aria-expanded={open} title="Theme settings" onClick={() => setOpen((value) => !value)}><Icon name="palette" /></IconButton>
      {open && (
        <Popover role="dialog" aria-label="Theme settings">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14 }}>
            <div><div style={{ fontSize: 17, fontWeight: 760 }}>Appearance</div><div style={{ marginTop: 3, fontSize: 12, color: "var(--md-sys-color-on-surface-variant)" }}>Saved on this device</div></div>
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--md-sys-color-on-surface-variant)", marginBottom: 7 }}>Color mode</div>
          <Segments>{THEME_MODES.map((mode) => <Segment key={mode} type="button" aria-pressed={theme.mode === mode} $active={theme.mode === mode} onClick={() => update({ mode })}>{mode === "system" ? "System" : mode[0].toUpperCase() + mode.slice(1)}</Segment>)}</Segments>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--md-sys-color-on-surface-variant)", margin: "18px 0 9px" }}>Tonal palette</div>
          <div style={{ display: "flex", gap: 13, alignItems: "center", flexWrap: "wrap" }}>
            {THEME_ACCENTS.map((accent) => <div key={accent} style={{ display: "grid", gap: 5, justifyItems: "center" }}><Swatch type="button" aria-pressed={theme.accent === accent} $color={accentSwatches[accent]} $active={theme.accent === accent} onClick={() => update({ accent })} aria-label={`${accentLabels[accent]} palette`} /><span style={{ fontSize: 10, color: "var(--md-sys-color-on-surface-variant)" }}>{accentLabels[accent]}</span></div>)}
            <div style={{ display: "grid", gap: 5, justifyItems: "center" }}><input aria-label="Custom accent color" type="color" value={theme.customAccent} onChange={(event) => update({ accent: "custom", customAccent: event.target.value })} style={{ width: 40, height: 40, padding: 0, border: "none", background: "transparent", borderRadius: 14, cursor: "pointer" }} /><span style={{ fontSize: 10, color: "var(--md-sys-color-on-surface-variant)" }}>Custom</span></div>
          </div>
        </Popover>
      )}
    </div>
  );
}
