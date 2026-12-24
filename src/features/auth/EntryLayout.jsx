import Icon from "../../design-system/Icon";
import ThemePicker from "../settings/appearance/ThemePicker";
import "./entry.css";

function WalletArt() {
  return (
    <svg className="wt-wallet" viewBox="0 0 340 264" aria-hidden="true">
      <path fill="var(--md-sys-color-secondary-container)" d="M145 18c41-13 66 22 93 24 53 4 88 48 73 95-5 16-19 27-20 49-2 55-64 76-106 55-29-15-44 8-85 2-52-8-62-47-55-84C54 108 16 90 55 59c23-19 49-5 90-41Z" />
      <g transform="rotate(-9 170 140)">
        <rect x="72" y="76" width="189" height="139" rx="28" fill="var(--md-sys-color-on-primary-container)" />
        <g transform="rotate(-14 166 110)">
          <rect x="97" y="47" width="138" height="93" rx="14" fill="var(--md-sys-color-tertiary)" />
          <path d="M114 64h48m-48 12h24" stroke="var(--md-sys-color-on-tertiary)" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g transform="rotate(12 172 113)">
          <rect x="112" y="70" width="128" height="80" rx="14" fill="var(--md-sys-color-tertiary-container)" />
          <circle cx="216" cy="91" r="10" fill="var(--md-sys-color-on-tertiary-container)" />
        </g>
        <path d="M72 103q8 11 27 11h141q25 0 25 26v53q0 28-29 28H98q-26 0-26-26Z" fill="var(--md-sys-color-primary)" />
        <rect x="204" y="143" width="70" height="47" rx="20" fill="var(--md-sys-color-primary-container)" />
        <circle cx="226" cy="166" r="7" fill="var(--md-sys-color-on-primary-container)" />
        <path d="M98 189v-14m17 14v-28m17 28v-44" stroke="var(--md-sys-color-on-primary)" strokeWidth="8" strokeLinecap="round"/>
      </g>
      <path d="M61 57q1 25 26 26-25 1-26 26-1-25-26-26 25-1 26-26M279 41q0 16 17 17-17 1-17 17-1-16-17-17 16-1 17-17" fill="var(--md-sys-color-tertiary)" />
      <circle cx="286" cy="207" r="8" fill="var(--md-sys-color-primary)" />
    </svg>
  );
}

export function EntryLayout({ title, description, loading, children }) {
  return (
    <main className="wt-entry">
      <header>
        <span><span className="wt-leading"><Icon name="wallet" /></span>WealthTracker</span>
        <ThemePicker />
      </header>
      <section data-loading={Boolean(loading)}>
        <div className="wt-illustration"><WalletArt /></div>
        <div className="wt-entry-copy">
          <div role={loading ? "status" : undefined}>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {loading && <div className="wt-loading" aria-hidden="true" />}
          {children}
        </div>
      </section>
    </main>
  );
}

export function EntryError({ children }) {
  return <div className="wt-entry-error" role="alert">{children}</div>;
}
