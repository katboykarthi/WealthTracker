import "./segmented-bar.css";

const DEFAULT_TONES = [
  "var(--md-sys-color-primary)",
  "var(--md-sys-color-secondary)",
  "var(--md-sys-color-info)",
  "var(--md-sys-color-warning)",
  "var(--md-sys-color-outline)",
];

/**
 * Rounds positive segment shares to integer percentages that sum to exactly 100
 * via largest-remainder distribution, while labeling tiny positive slices "<1%".
 */
export function computeDistributionPercents(items = []) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (!total) return [];
  const raw = items.map((item, index) => {
    const exact = (item.value / total) * 100;
    const floor = Math.floor(exact);
    return { index, value: item.value, floor, rem: exact - floor };
  });
  let leftover = 100 - raw.reduce((sum, entry) => sum + entry.floor, 0);
  const ranked = [...raw].sort((a, b) => b.rem - a.rem || b.value - a.value || a.index - b.index);
  const rounded = raw.map(entry => entry.floor);
  for (const entry of ranked) {
    if (leftover <= 0) break;
    rounded[entry.index] += 1;
    leftover -= 1;
  }
  return rounded.map(pct => ({ pct, label: pct === 0 ? "<1%" : `${pct}%` }));
}

export const SEGMENT_TONES = DEFAULT_TONES;

/**
 * Accessible horizontal segmented distribution bar for compact Income source,
 * Expense category, and Portfolio allocation summaries. Zero external dependencies.
 */
export function SegmentedBar({ items = [], label = "Distribution", showValues = false, showLegend = true, formatValue }) {
  const valid = items.filter(item => Number.isFinite(item.value) && item.value > 0);
  const total = valid.reduce((sum, item) => sum + item.value, 0);
  if (!total) return null;
  const percents = computeDistributionPercents(valid);

  return (
    <div className="wt-seg-bar" role="region" aria-label={label}>
      <div className="wt-seg-track" aria-hidden="true">
        {valid.map((item, index) => {
          const pct = (item.value / total) * 100;
          return (
            <span
              key={item.key || item.label}
              className="wt-seg-slice"
              style={{
                flexGrow: pct,
                flexBasis: 0,
                background: item.color || DEFAULT_TONES[index % DEFAULT_TONES.length],
              }}
            />
          );
        })}
      </div>
      {showLegend && (
        <ul className="wt-seg-legend">
          {valid.map((item, index) => {
            const pctLabel = percents[index].label;
            return (
              <li key={item.key || item.label} className="wt-seg-legend-item">
                <span
                  className="wt-seg-dot"
                  aria-hidden="true"
                  style={{ background: item.color || DEFAULT_TONES[index % DEFAULT_TONES.length] }}
                />
                <span className="wt-seg-name">{item.label}</span>
                <span className="wt-seg-pct">
                  {showValues && formatValue ? formatValue(item.value) : pctLabel}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default SegmentedBar;
