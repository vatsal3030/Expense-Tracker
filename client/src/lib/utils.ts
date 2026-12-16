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
 * Returns a clean full display name without truncating surnames so users always
 * see the exact person when splitting expenses or recording settlements.
 */
export function formatShortName(name?: string | null): string {
  if (!name) return "";
  const trimmed = name.trim();
  if (!trimmed) return "";

  const hasYou = /\(you\)/i.test(trimmed);
  const clean = trimmed.replace(/\(you\)/i, "").replace(/\s+/g, " ").trim();
  if (!clean) return hasYou ? "(You)" : "";
  return hasYou ? `${clean} (You)` : clean;
}

/**
 * Strips guest_* prefixes and raw UUIDs while preserving the full readable name
 * so people never mistake one contact for another in financial ledgers.
 */
export function shortName(full?: string | null, _taken?: Set<string>): string {
  if (!full) return "";
  const clean = full
    .replace(/\(.*?\)/g, '')
    .replace(/guest_[\w-]+/gi, '')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean || "Member";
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
