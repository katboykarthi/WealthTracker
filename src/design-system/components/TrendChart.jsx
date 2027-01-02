import { useEffect, useRef, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useDrawOnce } from "../motion/useDrawOnce";
import { useTheme } from "../theme/ThemeProvider";
import { formatBalance, formatCurrency } from "../../utils/formatting";

const axis = {
  tick: { fontSize: 11, fill: "var(--md-sys-color-on-surface-variant)" },
  axisLine: false,
  tickLine: false,
  minTickGap: 22,
};

export function formatCompactMonthTick(raw) {
  const text = String(raw ?? "").trim();
  const match = text.match(/^([A-Za-z]{3})[a-z]*\s+(\d{4})$/);
  if (match) return `${match[1]} '${match[2].slice(2)}`;
  const iso = text.match(/^(\d{4})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, 1);
    if (Number.isFinite(d.getTime())) {
      const month = d.toLocaleDateString("en-US", { month: "short" });
      return `${month} '${iso[1].slice(2)}`;
    }
  }
  return text;
}

function hasDuplicateLabels(ticks, format) {
  const seen = new Set();
  for (const tick of ticks) {
    const label = format(tick);
    if (seen.has(label)) return true;
    seen.add(label);
  }
  return false;
}

function niceStep(rawStep) {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const exp = Math.floor(Math.log10(rawStep));
  const base = Math.pow(10, exp);
  const fraction = rawStep / base;
  if (fraction <= 1) return 1 * base;
  if (fraction <= 2) return 2 * base;
  if (fraction <= 2.5) return 2.5 * base;
  if (fraction <= 5) return 5 * base;
  return 10 * base;
}

/**
 * Computes a clean Y-axis domain, evenly spaced rounded distinct ticks, and tick formatter
 * so flat, single-value, or narrow datasets never display repeated or awkward decimal labels.
 */
export function computeYAxis(data, keys, currency, { anchorZero = false } = {}) {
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
    const low = anchorZero && min >= 0 ? 0 : (min >= 0 && min - pad < 0 ? 0 : min - pad);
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
  const step = niceStep((anchorZero && min >= 0 ? max : range) / 4);
  const low = anchorZero && min >= 0 ? 0 : Math.floor(min / step) * step;
  const clampedLow = min >= 0 && low < 0 ? 0 : low;
  const high = Math.ceil(max / step) * step;
  const ticks = [];
  for (let tick = clampedLow; tick <= high + step * 1e-6; tick += step) {
    // Eliminate IEEE-754 drift (e.g. 0.30000000000000004)
    ticks.push(Math.round(tick / step) * step);
    if (ticks.length > 8) break;
  }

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
  return { domain: [clampedLow, high], ticks: uniqueTicks, formatter };
}

