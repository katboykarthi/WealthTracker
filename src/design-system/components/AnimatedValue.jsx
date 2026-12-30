import { useEffect, useState } from "react";
import { loadGsap } from "../motion/gsapMotion";
import { useReducedMotion } from "../motion/useReducedMotion";

const AMOUNT = /^([^\d]*)(\d[\d,]*(?:\.\d+)?)(\D*)$/;

/** Counts up to a formatted figure. The exact original string is always shown at the end. */
export function AnimatedValue({ value, locale = "en-IN" }) {
  const [frame, setFrame] = useState(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const match = typeof value === "string" && AMOUNT.exec(value);
    if (!match || reduced || !window.matchMedia) return undefined;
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
        n: Number(digits.replace(/,/g, "")), duration: 0.6, ease: "power3.out",
        onUpdate: () => setFrame(prefix + format.format(state.n) + suffix),
        onComplete: () => setFrame(null),
      });
    });
    return () => { live = false; tween?.kill(); setFrame(null); };
  }, [value, reduced, locale]);

  return frame ?? value;
}
