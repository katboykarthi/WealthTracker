import React from "react";

// Kept as a compatibility name while the old liquid effect is replaced by a
// Material surface. Existing pages can migrate without a behaviour change.
export default function LiquidGlassCard({ children, style, className = "" }) {
  return (
    <section
      className={`expressive-card ${className}`}
      style={{ padding: "24px", ...style }}
    >
      {children}
    </section>
  );
}
