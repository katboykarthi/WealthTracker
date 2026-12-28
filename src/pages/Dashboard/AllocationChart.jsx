import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { formatCurrency } from "../../utils/formatCurrency";

const tooltipStyle = {
  contentStyle: { background: "var(--md-sys-color-surface-container-high)", borderColor: "var(--md-sys-color-outline-variant)", borderRadius: 16 },
  itemStyle: { color: "var(--md-sys-color-on-surface)" },
};

export default function AllocationChart({ data, currency, animate }) {
  return <div inert aria-hidden="true">
    <ResponsiveContainer width="100%" height={180}>
      <PieChart>
        <Pie stroke="var(--md-sys-color-surface-container-low)" strokeWidth={3} data={data} dataKey="value"
          cx="50%" cy="50%" outerRadius={60} innerRadius={36} isAnimationActive={animate}>
          {data.map(slice => <Cell key={slice.name} fill={slice.color} />)}
        </Pie>
        <Tooltip {...tooltipStyle} formatter={value => formatCurrency(value, currency)} />
      </PieChart>
    </ResponsiveContainer>
  </div>;
}
