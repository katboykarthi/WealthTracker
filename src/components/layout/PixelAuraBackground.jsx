import { useEffect, useRef } from "react";
import "./pixel-aura.css";

// Soft breathing Android Pixel-style aurora orbs (screen-blended).
const ORBS = [
  { x: 0.18, y: 0.2, r: 0.48, rgb: "34, 197, 94", alpha: 0.28, speedX: 0.00045, speedY: 0.00038, phase: 0.0, px: 38 },
  { x: 0.8, y: 0.24, r: 0.46, rgb: "14, 165, 233", alpha: 0.24, speedX: 0.00032, speedY: 0.00042, phase: 1.7, px: -32 },
  { x: 0.62, y: 0.72, r: 0.52, rgb: "139, 92, 246", alpha: 0.26, speedX: 0.0004, speedY: 0.0003, phase: 3.1, px: 42 },
  { x: 0.24, y: 0.82, r: 0.42, rgb: "239, 68, 68", alpha: 0.16, speedX: 0.00036, speedY: 0.00034, phase: 4.5, px: -28 },
  { x: 0.48, y: 0.45, r: 0.4, rgb: "134, 239, 172", alpha: 0.12, speedX: 0.00028, speedY: 0.00036, phase: 2.3, px: 24 },
];

// Flowing silk aurora ribbons layered over orbs with screen blending.
const RIBBONS = [
  { yBase: 0.58, amp: 52, freq: 0.0028, speed: 0.0006, rgb: "134, 239, 172", alpha: 0.09, width: 140 },
  { yBase: 0.42, amp: 64, freq: 0.0022, speed: -0.00045, rgb: "167, 139, 250", alpha: 0.09, width: 160 },
  { yBase: 0.68, amp: 44, freq: 0.0034, speed: 0.0005, rgb: "14, 165, 233", alpha: 0.07, width: 120 },
];

function drawAuraFrame(ctx, width, height, elapsedMs, pointer, isLight, isAmoled) {
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = isAmoled ? "#000000" : isLight ? "#f4f7fb" : "#07090e";
  ctx.fillRect(0, 0, width, height);

  const scale = isLight ? 0.35 : isAmoled ? 0.5 : 1;
  const dx = pointer.x - 0.5;
  const dy = pointer.y - 0.5;
  const minDim = Math.max(width, height);

  ctx.globalCompositeOperation = isLight ? "source-over" : "screen";

  for (let i = 0; i < ORBS.length; i++) {
    const orb = ORBS[i];
    const cx = (orb.x + Math.sin(elapsedMs * orb.speedX + orb.phase) * 0.11) * width + dx * orb.px;
    const cy = (orb.y + Math.cos(elapsedMs * orb.speedY + orb.phase) * 0.1) * height + dy * orb.px;
    const radius = orb.r * minDim * (0.94 + Math.sin(elapsedMs * 0.0007 + orb.phase) * 0.08);
    const alpha = orb.alpha * scale;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${orb.rgb}, ${alpha})`);
    grad.addColorStop(0.55, `rgba(${orb.rgb}, ${alpha * 0.24})`);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let r = 0; r < RIBBONS.length; r++) {
    const rib = RIBBONS[r];
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${rib.rgb}, ${rib.alpha * scale})`;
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

  useEffect(() => {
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
    let reduced = Boolean(motionQuery?.matches);
    let rafId = null;
    let pointerRaf = null;
    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const startTime = performance.now();

    const getThemeFlags = () => {
      const theme = document.documentElement.dataset.theme;
      return { isLight: theme === "light", isAmoled: theme === "amoled" };
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth || 1280);
      height = Math.max(1, window.innerHeight || 720);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { isLight, isAmoled } = getThemeFlags();
      drawAuraFrame(ctx, width, height, performance.now() - startTime, pointer, isLight, isAmoled);
    };

    const onPointerMove = event => {
      if (!active || reduced || event.pointerType === "touch") return;
      pointer.tx = event.clientX / Math.max(1, width);
      pointer.ty = event.clientY / Math.max(1, height);
      if (pointerRaf == null) {
        pointerRaf = requestAnimationFrame(() => {
          pointerRaf = null;
        });
      }
    };

    const renderLoop = now => {
      pointer.x += (pointer.tx - pointer.x) * 0.03;
      pointer.y += (pointer.ty - pointer.y) * 0.03;
      const { isLight, isAmoled } = getThemeFlags();
      drawAuraFrame(ctx, width, height, now - startTime, pointer, isLight, isAmoled);
      if (active && !reduced) {
        rafId = requestAnimationFrame(renderLoop);
      } else {
        rafId = null;
      }
    };

    const onMotionChange = event => {
      reduced = Boolean(event.matches);
      if (reduced) {
        if (rafId != null) cancelAnimationFrame(rafId);
        rafId = null;
        const { isLight, isAmoled } = getThemeFlags();
        drawAuraFrame(ctx, width, height, 0, { x: 0.5, y: 0.5 }, isLight, isAmoled);
      } else if (active && rafId == null) {
        rafId = requestAnimationFrame(renderLoop);
      }
    };

    const themeObserver = typeof MutationObserver === "function"
      ? new MutationObserver(() => {
        if (!active || reduced) {
          const { isLight, isAmoled } = getThemeFlags();
          drawAuraFrame(ctx, width, height, 0, { x: 0.5, y: 0.5 }, isLight, isAmoled);
        }
      })
      : null;
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    let resizeObserver = null;
    if (typeof ResizeObserver === "function" && canvas.parentElement) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas.parentElement);
    }

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    motionQuery?.addEventListener?.("change", onMotionChange);

    resize();
    if (active && !reduced) {
      rafId = requestAnimationFrame(renderLoop);
    }

    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      if (pointerRaf != null) cancelAnimationFrame(pointerRaf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      motionQuery?.removeEventListener?.("change", onMotionChange);
      resizeObserver?.disconnect();
      themeObserver?.disconnect();
    };
  }, [active]);

  return <canvas ref={canvasRef} className="wt-pixel-aura-canvas" />;
}

/**
 * Full-viewport fixed background supporting three toggleable modes:
 * - 'pixel-live': animated Android Pixel-style Dark Aura canvas with silk ribbons & parallax
 * - 'market-grid': static obsidian wireframe grid with emerald/crimson corner glows & polylines
 * - 'matte': flat #121214 background with zero blur/canvas overhead
 */
export default function PixelAuraBackground({ mode = "pixel-live" }) {
  return (
    <div className="wt-pixel-aura" data-mode={mode} aria-hidden="true">
      {mode === "pixel-live" && <PixelLiveCanvas active />}
      {mode === "market-grid" && (
        <div className="wt-pixel-aura-grid">
          <div className="wt-pixel-aura-glow-tl" />
          <div className="wt-pixel-aura-glow-br" />
          <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="marketWireGrid" width="52" height="52" patternUnits="userSpaceOnUse">
                <path d="M 52 0 L 0 0 0 52" fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="1440" height="900" fill="url(#marketWireGrid)" />
            <polyline points="0,720 180,620 340,650 560,480 780,500 1020,330 1440,220" fill="none" stroke="rgba(134,239,172,0.3)" strokeWidth="2" />
            <polyline points="0,280 240,360 460,330 720,460 980,430 1240,580 1440,630" fill="none" stroke="rgba(252,165,165,0.24)" strokeWidth="1.8" strokeDasharray="6 6" />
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
