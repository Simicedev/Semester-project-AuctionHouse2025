import type { Listing } from "../services/auctionHouseAPI";
import { escapeHtml, formatCredits, formatTimeLeft, highestBid, isEnded, safeUrl } from "./format";

/** Lot card in the hairline grid. Wrap cards in `.ha-lot-grid`. */
export function renderListingCard(item: Listing, index = 0): string {
  const cover = safeUrl(item.media?.[0]?.url);
  const title = escapeHtml(item.title || "Untitled");
  const alt = escapeHtml(item.media?.[0]?.alt || item.title || "Listing image");
  const bidsCount = item._count?.bids ?? 0;
  const price = highestBid(item);
  const ended = isEnded(item.endsAt);
  const tag = item.tags?.find((t) => t.trim());

  return `
    <article class="ha-lot ha-rise" style="--ha-delay:${Math.min(index, 8) * 60}ms">
      <a href="/listings/${encodeURIComponent(item.id)}" data-link class="group flex h-full flex-col p-5 outline-none focus-visible:bg-stone-50">
        <div class="relative aspect-4/3 overflow-hidden bg-[var(--ha-panel)]">
          ${cover
            ? `<img src="${cover}" alt="${alt}" loading="lazy" decoding="async" class="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" data-fallback />`
            : `<div class="ha-noimg">No image</div>`}
          ${ended
            ? `<span class="absolute top-3 left-3 bg-white/95 px-2 py-1 text-[11px] font-medium tracking-wider uppercase">Ended</span>`
            : bidsCount >= 5
              ? `<span class="absolute top-3 left-3 bg-[var(--ha-ink)] px-2 py-1 text-[11px] font-medium tracking-wider text-white uppercase">Popular</span>`
              : ""}
        </div>
        <div class="mt-4 flex flex-1 flex-col">
          ${tag ? `<p class="mb-1 text-[11px] tracking-[0.14em] text-[var(--ha-muted)] uppercase">${escapeHtml(tag)}</p>` : ""}
          <h3 class="line-clamp-2 text-[15px] leading-snug font-medium text-[var(--ha-ink)] decoration-1 underline-offset-4 group-hover:underline">${title}</h3>
          <p class="mt-3 text-[13px] text-[var(--ha-muted)]">
            ${bidsCount} ${bidsCount === 1 ? "bid" : "bids"} <span aria-hidden="true">|</span>
            <span class="sr-only">time left:</span>
            <span class="ha-countdown" data-ends-at="${escapeHtml(item.endsAt)}">${formatTimeLeft(item.endsAt)}</span>
          </p>
          <p class="mt-1 text-[13px] text-[var(--ha-ink)]">${bidsCount > 0 ? "Current bid" : "Starting bid"}: <strong class="font-semibold">${formatCredits(price)}</strong></p>
        </div>
      </a>
    </article>
  `;
}

export function renderListingCardSkeletons(count: number): string {
  return Array.from({ length: count }, () => `
    <div class="ha-lot p-5" aria-hidden="true">
      <div class="ha-shimmer aspect-4/3"></div>
      <div class="ha-shimmer mt-4 h-4 w-3/4"></div>
      <div class="ha-shimmer mt-3 h-3 w-1/2"></div>
      <div class="ha-shimmer mt-2 h-3 w-2/5"></div>
    </div>
  `).join("");
}
