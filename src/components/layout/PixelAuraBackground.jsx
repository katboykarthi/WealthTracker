import { useLayoutEffect, useRef } from "react";
import "./pixel-aura.css";

const FALLBACK_PALETTE = {
  bg: "#07090e",
  primary: "134, 239, 172",
  info: "34, 211, 238",
  secondary: "167, 139, 250",
  error: "252, 165, 165",
  tertiary: "245, 158, 11",
};

function colorToRgb(value, fallback) {
  const raw = String(value || "").trim();
  const hex = raw.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }
  const rgb = raw.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgb) {
    return `${Math.round(Number(rgb[1]))}, ${Math.round(Number(rgb[2]))}, ${Math.round(Number(rgb[3]))}`;
  }
  return fallback;
}

function readThemePalette() {
  if (typeof window === "undefined" || typeof document === "undefined") return FALLBACK_PALETTE;
  const root = document.documentElement;
  const theme = root.dataset.theme;
  const style = getComputedStyle(root);
  const defaultBg = theme === "amoled" ? "#000000" : theme === "light" ? "#f4f7fb" : FALLBACK_PALETTE.bg;
  return {
    bg: style.getPropertyValue("--wt-bg-base").trim() || style.getPropertyValue("--md-sys-color-background").trim() || defaultBg,
    primary: colorToRgb(style.getPropertyValue("--md-sys-color-primary"), FALLBACK_PALETTE.primary),
    info: colorToRgb(style.getPropertyValue("--md-sys-color-info"), FALLBACK_PALETTE.info),
    secondary: colorToRgb(style.getPropertyValue("--md-sys-color-secondary"), FALLBACK_PALETTE.secondary),
    error: colorToRgb(style.getPropertyValue("--md-sys-color-error"), FALLBACK_PALETTE.error),
    tertiary: colorToRgb(style.getPropertyValue("--md-sys-color-tertiary"), FALLBACK_PALETTE.tertiary),
  };
}

// Soft breathing aurora orbs synced to active Material 3 palette roles (screen-blended).
const ORBS = [
  { x: 0.18, y: 0.2, r: 0.48, role: "primary", alpha: 0.28, speedX: 0.00045, speedY: 0.00038, phase: 0.0, px: 38 },
  { x: 0.8, y: 0.24, r: 0.46, role: "info", alpha: 0.24, speedX: 0.00032, speedY: 0.00042, phase: 1.7, px: -32 },
  { x: 0.62, y: 0.72, r: 0.52, role: "secondary", alpha: 0.24, speedX: 0.0004, speedY: 0.0003, phase: 3.1, px: 42 },
  { x: 0.24, y: 0.82, r: 0.42, role: "error", alpha: 0.15, speedX: 0.00036, speedY: 0.00034, phase: 4.5, px: -28 },
  { x: 0.48, y: 0.45, r: 0.4, role: "tertiary", alpha: 0.12, speedX: 0.00028, speedY: 0.00036, phase: 2.3, px: 24 },
];

// Flowing silk aurora ribbons layered over orbs with screen blending.
const RIBBONS = [
  { yBase: 0.58, amp: 52, freq: 0.0028, speed: 0.0006, role: "primary", alpha: 0.09, width: 140 },
  { yBase: 0.42, amp: 64, freq: 0.0022, speed: -0.00045, role: "secondary", alpha: 0.085, width: 160 },
  { yBase: 0.68, amp: 44, freq: 0.0034, speed: 0.0005, role: "info", alpha: 0.07, width: 120 },
];

