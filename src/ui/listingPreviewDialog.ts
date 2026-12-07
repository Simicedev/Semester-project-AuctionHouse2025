import type { Listing } from "../services/auctionHouseAPI";
import { fetchSingleListing } from "../services/listingsAPI";
import { startCountdowns } from "./countdown";
import { escapeHtml, formatCredits, formatEndDate, formatTimeLeft, highestBid, isEnded, safeUrl, timeAgo } from "./format";

/** Extra context shown in the preview, depending on where it was opened from. */
export type PreviewContext =
  | { kind: "bid"; amount: number; created: string }
  | { kind: "win" }
  | { kind: "own" };

/** Recently opened listings, reused for a minute so reopening is instant but data stays fresh. */
const CACHE_MS = 60_000;
const cache = new Map<string, { data: Listing; at: number }>();
let dialog: HTMLDialogElement | null = null;
let requestGeneration = 0;

function ensureDialog(): HTMLDialogElement {
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.className = "ha-dialog";
  dialog.setAttribute("aria-labelledby", "lot-preview-title");
  document.body.appendChild(dialog);

  // Close on backdrop click (the dialog element itself is the backdrop area).
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog!.close();
  });
  // Close before the router follows any in-dialog link.
  dialog.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (target.closest("[data-close]") || target.closest("a[href]")) dialog!.close();
  });
  return dialog;
}

function frame(body: string): string {
  return `
    <div class="flex items-center justify-between border-b border-[var(--ha-line)] px-5 py-4 sm:px-7">
      <h2 id="lot-preview-title" class="ha-eyebrow !text-[var(--ha-ink)]">Lot preview</h2>
      <button type="button" data-close class="grid h-9 w-9 cursor-pointer place-items-center text-[var(--ha-muted)] transition hover:bg-[var(--ha-panel)] hover:text-[var(--ha-ink)]" aria-label="Close preview">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-5 w-5" aria-hidden="true"><path d="M6 18 18 6M6 6l12 12" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div class="max-h-[78vh] overflow-y-auto">${body}</div>`;
}

function meta(label: string, value: string): string {
  return `
    <div class="ha-lot px-5 py-4">
      <p class="ha-eyebrow">${label}</p>
      <p class="mt-1.5 text-sm text-[var(--ha-ink)]">${value}</p>
    </div>`;
}

function contextBanner(listing: Listing, ctx: PreviewContext): string {
  if (ctx.kind === "own") {
    const count = listing._count?.bids ?? listing.bids?.length ?? 0;
    const state = isEnded(listing.endsAt)
      ? `<span class="text-[var(--ha-muted)]">Ended</span>`
      : `<span class="text-[var(--ha-live)]">Active</span>`;
    return `<p class="border-b border-[var(--ha-line)] bg-[var(--ha-panel)] px-5 py-3 text-sm sm:px-7">Your listing · ${state} · ${count} ${count === 1 ? "bid" : "bids"}${count ? `, top bid <strong class="font-semibold">${formatCredits(highestBid(listing))}</strong>` : ""}</p>`;
  }
  if (ctx.kind === "win") {
    const price = highestBid(listing);
    return `<p class="border-b border-[var(--ha-line)] bg-[var(--ha-panel)] px-5 py-3 text-sm sm:px-7"><span class="text-[var(--ha-accent)]">★</span> You won this lot${price > 0 ? ` for <strong class="font-semibold">${formatCredits(price)}</strong>` : ""}.</p>`;
  }
  const top = highestBid(listing);
  const leading = top <= ctx.amount;
  const ended = isEnded(listing.endsAt);
  const status = leading
    ? `<span class="text-[var(--ha-live)]">${ended ? "You won" : "You are leading"}</span>`
    : `<span class="text-[var(--ha-urgent)]">Outbid</span> — top bid is ${formatCredits(top)}`;
  return `<p class="border-b border-[var(--ha-line)] bg-[var(--ha-panel)] px-5 py-3 text-sm sm:px-7">Your bid of <strong class="font-semibold">${formatCredits(ctx.amount)}</strong> · ${timeAgo(ctx.created)} · ${status}</p>`;
}

