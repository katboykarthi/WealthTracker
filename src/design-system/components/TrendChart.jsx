import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "../motion/useReducedMotion";
import { formatBalance, formatCurrency } from "../../utils/formatting";

const axis = {
  tick: { fontSize: 12, fill: "var(--md-sys-color-on-surface-variant)" },
  axisLine: false, tickLine: false, minTickGap: 18,
};

export default function TrendChart({ data, currency, cashFlow = false, label, height = 240 }) {
  const animate = !useReducedMotion();
  return (
    <div role="img" aria-label={label} style={{ minWidth: 0, font: "var(--type-caption)" }}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} barSize={cashFlow && data.length === 1 ? 36 : undefined} accessibilityLayer={false} margin={{ top: 12, right: 10 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--md-sys-color-outline-variant)" />
          <XAxis {...axis} dataKey={cashFlow ? "month" : "chartKey"}
            tickFormatter={cashFlow ? undefined : (key => data.find(row => row.chartKey === key)?.chartTick ?? key)} />
          <YAxis {...axis} width={currency === "INR" ? 76 : 94} tickFormatter={value => formatCurrency(value, currency)} />
          <Tooltip isAnimationActive={animate} formatter={value => formatBalance(value, currency)}
            labelFormatter={(key, items) => items?.[0]?.payload?.tooltipLabel ?? key}
            cursor={{ fill: "var(--md-sys-color-surface-container-high)" }}
            contentStyle={{ background: "var(--md-sys-color-surface-container-high)", border: "1px solid var(--md-sys-color-outline)", borderRadius: 12 }}
            itemStyle={{ color: "var(--md-sys-color-on-surface)" }} />
          {cashFlow && <Legend itemSorter={null} />}
          {cashFlow && <Bar name="Income" dataKey="income" fill="var(--md-sys-color-income)" maxBarSize={36}
            radius={[6,6,0,0]} isAnimationActive={animate} />}
          {cashFlow && <Bar name="Expenses" dataKey="expense" fill="var(--md-sys-color-expense)" maxBarSize={36}
            radius={[6,6,0,0]} isAnimationActive={animate} />}
          <Line name={cashFlow ? "Net" : "Net worth"} dataKey={cashFlow ? "net" : "value"}
            type="monotone" stroke={cashFlow ? "var(--md-sys-color-info)" : "var(--md-sys-color-primary)"}
            strokeWidth={3} dot={{ r: 3 }} isAnimationActive={animate} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
