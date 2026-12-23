import Icon from "../../design-system/Icon";
import { generateInsights } from "./allocationHelpers";

export default function AllocationInsights({ rows }) {
  const count = rows.filter(row => Math.abs(row.gapPct) > 5 + 1e-10).length;
  return (
    <section className="wt-finance-panel wt-allocation-insights">
      <h2>Allocation insights</h2>
      {count > 0 && (
        <div className="wt-allocation-notice">
          <Icon name="target" />
          <span>{count} {count === 1 ? "category is" : "categories are"} more than 5 percentage points from target.</span>
        </div>
      )}
      {generateInsights(rows).map(({ title, detail }) => (
        <div key={title}>
          <strong>{title}</strong>
          <span className="wt-caption">{detail}</span>
        </div>
      ))}
    </section>
  );
}