export default function TrendChart({ data, currency, cashFlow = false, label, height = 240 }) {
  const animate = useDrawOnce(600);
  const privacyBlur = Boolean(useTheme()?.privacyBlur);
  const [hoveredSeries, setHoveredSeries] = useState(null);
  const prevLenRef = useRef(data?.length ?? 0);
  const [highlightIndex, setHighlightIndex] = useState(null);

  useEffect(() => {
    const nextLen = data?.length ?? 0;
    if (!cashFlow && nextLen > prevLenRef.current && prevLenRef.current > 0) {
      setHighlightIndex(nextLen - 1);
      const timer = setTimeout(() => setHighlightIndex(null), 500);
      prevLenRef.current = nextLen;
      return () => clearTimeout(timer);
    }
    prevLenRef.current = nextLen;
    return undefined;
  }, [cashFlow, data?.length]);

  const valueKeys = cashFlow ? ["income", "expense", "net"] : ["value"];
  const yAxis = computeYAxis(data, valueKeys, currency, { anchorZero: cashFlow });
  const ariaLabel = privacyBlur ? "Chart amounts hidden while privacy blur is active." : label;
  const seriesOpacity = key => (!hoveredSeries || hoveredSeries === key ? 1 : 0.35);

  const renderDot = dotProps => {
    const { cx, cy, index } = dotProps;
    if (cx == null || cy == null) return null;
    const isNew = index === highlightIndex;
    return (
      <circle
        key={`dot-${index}`}
        cx={cx}
        cy={cy}
        r={isNew ? 5.5 : 3}
        fill={cashFlow ? "var(--md-sys-color-info)" : "var(--md-sys-color-primary)"}
        stroke="var(--md-sys-color-surface)"
        strokeWidth={isNew ? 2 : 0}
        className={isNew ? "wt-point-new" : undefined}
      />
    );
  };

  return (
    <div role="region" aria-label={ariaLabel} style={{ minWidth: 0, font: "var(--type-caption)" }}>
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} barSize={cashFlow && data.length === 1 ? 36 : undefined}
          accessibilityLayer={!privacyBlur} margin={{ top: 12, right: 14, left: 6 }}>
          <title>{privacyBlur ? "Chart hidden" : label}</title>
          <desc>{ariaLabel}</desc>
          <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="var(--md-sys-color-outline-variant)" />
          <XAxis {...axis} dataKey={cashFlow ? "month" : "chartKey"}
            interval={cashFlow && data.length <= 6 ? 0 : "preserveStartEnd"}
            minTickGap={cashFlow && data.length <= 6 ? 8 : 24}
            padding={cashFlow ? { left: 10, right: 10 } : { left: 16, right: 16 }}
            tickFormatter={cashFlow
              ? formatCompactMonthTick
              : (key => data.find(row => row.chartKey === key)?.chartTick ?? key)} />
          <YAxis
            {...axis}
            width={currency === "INR" ? 76 : 88}
            domain={yAxis.domain}
            ticks={yAxis.ticks}
            tickFormatter={value => privacyBlur ? "•••" : yAxis.formatter(value)}
          />
          <Tooltip
            isAnimationActive={animate}
            formatter={value => privacyBlur ? "Hidden" : formatBalance(value, currency)}
            labelFormatter={(key, items) => items?.[0]?.payload?.tooltipLabel ?? key}
            cursor={cashFlow
              ? { fill: "var(--md-sys-color-surface-container-high)" }
              : { stroke: "var(--md-sys-color-outline)", strokeDasharray: "3 3" }}
            contentStyle={{ background: "var(--md-sys-color-surface-container-high)", border: "1px solid var(--md-sys-color-outline)", borderRadius: 12 }}
            itemStyle={{ color: "var(--md-sys-color-on-surface)" }}
          />
          {cashFlow && (
            <Legend
              itemSorter={null}
              onMouseEnter={item => setHoveredSeries(item?.dataKey || null)}
              onMouseLeave={() => setHoveredSeries(null)}
            />
          )}
          {cashFlow && <Bar name="Income" dataKey="income" fill="var(--md-sys-color-income)" fillOpacity={seriesOpacity("income")} maxBarSize={36}
            radius={[6, 6, 0, 0]} isAnimationActive={animate} animationDuration={500}
            onMouseEnter={() => setHoveredSeries("income")} onMouseLeave={() => setHoveredSeries(null)} />}
          {cashFlow && <Bar name="Expenses" dataKey="expense" fill="var(--md-sys-color-expense)" fillOpacity={seriesOpacity("expense")} maxBarSize={36}
            radius={[6, 6, 0, 0]} isAnimationActive={animate} animationDuration={500}
            onMouseEnter={() => setHoveredSeries("expense")} onMouseLeave={() => setHoveredSeries(null)} />}
          <Line name={cashFlow ? "Net" : "Net worth"} dataKey={cashFlow ? "net" : "value"}
            type="monotone" stroke={cashFlow ? "var(--md-sys-color-info)" : "var(--md-sys-color-primary)"}
            strokeOpacity={seriesOpacity(cashFlow ? "net" : "value")}
            strokeWidth={hoveredSeries === (cashFlow ? "net" : "value") ? 4 : 3}
            dot={renderDot}
            activeDot={{ r: 6, strokeWidth: 2, stroke: "var(--md-sys-color-surface)" }}
            isAnimationActive={animate} animationDuration={600} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
