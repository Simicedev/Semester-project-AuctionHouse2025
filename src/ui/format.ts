import type { Listing } from "../services/auctionHouseAPI";

/** Escape user-provided text before it goes into an HTML template. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Only allow http(s) image URLs (blocks javascript:, data: etc.), escaped for attributes. */
export function safeUrl(value: unknown): string {
  const url = String(value ?? "").trim();
  if (!/^https?:\/\//i.test(url)) return "";
  return escapeHtml(url);
}

export function formatTimeLeft(endsAtIso: string): string {
  const ms = Math.max(0, new Date(endsAtIso).getTime() - Date.now());
  if (ms === 0) return "Ended";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((ms % 60000) / 1000);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

export function isEnded(endsAtIso: string): boolean {
  return new Date(endsAtIso).getTime() <= Date.now();
}

export function formatEndDate(endsAtIso: string): string {
  const date = new Date(endsAtIso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatCredits(amount: number): string {
  return `${amount.toLocaleString()} credits`;
}

export function timeAgo(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "";
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return rtf.format(-Math.round(seconds / size), unit);
  }
  return "just now";
}

/** Highest bid amount, or 0 when there are no bids. */
export function highestBid(listing: Pick<Listing, "bids">): number {
  return (listing.bids ?? []).reduce((max, bid) => Math.max(max, bid.amount), 0);
}
