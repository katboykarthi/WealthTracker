import { useId, useState } from "react";
import Icon from "../../design-system/Icon";
import { FilterChip } from "../../design-system/components/Chips";
import { Button, Progress } from "../../design-system/components/Controls";
import { EmptyState } from "../../design-system/components/Finance";
import { useReducedMotion } from "../../design-system/motion/useReducedMotion";
import "./wrapped.css";

const MASK = "••••";
const SLIDE_TITLES = [
  "Cover",
  "Net worth trajectory",
  "Savings rate",
  "Income vs expenses",
  "Current portfolio mix",
  "Top categories and goals",
  "Share-safe summary",
];

function sparklinePoints(values = []) {
  if (!Array.isArray(values) || values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values.map((val, index) => {
    const x = (index / (values.length - 1)) * 300;
    const y = 76 - ((val - min) / span) * 64;
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
}

// Pure presentation: consumes pre-derived summary strings, never computes financial math or calls external APIs.
export function Wrapped2026({ summary, year = 2026, initialRedacted = false, onClose }) {
  const [slide, setSlide] = useState(0);
  const [redacted, setRedacted] = useState(Boolean(initialRedacted));
  const reduced = useReducedMotion();
  const headingId = useId();
  const total = SLIDE_TITLES.length;
  const amount = value => !value ? "—" : redacted ? MASK : value;

  if (!summary?.hasEnoughData) {
    return (
      <section className="wt-wrapped" aria-label={year + " Wrapped"} data-reduced={reduced}>
        <EmptyState icon="timeline" title={year + " Wrapped isn’t ready yet"}>
          <p>Save two {summary?.currency} snapshots or add dated income or expenses in {year}.</p>
          {onClose && <Button variant="tonal" onClick={onClose}>Back to workspace</Button>}
        </EmptyState>
      </section>
    );
  }

  const nw = summary.netWorth || {};
  const cf = summary.cashFlow || {};
  const alloc = summary.allocation || { slices: [] };
  const topCategories = summary.topCategories || [];
  const goals = summary.goals || { completedCount: 0, totalCount: 0 };
  const streaks = summary.streaks || { snapshotsSaved: 0, activeMonths: 0 };
  const isUp = nw.direction === "up";
  const trend = { up: "Upward trend", down: "Downward trend", flat: "Unchanged" }[nw.direction];
  const savings = cf.savingsRatePct == null ? "—" : cf.savingsRatePct + "%";
  const goalPct = goals.totalCount > 0 ? Math.round((goals.completedCount / goals.totalCount) * 100) : 0;
  const poly = sparklinePoints(nw.points);
  const rawRatio = typeof cf.incomeRatioPct === "string" && cf.incomeRatioPct.trim() !== ""
    ? Number(cf.incomeRatioPct) : cf.incomeRatioPct;
  const incomeWidth = Number.isFinite(rawRatio) ? Math.max(0, Math.min(100, rawRatio)) : null;

  function handleKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = rtl ? -1 : 1;
    if (event.key === "Escape" && onClose) {
      event.preventDefault();
      onClose();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSlide(current => Math.min(total - 1, Math.max(0, current + step)));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSlide(current => Math.min(total - 1, Math.max(0, current - step)));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSlide(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSlide(total - 1);
    }
  }

  return (
    // Keyboard arrow/Home/End/Escape shortcuts operate while focus is inside the recap region.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section className="wt-wrapped" aria-label={year + " Wrapped"} data-reduced={reduced} onKeyDown={handleKeyDown}>
      <div className="wt-wrapped-topbar">
        <span className="wt-caption" role="status">
          Slide {slide + 1} of {total}: {SLIDE_TITLES[slide]}
        </span>
        <FilterChip label="Hide amounts" icon="shield" selected={redacted} onChange={setRedacted} />
      </div>

      <div className="wt-wrapped-segments" role="progressbar" aria-label="Recap progress"
        aria-valuemin={1} aria-valuemax={total} aria-valuenow={slide + 1}>
        {SLIDE_TITLES.map((title, index) => (
          <span key={title} data-state={index < slide ? "done" : index === slide ? "current" : "todo"} />
        ))}
      </div>

      {slide === 0 && (
        <article className="wt-wrapped-card" data-tone="primary" aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow"><Icon name="timeline" size={18} />{year} Annual Recap · On-device</span>
          <div>
            <h2 id={headingId} className="wt-wrapped-hero">Your {year} in focus</h2>
            <p>Based on {summary.currency || "INR"} records{summary.through && " through " + summary.through}. Portfolio mix and goals show current values.</p>
          </div>
          <div className="wt-wrapped-bento">
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Active months</span>
              <strong>{streaks.activeMonths}</strong>
            </div>
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Snapshots saved</span>
              <strong>{streaks.snapshotsSaved}</strong>
            </div>
          </div>
        </article>
      )}

      {slide === 1 && (
        <article className="wt-wrapped-card" data-tone={isUp ? "success" : "secondary"} aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow">
            <Icon name={isUp ? "up" : nw.direction === "down" ? "down" : "timeline"} size={18} />
            Net worth · {trend || "History unavailable"}
          </span>
          <div>
            <h2 id={headingId} dir="ltr">{trend ? amount(nw.endLabel) : "Two snapshots needed"}</h2>
            {nw.range && <span className="wt-caption">{nw.range}</span>}
            {trend && <p>
              <strong dir="ltr">{nw.changePctLabel || "—"}</strong>{" "}
              (<span dir="ltr">{amount(nw.changeLabel)}</span> from <span dir="ltr">{amount(nw.startLabel)}</span>)
            </p>}
          </div>
          {poly && (
            <svg className="wt-wrapped-spark" viewBox="0 0 300 88" aria-hidden="true">
              <polyline fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"
                strokeLinejoin="round" points={poly} />
            </svg>
          )}
        </article>
      )}

      {slide === 2 && (
        <article className="wt-wrapped-card" data-tone="tertiary" aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow"><Icon name="savings" size={18} />Savings rhythm</span>
          <div>
            <h2 id={headingId} className="wt-wrapped-hero" dir="ltr">{savings}</h2>
            <p>{cf.savingsRatePct == null ? "A savings rate needs positive income and complete totals." : "Net cash flow as a share of income in " + year + "."}</p>
          </div>
          {cf.topMonthLabel && (
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Highest monthly net cash flow</span>
              <strong>{cf.topMonthLabel}</strong>
            </div>
          )}
        </article>
      )}

      {slide === 3 && (
        <article className="wt-wrapped-card" data-tone="secondary" aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow"><Icon name="wealth" size={18} />Cash flow balance</span>
          <h2 id={headingId}>Income vs expenses</h2>
          {incomeWidth !== null && <div className="wt-wrapped-bar" aria-hidden="true">
            <span style={{ inlineSize: incomeWidth + "%", background: "var(--md-sys-color-income)" }} />
            <span style={{ inlineSize: (100 - incomeWidth) + "%", background: "var(--md-sys-color-expense)" }} />
          </div>}
          {!cf.incomeLabel && <p>Complete cash flow totals are unavailable.</p>}
          <div className="wt-wrapped-bento">
            <div className="wt-wrapped-tile">
              <span className="wt-caption"><Icon name="income" size={14} /> Income</span>
              <strong dir="ltr">{amount(cf.incomeLabel)}</strong>
            </div>
            <div className="wt-wrapped-tile">
              <span className="wt-caption"><Icon name="expense" size={14} /> Expenses</span>
              <strong dir="ltr">{amount(cf.expenseLabel)}</strong>
            </div>
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Net retained</span>
              <strong dir="ltr">{amount(cf.netLabel)}</strong>
            </div>
          </div>
        </article>
      )}

      {slide === 4 && (
        <article className="wt-wrapped-card" data-tone="primary" aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow"><Icon name="wealth" size={18} />Current portfolio mix</span>
          <div>
            <h2 id={headingId}>{alloc.topCategory?.label || "Portfolio mix"}</h2>
            {alloc.shiftLabel && <p>{alloc.shiftLabel}</p>}
          </div>
          {alloc.slices.length > 0 && (
            <>
              <div className="wt-wrapped-bar" aria-hidden="true">
                {alloc.slices.map(slice => (
                  <span key={slice.label} style={{ inlineSize: slice.sharePct + "%", background: slice.colorToken }} />
                ))}
              </div>
              <ul className="wt-wrapped-list">
                {alloc.slices.map(slice => (
                  <li key={slice.label}>
                    <span className="wt-wrapped-meta">
                      <span className="wt-wrapped-dot" style={{ background: slice.colorToken }} aria-hidden="true" />
                      {slice.label}
                    </span>
                    <strong dir="ltr">{slice.sharePct}%</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
      )}

      {slide === 5 && (
        <article className="wt-wrapped-card" data-tone="tertiary" aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow"><Icon name="target" size={18} />Categories and goals</span>
          <h2 id={headingId}>{year} purchases before refunds</h2>
          {!topCategories.length && <p>No purchase breakdown available.</p>}
          {topCategories.length > 0 && (
            <ul className="wt-wrapped-list">
              {topCategories.map((item, index) => (
                <li key={item.label}>
                  <span>{redacted ? "Category " + (index + 1) : item.label}</span>
                  <span className="wt-wrapped-meta">
                    <strong dir="ltr">{amount(item.amountLabel)}</strong>
                    <span className="wt-caption" dir="ltr">{item.sharePct}%</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="wt-wrapped-tile">
            <span className="wt-caption">{goals.totalCount
              ? "Current goals achieved · " + goals.completedCount + " of " + goals.totalCount
              : "No current goals for " + summary.currency}</span>
            {goals.totalCount > 0 && <Progress label="Goals completed" value={goalPct} />}
            {goals.highlightLabel && <span className="wt-caption">{goals.highlightLabel}</span>}
          </div>
        </article>
      )}

      {slide === 6 && (
        <article className="wt-wrapped-card" data-tone="primary" aria-labelledby={headingId}>
          <span className="wt-wrapped-eyebrow">
            <Icon name="check" size={18} />
            {year} Share-safe summary {redacted ? "· Amounts hidden" : "· Amounts visible"}
          </span>
          <h2 id={headingId}>WealthTracker · {year}</h2>
          <div className="wt-wrapped-bento">
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Net worth change</span>
              <strong dir="ltr">{nw.changePctLabel || "—"}</strong>
            </div>
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Savings rate</span>
              <strong dir="ltr">{savings}</strong>
            </div>
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Largest current holding type</span>
              <strong>{alloc.topCategory?.label || "—"}</strong>
            </div>
            <div className="wt-wrapped-tile">
              <span className="wt-caption">Current goals achieved</span>
              <strong dir="ltr">{goals.totalCount ? goals.completedCount + "/" + goals.totalCount : "—"}</strong>
            </div>
          </div>
          <p className="wt-caption">
            Calculated on this device. Your usual tracker sync still applies.
          </p>
        </article>
      )}

      <div className="wt-wrapped-controls">
        <Button variant="tonal" disabled={slide === 0} onClick={() => setSlide(slide - 1)}>Previous</Button>
        <div className="wt-wrapped-nav-group">
          {slide === total - 1 ? (
            <>
              <Button variant="text" icon="reset" onClick={() => setSlide(0)}>Replay</Button>
              {onClose && <Button onClick={onClose}>Done</Button>}
            </>
          ) : (
            <Button onClick={() => setSlide(slide + 1)}>{slide === 0 ? "Start recap" : "Next"}</Button>
          )}
        </div>
      </div>
    </section>
  );
}

export default Wrapped2026;
