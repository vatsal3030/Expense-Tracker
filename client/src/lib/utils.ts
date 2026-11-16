import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(
  amount: number | string,
  options?: { showPaise?: boolean; compact?: boolean; signed?: boolean }
): string {
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "₹0";

  if (options?.compact && Math.abs(num) >= 1000) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(num);
  }

  const hasPaise = options?.showPaise ?? (num % 1 !== 0);
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  }).format(Math.abs(num));

  if (num < 0) {
    return `−${formatted}`;
  }
  if (options?.signed && num > 0) {
    return `+${formatted}`;
  }
  return formatted;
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

/**
 * Strict clean name formatter that completely strips guest_* prefixes,
 * raw UUIDs, and formats names compactly ("First L.").
 */
export function shortName(full?: string | null, taken?: Set<string>): string {
  if (!full) return "";
  const clean = full
    .replace(/\(.*?\)/g, '')
    .replace(/guest_[\w-]+/gi, '')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return "Member";
  const [first = '', ...rest] = clean.split(' ');
  const last = rest[rest.length - 1];
  let s = last ? `${first} ${last[0].toUpperCase()}.` : first;
  if (taken?.has(s) && last) s = `${first} ${last.slice(0, 2)}.`;
  if (taken?.has(s)) s = clean;
  return s.length > 16 ? s.slice(0, 15) + '…' : s;
}

/**
 * Sort groups putting personal / non-group expenses ALWAYS last.
 */
export function sortGroups<T extends { id: string; isPersonal?: boolean; lastActivityAt?: string; name: string }>(g: T[]): T[] {
  return [...g].sort((a, b) =>
    (+!!a.isPersonal) - (+!!b.isPersonal)
    || (new Date(b.lastActivityAt ?? 0).getTime() - new Date(a.lastActivityAt ?? 0).getTime())
    || a.name.localeCompare(b.name)
  );
}
