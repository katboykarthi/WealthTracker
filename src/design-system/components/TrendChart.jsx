import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "../motion/useReducedMotion";
import { useTheme } from "../theme/ThemeProvider";
import { formatBalance, formatCurrency } from "../../utils/formatting";

const axis = {
  tick: { fontSize: 12, fill: "var(--md-sys-color-on-surface-variant)" },
  axisLine: false,
  tickLine: false,
  minTickGap: 18,
};

function hasDuplicateLabels(ticks, format) {
  const seen = new Set();
  for (const tick of ticks) {
    const label = format(tick);
    if (seen.has(label)) return true;
    seen.add(label);
  }
  return false;
}

/**
 * Computes a clean Y-axis domain, evenly spaced distinct ticks, and tick formatter
 * so flat, single-value, or narrow datasets never display repeated rounded labels.
 */
export function computeYAxis(data, keys, currency) {
  const values = [];
  for (const row of data || []) {
    for (const key of keys) {
      const value = Number(row?.[key]);
      if (Number.isFinite(value)) values.push(value);
    }
  }
  if (values.length === 0) {
    return {
      domain: [0, 1],
      ticks: [0, 0.5, 1],
      formatter: value => formatCurrency(value, currency),
    };
  }

  let min = Math.min(...values);
  let max = Math.max(...values);

  if (min === max) {
    const pad = Math.max(Math.abs(min) * 0.05, 1);
    const low = min >= 0 && min - pad < 0 ? 0 : min - pad;
    const high = max + pad;
    const ticks = [low, min, high];
    const format = value => formatBalance(value, currency, false, Math.abs(high - low) < 10 ? 2 : 0);
    return {
      domain: [low, high],
      ticks: hasDuplicateLabels(ticks, format) ? [min] : ticks,
      formatter: format,
    };
  }

  const range = max - min;
  const pad = range * 0.1;
  const low = min >= 0 && min - pad < 0 ? 0 : min - pad;
  const high = max + pad;
  const steps = 4;
  const ticks = Array.from({ length: steps + 1 }, (_, i) => low + ((high - low) * i) / steps);

  let formatter = value => formatCurrency(value, currency);
  if (hasDuplicateLabels(ticks, formatter)) {
    for (const precision of [2, 3]) {
      const candidate = value => formatCurrency(value, currency, { precision });
      if (!hasDuplicateLabels(ticks, candidate)) {
        formatter = candidate;
        break;
      }
    }
  }
  if (hasDuplicateLabels(ticks, formatter)) {
    const exact = value => formatBalance(value, currency, false, range < 10 ? 2 : 0);
    formatter = exact;
  }

  const uniqueTicks = [];
  const seenLabels = new Set();
  for (const tick of ticks) {
    const lbl = formatter(tick);
    if (!seenLabels.has(lbl)) {
      seenLabels.add(lbl);
      uniqueTicks.push(tick);
    }
  }
  return { domain: [low, high], ticks: uniqueTicks, formatter };
}

export default function TrendChart({ data, currency, cashFlow = false, label, height = 240 }) {
  const animate = !useReducedMotion();
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const valueKeys = cashFlow ? ["income", "expense", "net"] : ["value"];
  const yAxis = computeYAxis(data, valueKeys, currency);
  const ariaLabel = privacyBlur ? "Chart amounts hidden while privacy blur is active." : label;

  return (
    <div role="img" aria-label={ariaLabel} style={{ minWidth: 0, font: "var(--type-caption)" }}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} barSize={cashFlow && data.length === 1 ? 36 : undefined}
          accessibilityLayer={false} margin={{ top: 12, right: 12, left: 4 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--md-sys-color-outline-variant)" />
          <XAxis {...axis} dataKey={cashFlow ? "month" : "chartKey"}
            tickFormatter={cashFlow ? undefined : (key => data.find(row => row.chartKey === key)?.chartTick ?? key)} />
          <YAxis
            {...axis}
            width={currency === "INR" ? 84 : 96}
            domain={yAxis.domain}
            ticks={yAxis.ticks}
            tickFormatter={value => privacyBlur ? "•••" : yAxis.formatter(value)}
          />
          <Tooltip
            isAnimationActive={animate}
            formatter={value => privacyBlur ? "Hidden" : formatBalance(value, currency)}
            labelFormatter={(key, items) => items?.[0]?.payload?.tooltipLabel ?? key}
            cursor={{ fill: "var(--md-sys-color-surface-container-high)" }}
            contentStyle={{ background: "var(--md-sys-color-surface-container-high)", border: "1px solid var(--md-sys-color-outline)", borderRadius: 12 }}
            itemStyle={{ color: "var(--md-sys-color-on-surface)" }}
          />
          {cashFlow && <Legend itemSorter={null} />}
          {cashFlow && <Bar name="Income" dataKey="income" fill="var(--md-sys-color-income)" maxBarSize={36}
            radius={[6, 6, 0, 0]} isAnimationActive={animate} />}
          {cashFlow && <Bar name="Expenses" dataKey="expense" fill="var(--md-sys-color-expense)" maxBarSize={36}
            radius={[6, 6, 0, 0]} isAnimationActive={animate} />}
          <Line name={cashFlow ? "Net" : "Net worth"} dataKey={cashFlow ? "net" : "value"}
            type="monotone" stroke={cashFlow ? "var(--md-sys-color-info)" : "var(--md-sys-color-primary)"}
            strokeWidth={3} dot={{ r: 3 }} isAnimationActive={animate} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