function drawAuraFrame(ctx, width, height, elapsedMs, pointer, isLight, isAmoled, palette = FALLBACK_PALETTE) {
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = isAmoled ? "#000000" : palette.bg;
  ctx.fillRect(0, 0, width, height);

  const scale = isLight ? 0.3 : isAmoled ? 0.5 : 1;
  const dx = pointer.x - 0.5;
  const dy = pointer.y - 0.5;
  const minDim = Math.max(width, height);

  ctx.globalCompositeOperation = isLight ? "source-over" : "screen";

  for (let i = 0; i < ORBS.length; i++) {
    const orb = ORBS[i];
    const rgb = palette[orb.role] || FALLBACK_PALETTE.primary;
    const cx = (orb.x + Math.sin(elapsedMs * orb.speedX + orb.phase) * 0.11) * width + dx * orb.px;
    const cy = (orb.y + Math.cos(elapsedMs * orb.speedY + orb.phase) * 0.1) * height + dy * orb.px;
    const radius = orb.r * minDim * (0.94 + Math.sin(elapsedMs * 0.0007 + orb.phase) * 0.08);
    const alpha = orb.alpha * scale;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    grad.addColorStop(0.55, `rgba(${rgb}, ${alpha * 0.24})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let r = 0; r < RIBBONS.length; r++) {
    const rib = RIBBONS[r];
    const rgb = palette[rib.role] || FALLBACK_PALETTE.primary;
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${rgb}, ${rib.alpha * scale})`;
    ctx.lineWidth = rib.width;
    ctx.lineCap = "round";
    const step = Math.max(24, Math.floor(width / 28));
    for (let x = -step; x <= width + step; x += step) {
      const y = rib.yBase * height
        + Math.sin(x * rib.freq + elapsedMs * rib.speed) * rib.amp
        + Math.cos(x * rib.freq * 0.55 - elapsedMs * rib.speed * 0.7) * (rib.amp * 0.5)
        + dy * 24;
      if (x === -step) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function PixelLiveCanvas({ active }) {
  const canvasRef = useRef(null);

  // Use layout effect so switching to Pixel Live paints synchronously before View Transition snapshots.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return undefined;
    let ctx = null;
    try {
      ctx = canvas.getContext("2d", { alpha: false });
    } catch {
      ctx = null;
    }
    if (!ctx) return undefined;

    const motionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const transparencyQuery = window.matchMedia?.("(prefers-reduced-transparency: reduce)");
    let reduced = Boolean(motionQuery?.matches);
    let reducedTransparency = Boolean(transparencyQuery?.matches);
    let pageHidden = Boolean(document.hidden);
    let rafId = null;
    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    let palette = readThemePalette();
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const startTime = performance.now();

    const canAnimate = () => active && !reduced && !reducedTransparency && !pageHidden;

    const getThemeFlags = () => {
      const theme = document.documentElement.dataset.theme;
      return { isLight: theme === "light", isAmoled: theme === "amoled" };
    };

    const drawNow = elapsed => {
      const { isLight, isAmoled } = getThemeFlags();
      drawAuraFrame(ctx, width, height, elapsed, pointer, isLight, isAmoled, palette);
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth || 1280);
      height = Math.max(1, window.innerHeight || 720);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawNow(canAnimate() ? performance.now() - startTime : 0);
    };

    const onPointerMove = event => {
      if (!canAnimate() || event.pointerType === "touch") return;
      pointer.tx = event.clientX / Math.max(1, width);
      pointer.ty = event.clientY / Math.max(1, height);
    };

    const renderLoop = now => {
      pointer.x += (pointer.tx - pointer.x) * 0.03;
      pointer.y += (pointer.ty - pointer.y) * 0.03;
      drawNow(now - startTime);
      if (canAnimate()) {
        rafId = requestAnimationFrame(renderLoop);
      } else {
        rafId = null;
      }
    };

    const stopLoop = () => {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncLoop = (redrawStatic = false) => {
      if (canAnimate()) {
        if (rafId == null) rafId = requestAnimationFrame(renderLoop);
      } else {
        stopLoop();
        if (redrawStatic) drawNow(0);
      }
    };

    const onMotionChange = event => {
      reduced = Boolean(event.matches);
      syncLoop(reduced);
    };

    const onTransparencyChange = event => {
      reducedTransparency = Boolean(event.matches);
      syncLoop(reducedTransparency);
    };

    const onVisibilityChange = () => {
      pageHidden = Boolean(document.hidden);
      syncLoop(false);
    };

    const themeObserver = typeof MutationObserver === "function"
      ? new MutationObserver(() => {
        palette = readThemePalette();
        drawNow(canAnimate() ? performance.now() - startTime : 0);
      })
      : null;
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-accent", "data-backdrop", "style"],
    });

    let resizeObserver = null;
    if (typeof ResizeObserver === "function" && canvas.parentElement) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas.parentElement);
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery?.addEventListener?.("change", onMotionChange);
    transparencyQuery?.addEventListener?.("change", onTransparencyChange);

    resize();
    syncLoop(false);

    return () => {
      stopLoop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery?.removeEventListener?.("change", onMotionChange);
      transparencyQuery?.removeEventListener?.("change", onTransparencyChange);
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
    };
  }, [active]);

  return <canvas ref={canvasRef} className="wt-pixel-aura-canvas" />;
}

function ambientPhaseForHour(hour = new Date().getHours()) {
  if (hour >= 6 && hour < 17) return "day";
  if (hour >= 17 && hour < 21) return "dusk";
  return "night";
}

/**
 * Full-viewport fixed background supporting theme-synced modes:
 * - 'pixel-live': animated aurora canvas & ribbons tinted from active Material 3 roles
 * - 'night-window': zero-byte obsidian-midnight horizon glow with warm amber lighting
 * - 'teal-brass': 60-30-10 dark teal & cream backdrop with mustard CTA accent
 * - 'rose': warm ambient espresso/rose-taupe/cream mesh gradient (Dashboard V63)
 * - 'market-grid': wireframe grid with theme-synced corner glows & polylines
 * - 'matte': flat surface background with zero blur/canvas overhead
 */
export default function PixelAuraBackground({ mode = "pixel-live" }) {
  const ambientPhase = mode === "night-window" ? ambientPhaseForHour() : undefined;
  return (
    <div className="wt-pixel-aura" data-mode={mode} data-ambient-phase={ambientPhase} aria-hidden="true">
      {mode === "pixel-live" && <PixelLiveCanvas active />}
      {mode === "night-window" && <div className="wt-pixel-aura-window" />}
      {mode === "teal-brass" && <div className="wt-pixel-aura-teal" />}
      {mode === "rose" && <div className="wt-pixel-aura-rose" />}
      {mode === "market-grid" && (
        <div className="wt-pixel-aura-grid">
          <div className="wt-pixel-aura-glow-tl" />
          <div className="wt-pixel-aura-glow-br" />
          <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="marketWireGrid" width="52" height="52" patternUnits="userSpaceOnUse">
                <path className="wt-pixel-aura-grid-line" d="M 52 0 L 0 0 0 52" fill="none" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="1440" height="900" fill="url(#marketWireGrid)" />
            <polyline className="wt-pixel-aura-line-primary" points="0,720 180,620 340,650 560,480 780,500 1020,330 1440,220" fill="none" strokeWidth="2" />
            <polyline className="wt-pixel-aura-line-error" points="0,280 240,360 460,330 720,460 980,430 1240,580 1440,630" fill="none" strokeWidth="1.8" strokeDasharray="6 6" />
          </svg>
        </div>
      )}
      {mode !== "matte" && (
        <svg className="wt-pixel-aura-grain" xmlns="http://www.w3.org/2000/svg">
          <filter id="wtNoiseFilter">
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#wtNoiseFilter)" />
        </svg>
      )}
    </div>
  );
}
