import { useEffect, useState } from "react";
import { DURATION, EASE, loadGsap } from "../motion/gsapMotion";
import { useReducedMotion } from "../motion/useReducedMotion";
import { useTheme } from "../theme/ThemeProvider";

const AMOUNT = /^([^\d]*)(\d[\d,]*(?:\.\d+)?)(\D*)$/;

/**
 * Counts up to a formatted figure. The exact original string is always shown at the end.
 * Cancels immediately and skips animation when privacy blur or reduced motion is active
 * so real figures never flash during count-up or page switches.
 */
export function AnimatedValue({ value, locale = "en-IN" }) {
  const [frame, setFrame] = useState(null);
  const reduced = useReducedMotion();
  const privacyBlur = Boolean(useTheme()?.privacyBlur);

  useEffect(() => {
    const match = typeof value === "string" && AMOUNT.exec(value);
    if (!match || reduced || privacyBlur || !window.matchMedia) {
      setFrame(null);
      return undefined;
    }
    const [, prefix, digits, suffix] = match;
    const decimals = digits.split(".")[1]?.length || 0;
    const format = new Intl.NumberFormat(locale,
      { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    let live = true;
    let tween;
    loadGsap().then(gsap => {
      if (!live || !gsap) return;
      const state = { n: 0 };
      tween = gsap.to(state, {
        n: Number(digits.replace(/,/g, "")),
        duration: DURATION.countUp,
        ease: EASE.countUp,
        onUpdate: () => {
          if (live) setFrame(prefix + format.format(state.n) + suffix);
        },
        onComplete: () => {
          if (live) setFrame(null);
        },
      });
    });
    return () => {
      live = false;
      tween?.kill();
      setFrame(null);
    };
  }, [value, reduced, privacyBlur, locale]);

  return privacyBlur ? value : (frame ?? value);
}
