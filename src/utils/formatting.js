// Formatting utilities for currency, dates, and numbers

import { CURRENCIES } from '../constants';

export function localeForCurrency(currency = "INR") {
  return currency === "INR" ? "en-IN" : "en-US";
}

// Use the full value for records, form previews, and chart tooltips. Only axes
// and compact dashboard tiles use abbreviated values.
export function formatBalance(value, currency = "INR", signed = false, minimumFractionDigits = 0) {
  if (value == null) return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  const symbol = CURRENCIES.find(item => item.code === currency)?.symbol ?? (currency + " ");
  const digits = Math.abs(amount).toLocaleString(localeForCurrency(currency), { minimumFractionDigits, maximumFractionDigits: 2 });
  const sign = /^0(?:\.0+)?$/.test(digits) ? "" : amount < 0 ? "−" : signed ? "+" : "";
  return sign + symbol + digits;
}

function currencySymbol(currency) {
  return CURRENCIES.find(item => item.code === currency)?.symbol ?? (currency + " ");
}

/**
 * Formats amount as compact currency string with sign before symbol (e.g., −₹35.5K).
 * Uses K/L/Cr for INR and K/M/B for USD and other currencies.
 */
export function formatCurrency(amount, currency = "INR", { signed = false, precision } = {}) {
  const numAmount = Number(amount);
  if (amount == null || !Number.isFinite(numAmount)) return "—";
  const abs = Math.abs(numAmount);
  if (abs === 0) return formatBalance(0, currency, signed);
  if (abs < 1000) return formatBalance(numAmount, currency, signed);
  const symbol = currencySymbol(currency);
  const sign = numAmount < 0 ? "−" : signed ? "+" : "";
  const isINR = currency === "INR";

  let scaled = abs;
  let suffix = "";
  let defaultDecimals = 1;
  if (isINR) {
    if (abs >= 10000000) {
      scaled = abs / 10000000;
      suffix = "Cr";
      defaultDecimals = 2;
    } else if (abs >= 100000) {
      scaled = abs / 100000;
      suffix = "L";
      defaultDecimals = 2;
    } else {
      scaled = abs / 1000;
      suffix = "K";
      defaultDecimals = 1;
    }
  } else {
    if (abs >= 1000000000) {
      scaled = abs / 1000000000;
      suffix = "B";
      defaultDecimals = 2;
    } else if (abs >= 1000000) {
      scaled = abs / 1000000;
      suffix = "M";
      defaultDecimals = 2;
    } else {
      scaled = abs / 1000;
      suffix = "K";
      defaultDecimals = 1;
    }
  }
  const decimals = precision ?? defaultDecimals;
  return `${sign}${symbol}${scaled.toFixed(decimals)}${suffix}`;
}

/**
 * Formats date to Indian locale format
 * @param {Date|string} date - Date to format
 * @param {string} format - Format type: 'short' or 'long'
 * @returns {string} Formatted date string
 */
export function formatDate(date, format = 'short') {
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    if (format === 'short') {
      return dateObj.toLocaleDateString('en-IN', { 
        day: 'numeric', 
        month: 'short', 
        year: '2-digit' 
      });
    }
    
    return dateObj.toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  } catch (e) {
    return 'Invalid date';
  }
}

function getSnapshotDateObject(snapshot) {
  if (!snapshot) return null;

  const timestampCandidate = snapshot.timestamp || snapshot.createdAt || snapshot.dateTime;
  if (timestampCandidate) {
    const parsedTimestamp = new Date(timestampCandidate);
    if (!Number.isNaN(parsedTimestamp.getTime())) {
      return parsedTimestamp;
    }
  }

  if (snapshot.historical && /^\d{4}-\d{2}-\d{2}$/.test(snapshot.date)) {
    return new Date(snapshot.date + "T12:00:00");
  }
  if (snapshot.date) {
    const parsedDate = new Date(snapshot.date);
    if (!Number.isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  }

  return null;
}

export function formatSnapshotLabel(snapshot, { includeTime = false, fallbackIndex } = {}) {
  const dateObj = getSnapshotDateObject(snapshot);

  if (dateObj) {
    if (includeTime) {
      return dateObj.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
      });
    }

    return dateObj.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  }

  if (typeof snapshot?.date === 'string' && snapshot.date.trim()) {
    return snapshot.date;
  }

  return fallbackIndex !== undefined ? `Snapshot ${fallbackIndex + 1}` : 'Snapshot';
}

export function buildSnapshotChartData(snapshots = []) {
  if (snapshots.some(row => row.historical)) {
    const time = row => getSnapshotDateObject(row)?.getTime() ?? -Infinity;
    snapshots = [...snapshots].sort((a, b) => time(a) - time(b));
  }
  const totalByBaseLabel = snapshots.reduce((map, snapshot, index) => {
    const baseLabel = formatSnapshotLabel(snapshot, { includeTime: false, fallbackIndex: index });
    map.set(baseLabel, (map.get(baseLabel) || 0) + 1);
    return map;
  }, new Map());

  const occurrenceByBaseLabel = new Map();

  return snapshots.map((snapshot, index) => {
    const baseLabel = formatSnapshotLabel(snapshot, { includeTime: false, fallbackIndex: index });
    const occurrence = (occurrenceByBaseLabel.get(baseLabel) || 0) + 1;
    occurrenceByBaseLabel.set(baseLabel, occurrence);

    const hasTimestamp = Boolean(getSnapshotDateObject({ timestamp: snapshot?.timestamp || snapshot?.createdAt || snapshot?.dateTime }));
    const hasDuplicateBaseLabel = (totalByBaseLabel.get(baseLabel) || 0) > 1;
    const detailedLabel = formatSnapshotLabel(snapshot, { includeTime: hasTimestamp, fallbackIndex: index });
    const suffix = !hasTimestamp && hasDuplicateBaseLabel ? ` · Snapshot ${occurrence}` : '';

    return {
      ...snapshot,
      chartKey: snapshot?.id || snapshot?.timestamp || `${baseLabel}-${index}`,
      chartTick: baseLabel,
      tooltipLabel: `${detailedLabel}${suffix}`,
      historyLabel: `${detailedLabel}${suffix}`,
    };
  });
}

/**
 * Gets current date in Indian locale format
 * @returns {string} Today's date
 */
export function getTodayDate() {
  return new Date().toLocaleDateString('en-IN', { 
    day: 'numeric', 
    month: 'short', 
    year: 'numeric' 
  });
}

/**
 * Formats percentage with proper decimal places
 * @param {number} value - Percentage value
 * @param {number} decimals - Number of decimal places
 * @returns {string} Formatted percentage
 */
export function formatPercent(value, decimals = 1, { signed = false } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0%";
  const rounded = Math.abs(num).toFixed(decimals);
  const isZero = /^0(?:\.0+)?$/.test(rounded);
  const sign = isZero ? "" : num < 0 ? "−" : signed ? "+" : "";
  return `${sign}${rounded}%`;
}