function renderListing(listing: Listing, ctx: PreviewContext): string {
  const media = (listing.media ?? []).filter((m) => safeUrl(m.url));
  const cover = media[0];
  const href = `/listings/${encodeURIComponent(listing.id)}`;
  const bids = [...(listing.bids ?? [])].sort((a, b) => b.amount - a.amount);
  const ended = isEnded(listing.endsAt);
  const tags = (listing.tags ?? []).filter((t) => t.trim());

  return frame(`
    ${contextBanner(listing, ctx)}
    <div class="grid md:grid-cols-2">
      <div class="bg-[var(--ha-panel)]">
        <div class="relative aspect-4/3">
          ${cover
            ? `<img data-preview-main src="${safeUrl(cover.url)}" alt="${escapeHtml(cover.alt || listing.title)}" class="h-full w-full object-cover" data-fallback>`
            : `<div class="ha-noimg">No image</div>`}
          ${ended ? `<span class="absolute top-3 left-3 bg-white/95 px-2 py-1 text-[11px] font-medium tracking-wider uppercase">Ended</span>` : ""}
        </div>
        ${media.length > 1 ? `
          <div class="flex gap-2 overflow-x-auto p-3">
            ${media.map((m, i) => `
              <button type="button" data-thumb="${safeUrl(m.url)}" data-alt="${escapeHtml(m.alt || listing.title)}" aria-label="Show image ${i + 1}" aria-pressed="${i === 0}"
                class="h-14 w-20 shrink-0 cursor-pointer overflow-hidden border border-transparent opacity-70 transition hover:opacity-100 aria-pressed:border-[var(--ha-ink)] aria-pressed:opacity-100">
                <img src="${safeUrl(m.url)}" alt="" class="h-full w-full object-cover" data-fallback>
              </button>`).join("")}
          </div>` : ""}
      </div>

      <div class="flex flex-col p-5 sm:p-7">
        ${tags[0] ? `<p class="ha-eyebrow">${escapeHtml(tags[0])}</p>` : ""}
        <h3 class="ha-display mt-1 text-3xl text-[var(--ha-ink)]">${escapeHtml(listing.title)}</h3>
        ${listing.seller?.name ? `<p class="mt-2 text-sm text-[var(--ha-muted)]">Sold by <span class="text-[var(--ha-ink)]">${escapeHtml(listing.seller.name)}</span></p>` : ""}
        <p class="mt-4 text-sm leading-relaxed text-[#45423c]">${listing.description ? escapeHtml(listing.description) : "No description provided."}</p>
        <div class="mt-auto flex flex-wrap gap-3 pt-6">
          <a href="${href}" data-link class="ha-btn ha-btn-solid">Open full listing</a>
          ${ctx.kind === "own" ? `<a href="${href}/edit" data-link class="ha-btn ha-btn-outline">Edit listing</a>` : ""}
          <button type="button" data-close class="ha-btn ha-btn-outline">Close</button>
        </div>
      </div>
    </div>

    <div class="ha-lot-grid grid-cols-2 border-x-0 sm:grid-cols-4 [&>*:last-child]:border-r-0">
      ${meta(bids.length ? "Current bid" : "Starting bid", `<strong class="font-semibold">${formatCredits(highestBid(listing))}</strong>`)}
      ${meta("Bids", String(listing._count?.bids ?? bids.length))}
      ${meta("Time left", `<span class="ha-countdown" data-ends-at="${escapeHtml(listing.endsAt)}">${formatTimeLeft(listing.endsAt)}</span>`)}
      ${meta("Ends", escapeHtml(formatEndDate(listing.endsAt)))}
    </div>

    ${bids.length ? `
      <div class="p-5 sm:p-7">
        <p class="ha-eyebrow">Bid history</p>
        <ol class="mt-3 divide-y divide-[var(--ha-line)] border border-[var(--ha-line)]">
          ${bids.slice(0, 5).map((b, i) => `
            <li class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span class="min-w-0 truncate">${escapeHtml(b.bidder?.name ?? "Bidder")}${i === 0 ? ` <span class="ml-1 bg-[var(--ha-ink)] px-1.5 py-0.5 text-[10px] tracking-wider text-white uppercase">${ended ? "Winner" : "Leading"}</span>` : ""}</span>
              <span class="flex shrink-0 items-center gap-3"><span class="text-xs text-[var(--ha-muted)]">${timeAgo(b.created)}</span><span class="font-semibold tabular-nums">${formatCredits(b.amount)}</span></span>
            </li>`).join("")}
        </ol>
        ${bids.length > 5 ? `<p class="mt-2 text-xs text-[var(--ha-muted)]">+ ${bids.length - 5} more on the full listing.</p>` : ""}
      </div>` : ""}
  `);
}

function wireThumbs(d: HTMLDialogElement) {
  const main = d.querySelector<HTMLImageElement>("[data-preview-main]");
  const thumbs = Array.from(d.querySelectorAll<HTMLButtonElement>("[data-thumb]"));
  thumbs.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!main) return;
      main.src = btn.dataset.thumb ?? "";
      main.alt = btn.dataset.alt ?? "";
      thumbs.forEach((t) => t.setAttribute("aria-pressed", String(t === btn)));
    });
  });
}

/** Open the lot preview dialog for a listing (fetched with seller and bids). */
export async function openListingPreview(id: string, ctx: PreviewContext): Promise<void> {
  const request = ++requestGeneration;
  const d = ensureDialog();
  const hit = cache.get(id);
  const cached = hit && Date.now() - hit.at < CACHE_MS ? hit.data : undefined;
  d.innerHTML = cached
    ? renderListing(cached, ctx)
    : frame(`
        <div class="grid md:grid-cols-2" aria-busy="true">
          <div class="ha-shimmer aspect-4/3"></div>
          <div class="space-y-3 p-7"><div class="ha-shimmer h-8 w-3/4"></div><div class="ha-shimmer h-4 w-1/2"></div><div class="ha-shimmer h-20"></div></div>
        </div>`);
  if (!d.open) d.showModal();
  if (cached) {
    wireThumbs(d);
    startCountdowns();
    return;
  }

  try {
    const env = await fetchSingleListing(id, { _seller: true, _bids: true });
    if (request !== requestGeneration || !d.open) return;
    cache.set(id, { data: env.data, at: Date.now() });
    d.innerHTML = renderListing(env.data, ctx);
    wireThumbs(d);
    startCountdowns();
  } catch (err: any) {
    if (request !== requestGeneration || !d.open) return;
    d.innerHTML = frame(`
      <div class="grid min-h-60 place-items-center p-8 text-center">
        <div>
          <p class="text-sm text-[var(--ha-urgent)]">${escapeHtml(err?.message ?? "Failed to load listing.")}</p>
          <a href="/listings/${encodeURIComponent(id)}" data-link class="ha-btn ha-btn-outline mt-5">Open full listing</a>
        </div>
      </div>`);
  }
}
