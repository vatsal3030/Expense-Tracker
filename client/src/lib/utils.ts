import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface FormatINROptions {
  compact?: boolean;
  signed?: boolean;
}

/**
 * Universal Currency & Number Formatter per Owino Liquid Glass Specification (Section 8).
 * Uses real minus (−), 2 decimal places when paise exist, otherwise 0 decimals.
 */
export function formatINR(value: number | string, options: FormatINROptions = {}): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "₹0";

  const isNegative = num < 0;
  const absVal = Math.abs(num);
  const hasPaise = absVal % 1 !== 0;

  const formatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
    notation: options.compact ? "compact" : "standard",
  });

  const formattedAbs = formatter.format(absVal);
  if (isNegative) {
    return `\u2212${formattedAbs}`;
  }
  if (options.signed && num > 0) {
    return `+${formattedAbs}`;
  }
  return formattedAbs;
}

/**
 * Consistent localized date formatting: e.g. "13 Nov, 11:59 am"
 */
export function formatDateTime(dateInput: string | Date | number): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/**
 * Relative time helper for activity & recent list items (< 7 days)
 */
export function formatRelativeTime(dateInput: string | Date | number): string {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays < 1) {
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    return `${diffHours}h ago`;
  }
  if (diffDays < 7) {
    return `${diffDays}d ago`;
  }
  return formatDateTime(dateInput);
}

/**
 * Compact name formatter for space-constrained UI elements (cards, chips, mobile lists).
 * Converts "Vatsal Vadgama" -> "Vatsal V."
 * Converts "Aryan Sureshkumar Prajapati" -> "Aryan P."
 * Converts "Vatsal Vadgama (You)" -> "Vatsal V. (You)"
 */
export function formatShortName(name?: string | null): string {
  if (!name) return "";
  const trimmed = name.trim();
  if (!trimmed) return "";
  
  const hasYou = /\(you\)/i.test(trimmed);
  const clean = trimmed.replace(/\(you\)/i, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  
  if (parts.length <= 1) {
    return hasYou ? `${parts[0] || ""} (You)` : parts[0] || "";
  }
  
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  const formatted = `${firstName} ${lastInitial}.`;
  return hasYou ? `${formatted} (You)` : formatted;
}
