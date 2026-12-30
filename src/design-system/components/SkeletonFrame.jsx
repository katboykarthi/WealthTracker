import { useRef } from "react";
import { useGsapMotion } from "../motion/gsapMotion";
import "../motion/motion.css";

/**
 * Reserves exact dimensions while loading, then cross-fades content in
 * without layout shift (respecting prefers-reduced-motion).
 */
export function SkeletonFrame({ height = 180, label = "Loading content", loading = true, children }) {
  const ref = useRef(null);
  useGsapMotion(gsap => {
    if (!ref.current) return;
    gsap.fromTo(ref.current, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "power2.out", clearProps: "opacity" });
  }, [loading], ref);

  if (loading) {
    return (
      <div className="wt-skeleton-frame" style={{ minBlockSize: height }} role="status" aria-label={label}>
        <div className="wt-skeleton-block" style={{ blockSize: height }} />
      </div>
    );
  }
  return <div ref={ref} style={{ minBlockSize: height }}>{children}</div>;
}
