import Icon from "../../design-system/Icon";
import ThemePicker from "../settings/appearance/ThemePicker";
import "./entry.css";

function VaultArt() {
  return (
    <div className="wt-entry-depth" aria-hidden="true">
      <div className="wt-entry-backdrop-word">WEALTHTRACKER</div>
      <svg className="wt-vault-art" viewBox="0 0 420 320" focusable="false">
        <defs>
          <linearGradient id="wtVaultGlow" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--wt-cream-30)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--wt-cream-30)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--wt-cream-30)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Cinemagraph rising ambient light trails — the only moving layer. */}
        <g className="wt-cinemagraph-streams">
          <path className="wt-cinemagraph-stream" style={{ "--delay": "0s" }} d="M138 112 C126 78, 152 52, 136 18" />
          <path className="wt-cinemagraph-stream" style={{ "--delay": "2s" }} d="M210 104 C224 68, 198 44, 212 12" />
          <path className="wt-cinemagraph-stream" style={{ "--delay": "4s" }} d="M282 114 C268 82, 294 56, 278 22" />
        </g>

        {/* Sculpted layered portfolio cards resting in the teal vault. */}
        <g transform="rotate(-11 190 156)">
          <rect x="108" y="88" width="196" height="120" rx="24" fill="var(--wt-cream-30)" opacity="0.92" />
          <rect x="132" y="114" width="64" height="10" rx="5" fill="var(--wt-teal-60)" opacity="0.22" />
          <rect x="132" y="134" width="96" height="8" rx="4" fill="var(--wt-teal-60)" opacity="0.14" />
        </g>
        <g transform="rotate(8 232 162)">
          <rect x="136" y="102" width="196" height="120" rx="24" fill="var(--wt-teal-60-elevated)" />
          <rect x="160" y="128" width="44" height="30" rx="8" fill="var(--wt-cream-30)" opacity="0.18" />
          <path d="M164 190 L204 168 L242 178 L292 142" fill="none" stroke="var(--wt-cream-30)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.72" />
        </g>

        {/* Primary sculpted wallet body */}
        <rect x="78" y="146" width="264" height="136" rx="28" fill="var(--wt-teal-60-deep)" />
        <path d="M78 174 C78 158 90 146 106 146 H314 C330 146 342 158 342 174 V188 H78 Z" fill="var(--wt-cream-30)" opacity="0.06" />
        <rect x="268" y="194" width="74" height="44" rx="22" fill="var(--wt-teal-60-elevated)" />
        <circle cx="292" cy="216" r="7" fill="var(--wt-cream-30)" opacity="0.88" />

        {/* Quiet minimal bar motif */}
        <rect x="112" y="232" width="16" height="22" rx="8" fill="var(--wt-cream-30)" opacity="0.34" />
        <rect x="138" y="218" width="16" height="36" rx="8" fill="var(--wt-cream-30)" opacity="0.54" />
        <rect x="164" y="202" width="16" height="52" rx="8" fill="var(--wt-cream-30)" opacity="0.84" />
      </svg>

      {/* Plane 3 foreground element */}
      <div className="wt-entry-front-chip">
        <Icon name="verified" size={18} />
        <span>Local-first · Multi-currency</span>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    id: "net-worth",
    span: "wide",
    surface: "cream",
    icon: "timeline",
    title: "Net worth in one view",
    detail: "Assets, liabilities, and snapshot trends separated cleanly by currency.",
  },
  {
    id: "cash-flow",
    span: "single",
    surface: "teal",
    icon: "money",
    title: "Clear cash flow",
    detail: "Transfers excluded. Refunds offset spending accurately.",
  },
  {
    id: "privacy",
    span: "single",
    surface: "teal",
    icon: "shield",
    title: "Private by design",
    detail: "Ownership-scoped storage, instant blur, and offline shell.",
  },
  {
    id: "imports",
    span: "wide",
    surface: "cream",
    icon: "upload",
    title: "Safe imports & reconciliation",
    detail: "Review statements locally before posting, with duplicate checks and exact minor-unit math.",
  },
];

export function EntryLayout({ title, description, loading, showFeatures = false, headerAction = null, children }) {
  return (
    <main className="wt-entry" data-landing={showFeatures ? "true" : undefined}>
      <header className="wt-entry-header">
        <span className="wt-entry-brand">
          <span className="wt-leading" aria-hidden="true"><Icon name="wallet" size={18} /></span>
          <span>WealthTracker</span>
        </span>
        <div className="wt-entry-header-actions">
          {headerAction}
          <ThemePicker />
        </div>
      </header>

      <section className="wt-entry-hero" data-loading={Boolean(loading)}>
        <div className="wt-entry-scrim" aria-hidden="true" />
        <div className="wt-entry-hero-inner">
          <div className="wt-entry-copy">
            <div role={loading ? "status" : undefined}>
              <h1 className="wt-entry-title">{title}</h1>
              {description && <p className="wt-entry-subtitle">{description}</p>}
            </div>
            {loading && <div className="wt-loading" aria-hidden="true" />}
            <div className="wt-entry-cta">{children}</div>
          </div>
          <VaultArt />
        </div>
      </section>

      {showFeatures && (
        <section className="wt-entry-bento" aria-label="Key capabilities">
          <div className="wt-entry-bento-grid">
            {FEATURES.map(item => (
              <article
                key={item.id}
                className="wt-entry-tile"
                data-span={item.span}
                data-surface={item.surface}
              >
                <span className="wt-entry-tile-icon" aria-hidden="true"><Icon name={item.icon} size={22} /></span>
                <h2>{item.title}</h2>
                <p>{item.detail}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

export function EntryError({ children }) {
  return <div className="wt-entry-error" role="alert">{children}</div>;
}
