import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { useTheme } from "../../design-system/theme/ThemeProvider";
import { formatCurrency } from "../../utils/formatCurrency";

const tooltipStyle = {
  contentStyle: { background: "var(--md-sys-color-surface-container-high)", borderColor: "var(--md-sys-color-outline-variant)", borderRadius: 16 },
  itemStyle: { color: "var(--md-sys-color-on-surface)" },
};

export default function AllocationChart({ data, currency, animate, centerLabel, centerValue }) {
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  return (
    <div style={{ position: "relative" }} inert aria-hidden="true">
      <ResponsiveContainer width="100%" height={190}>
        <PieChart>
          <Pie stroke="var(--md-sys-color-surface-container-low)" strokeWidth={3} data={data} dataKey="value"
            cx="50%" cy="50%" outerRadius={72} innerRadius={46} isAnimationActive={animate}>
            {data.map((slice, index) => <Cell key={`${slice.name}-${index}`} fill={slice.color} />)}
          </Pie>
          <Tooltip {...tooltipStyle} formatter={value => privacyBlur ? "Hidden" : formatCurrency(value, currency)} />
        </PieChart>
      </ResponsiveContainer>
      {centerValue && (
        <div className="wt-donut-center">
          {centerLabel && <span>{centerLabel}</span>}
          <strong className="money">{privacyBlur ? "••••" : centerValue}</strong>
        </div>
      )}
    </div>
  );
}
