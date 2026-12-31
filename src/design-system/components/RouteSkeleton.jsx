import "../motion/motion.css";

/**
 * Route-aware loading skeletons reserving real layout geometry so lazy routes
 * transition smoothly with zero CLS and clear loading announcements.
 */
export function RouteSkeleton({ variant = "default", label = "Loading page…" }) {
  return (
    <div className="wt-route-skeleton" data-variant={variant} role="status" aria-label={label}>
      <div className="wt-skeleton-block wt-skel-heading" />
      {variant === "dashboard" && (
        <>
          <div className="wt-skel-hero-grid">
            <div className="wt-skeleton-block" style={{ minBlockSize: 168 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 168 }} />
          </div>
          <div className="wt-skel-kpi-grid">
            <div className="wt-skeleton-block" style={{ minBlockSize: 108 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 108 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 108 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 108 }} />
          </div>
          <div className="wt-skel-chart-grid">
            <div className="wt-skeleton-block" style={{ minBlockSize: 220 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 220 }} />
          </div>
        </>
      )}
      {variant === "records" && (
        <>
          <div className="wt-skel-kpi-grid wt-skel-three">
            <div className="wt-skeleton-block" style={{ minBlockSize: 92 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 92 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 92 }} />
          </div>
          <div className="wt-skeleton-block" style={{ minBlockSize: 48 }} />
          <div className="wt-skel-rows">
            <div className="wt-skeleton-block" style={{ minBlockSize: 56 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 56 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 56 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 56 }} />
          </div>
        </>
      )}
      {variant === "analytics" && (
        <>
          <div className="wt-skel-kpi-grid wt-skel-three">
            <div className="wt-skeleton-block" style={{ minBlockSize: 92 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 92 }} />
            <div className="wt-skeleton-block" style={{ minBlockSize: 92 }} />
          </div>
          <div className="wt-skeleton-block" style={{ minBlockSize: 240 }} />
          <div className="wt-skeleton-block" style={{ minBlockSize: 160 }} />
        </>
      )}
      {variant === "default" && (
        <>
          <div className="wt-skeleton-block" style={{ minBlockSize: 180 }} />
          <div className="wt-skeleton-block" style={{ minBlockSize: 140 }} />
        </>
      )}
    </div>
  );
}
