import { createHTML } from "../services/utils";
import { fetchSingleListing, bidOnListing } from "../services/listingsAPI";
import { fetchCredits, type Listing, type ListingBid } from "../services/auctionHouseAPI";
import { getUserName, isAuthenticated } from "../storage/authentication";
import { startCountdowns } from "../ui/countdown";
import {
  escapeHtml,
  formatCredits,
  formatEndDate,
  formatTimeLeft,
  highestBid,
  isEnded,
  safeUrl,
  timeAgo,
} from "../ui/format";

type Flash = { kind: "success" | "error"; text: string };

const CHEVRON = `<svg class="ha-chevron size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>`;
const ARROW_LEFT = `<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ARROW_RIGHT = `<svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function outlet() {
  return document.getElementById("app-content");
}

function renderMessage(title: string, body: string) {
  const el = createHTML(`
    <section class="mx-auto max-w-3xl px-6 py-24 text-center ha-fade">
      <p class="ha-eyebrow">HammerAuctions</p>
      <h1 class="ha-display mt-3 text-4xl">${title}</h1>
      <p class="mt-4 text-[var(--ha-muted)]">${body}</p>
      <a href="/listings" data-link class="ha-btn ha-btn-outline mt-8">Browse all listings</a>
    </section>
  `);
  if (el) outlet()?.replaceChildren(el);
}

function renderSkeleton() {
  const el = createHTML(`
    <section class="mx-auto max-w-7xl px-6 py-10" aria-busy="true" aria-label="Loading listing">
      <div class="ha-shimmer h-3 w-48"></div>
      <div class="mt-8 grid gap-10 lg:grid-cols-12">
        <div class="lg:col-span-7">
          <div class="ha-shimmer aspect-4/3"></div>
          <div class="mt-3 grid grid-cols-5 gap-3">${'<div class="ha-shimmer aspect-square"></div>'.repeat(4)}</div>
        </div>
        <div class="space-y-4 lg:col-span-5">
          <div class="ha-shimmer h-3 w-24"></div>
          <div class="ha-shimmer h-10 w-4/5"></div>
          <div class="ha-shimmer h-40"></div>
          <div class="ha-shimmer h-12"></div>
        </div>
      </div>
    </section>
  `);
  if (el) outlet()?.replaceChildren(el);
}

function renderGallery(listing: Listing, title: string): string {
  const images = (listing.media ?? [])
    .map((m) => ({ url: safeUrl(m.url), alt: escapeHtml(m.alt || listing.title || "Listing image") }))
    .filter((m) => m.url);

  if (images.length === 0) {
    return `<div class="ha-noimg aspect-4/3">No image</div>`;
  }

  const many = images.length > 1;
  return `
    <div data-gallery data-index="0" class="ha-fade">
      <div class="group relative aspect-4/3 overflow-hidden bg-[var(--ha-panel)]" tabindex="${many ? 0 : -1}" aria-roledescription="carousel" aria-label="Images of ${title}">
        <img data-gallery-main src="${images[0].url}" alt="${images[0].alt}" fetchpriority="high" data-fallback
          class="absolute inset-0 h-full w-full object-contain transition-opacity duration-300" />
        ${many ? `
          <button type="button" data-gallery-prev class="ha-arrow absolute top-1/2 left-4 -translate-y-1/2 opacity-0 shadow-lg group-hover:opacity-100 focus-visible:opacity-100" aria-label="Previous image">${ARROW_LEFT}</button>
          <button type="button" data-gallery-next class="ha-arrow absolute top-1/2 right-4 -translate-y-1/2 opacity-0 shadow-lg group-hover:opacity-100 focus-visible:opacity-100" aria-label="Next image">${ARROW_RIGHT}</button>
          <span data-gallery-counter class="absolute right-4 bottom-4 bg-white/90 px-2.5 py-1 text-xs tabular-nums">1 / ${images.length}</span>
        ` : ""}
      </div>
      ${many ? `
        <div class="mt-3 grid grid-cols-5 gap-3" role="tablist" aria-label="Choose image">
          ${images.map((img, i) => `
            <button type="button" role="tab" data-gallery-thumb="${i}" data-url="${img.url}" data-alt="${img.alt}"
              aria-selected="${i === 0}" aria-label="Show image ${i + 1}"
              class="relative aspect-square cursor-pointer overflow-hidden bg-[var(--ha-panel)] outline-offset-2 transition-opacity aria-selected:opacity-100 aria-selected:outline aria-selected:outline-1 aria-selected:outline-[var(--ha-ink)] opacity-60 hover:opacity-100">
              <img src="${img.url}" alt="" loading="lazy" class="h-full w-full object-cover" data-fallback />
            </button>
          `).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function renderBidHistory(bids: ListingBid[]): string {
  if (bids.length === 0) {
    return `
      <div class="border border-dashed border-[var(--ha-line)] px-6 py-10 text-center">
        <p class="ha-display text-2xl">No bids yet</p>
        <p class="mt-2 text-sm text-[var(--ha-muted)]">Be the first to place a bid on this lot.</p>
      </div>
    `;
  }

  return `
    <ol class="divide-y divide-[var(--ha-line)] border-y border-[var(--ha-line)]">
      ${bids.map((bid, i) => {
        const name = escapeHtml(bid.bidder?.name ?? "Anonymous");
        const avatar = safeUrl(bid.bidder?.avatar?.url);
        const leading = i === 0;
        return `
          <li class="ha-rise flex items-center gap-4 py-4 ${leading ? "bg-[var(--ha-panel)]/50" : ""}" style="--ha-delay:${Math.min(i, 10) * 40}ms">
            <span class="w-6 text-right text-xs tabular-nums text-[var(--ha-muted)]">${bids.length - i}</span>
            ${avatar
              ? `<img src="${avatar}" alt="" class="size-9 rounded-full object-cover" loading="lazy" />`
              : `<span class="grid size-9 place-items-center rounded-full bg-[var(--ha-panel)] text-sm font-medium">${name.charAt(0).toUpperCase()}</span>`}
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">${name}
                ${leading ? `<span class="ml-2 inline-flex items-center gap-1.5 align-middle text-[11px] font-medium tracking-wider text-[var(--ha-live)] uppercase"><span class="ha-live-dot" aria-hidden="true"></span>Leading</span>` : ""}
              </p>
              <p class="text-xs text-[var(--ha-muted)]" title="${escapeHtml(new Date(bid.created).toLocaleString())}">${timeAgo(bid.created)}</p>
            </div>
            <p class="text-right text-sm tabular-nums ${leading ? "font-semibold" : "text-[var(--ha-muted)]"}">${formatCredits(bid.amount)}</p>
          </li>
        `;
      }).join("")}
    </ol>
  `;
}

function renderBidPanel(listing: Listing, highest: number, ended: boolean, isOwner: boolean, flash?: Flash): string {
  const minBid = highest + 1;
  const bidsCount = listing._count?.bids ?? listing.bids?.length ?? 0;
  const leader = [...(listing.bids ?? [])].sort((a, b) => b.amount - a.amount)[0];
  const id = encodeURIComponent(listing.id);

  let action: string;
  if (ended) {
    action = `
      <div class="border border-[var(--ha-line)] bg-[var(--ha-panel)]/60 p-5">
        <p class="font-medium">This auction has ended.</p>
        <p class="mt-1 text-sm text-[var(--ha-muted)]">
          ${leader ? `Won by <strong class="text-[var(--ha-ink)]">${escapeHtml(leader.bidder?.name ?? "Anonymous")}</strong> for ${formatCredits(leader.amount)}.` : "It closed without any bids."}
        </p>
      </div>`;
  } else if (isOwner) {
    action = `
      <div class="border border-[var(--ha-line)] bg-[var(--ha-panel)]/60 p-5">
        <p class="font-medium">This is your listing.</p>
        <p class="mt-1 text-sm text-[var(--ha-muted)]">You can't bid on your own lot, but you can update its details.</p>
        <a href="/listings/${id}/edit" data-link class="ha-btn ha-btn-outline mt-4 w-full">Edit listing</a>
      </div>`;
  } else if (!isAuthenticated()) {
    action = `
      <a href="/login" data-link class="ha-btn ha-btn-solid w-full">Log in to bid</a>
      <p class="mt-3 text-center text-sm text-[var(--ha-muted)]">New here? <a href="/register" data-link class="text-[var(--ha-ink)] underline underline-offset-4">Create an account</a></p>`;
  } else {
    const quick: [number, string][] = [
      [minBid, `${minBid.toLocaleString()} <span class="text-[var(--ha-muted)]">min</span>`],
      [highest + 5, "+5"],
      [highest + 10, "+10"],
      [highest + 25, "+25"],
    ];
    action = `
      <form id="bid-form" class="space-y-3" novalidate>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Quick bid amounts">
          ${quick.map(([amount, label]) => `
            <button type="button" data-quick-bid="${amount}" aria-label="Bid ${amount.toLocaleString()} credits"
              class="cursor-pointer border border-[var(--ha-line)] bg-white px-3 py-1.5 text-sm tabular-nums transition hover:-translate-y-px hover:border-[var(--ha-ink)] aria-pressed:border-[var(--ha-ink)] aria-pressed:bg-[var(--ha-ink)] aria-pressed:text-white">
              ${label}
            </button>`).join("")}
        </div>
        <label for="bid-amount" class="sr-only">Your bid in credits</label>
        <div class="relative">
          <input id="bid-amount" type="number" inputmode="numeric" min="${minBid}" step="1" value="${minBid}" required
            class="ha-field pr-20 text-lg tabular-nums" aria-describedby="bid-hint bid-message" />
          <span class="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-sm text-[var(--ha-muted)]">credits</span>
        </div>
        <p id="bid-hint" class="text-xs text-[var(--ha-muted)]">Minimum bid ${formatCredits(minBid)} · <span data-balance>Checking your balance…</span></p>
        <button type="submit" id="bid-submit" class="ha-btn ha-btn-solid w-full text-base">Place bid</button>
        <p id="bid-message" role="status" aria-live="polite" class="min-h-5 text-sm"></p>
      </form>`;
  }

  return `
    <aside class="lg:sticky lg:top-24 ha-rise" style="--ha-delay:80ms">
      <div class="border border-[var(--ha-line)] bg-white p-6 sm:p-7">
        <dl class="grid grid-cols-2 gap-x-6 gap-y-5">
          <div class="col-span-2">
            <dt class="ha-eyebrow">${bidsCount > 0 ? "Current bid" : "Starting bid"}</dt>
            <dd class="ha-display mt-1 text-4xl tabular-nums" data-current-bid>${formatCredits(highest)}</dd>
          </div>
          <div>
            <dt class="ha-eyebrow">Time left</dt>
            <dd class="mt-1 text-lg tabular-nums">
              <span class="ha-countdown" data-ends-at="${escapeHtml(listing.endsAt)}">${formatTimeLeft(listing.endsAt)}</span>
            </dd>
          </div>
          <div>
            <dt class="ha-eyebrow">Bids</dt>
            <dd class="mt-1 text-lg tabular-nums">${bidsCount}</dd>
          </div>
          <div class="col-span-2 border-t border-[var(--ha-line)] pt-4 text-sm text-[var(--ha-muted)]">
            <dt class="sr-only">Ends</dt>
            <dd>${ended ? "Ended" : "Ends"} ${escapeHtml(formatEndDate(listing.endsAt))}</dd>
          </div>
        </dl>

        ${flash ? `
          <p class="ha-flash mt-5 border px-4 py-3 text-sm ${flash.kind === "success" ? "border-[var(--ha-live)]/30 text-[var(--ha-live)]" : "border-[var(--ha-urgent)]/30 text-[var(--ha-urgent)]"}" role="status">
            ${escapeHtml(flash.text)}
          </p>` : ""}

        <div class="mt-6">${action}</div>
      </div>

      <div class="mt-4 flex items-center justify-between text-sm text-[var(--ha-muted)]">
        <span>Lot ${escapeHtml(listing.id.slice(0, 8).toUpperCase())}</span>
        <button type="button" data-copy-link class="cursor-pointer underline-offset-4 hover:text-[var(--ha-ink)] hover:underline">Copy link</button>
      </div>
    </aside>
  `;
}

export async function renderSpecificListing(params?: { id?: string }, flash?: Flash) {
  if (!outlet()) return;
  const id = params?.id;
  if (!id) {
    renderMessage("Listing not found", "We couldn't find the lot you were looking for.");
    return;
  }

  if (!flash) renderSkeleton();

  let listing: Listing;
  try {
    listing = (await fetchSingleListing(id, { _seller: true, _bids: true })).data;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    renderMessage("Couldn't load this listing", escapeHtml(message));
    return;
  }

  const title = escapeHtml(listing.title || "Untitled");
  const description = escapeHtml((listing.description ?? "").trim());
  const bids = [...(listing.bids ?? [])].sort((a, b) => b.amount - a.amount || new Date(b.created).getTime() - new Date(a.created).getTime());
  const highest = highestBid(listing);
  const ended = isEnded(listing.endsAt);
  const userName = getUserName();
  const isOwner = Boolean(userName && listing.seller?.name === userName);
  const seller = listing.seller;
  const sellerAvatar = safeUrl(seller?.avatar?.url);
  const tags = (listing.tags ?? []).map((t) => t.trim()).filter(Boolean);

  const el = createHTML(`
    <section class="mx-auto max-w-7xl px-6 pt-8 pb-20">
      <nav aria-label="Breadcrumb" class="text-sm text-[var(--ha-muted)]">
        <ol class="flex flex-wrap items-center gap-2">
          <li><a href="/" data-link class="hover:text-[var(--ha-ink)]">Home</a></li>
          <li aria-hidden="true">/</li>
          <li><a href="/listings" data-link class="hover:text-[var(--ha-ink)]">All listings</a></li>
          <li aria-hidden="true">/</li>
          <li class="max-w-[16rem] truncate text-[var(--ha-ink)]" aria-current="page">${title}</li>
        </ol>
      </nav>

      <div class="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-14">
        <div class="lg:col-span-7">
          ${renderGallery(listing, title)}
        </div>

        <div class="lg:col-span-5">
          <header class="ha-rise">
            <p class="ha-eyebrow flex items-center gap-2">
              ${ended
                ? "Auction ended"
                : `<span class="ha-live-dot" aria-hidden="true"></span><span class="text-[var(--ha-live)]">Live auction</span>`}
              ${tags.length ? `<span aria-hidden="true">·</span> ${escapeHtml(tags[0])}` : ""}
            </p>
            <h1 class="ha-display mt-3 text-4xl sm:text-5xl">${title}</h1>
            ${seller ? `
              <p class="mt-4 flex items-center gap-3 text-sm text-[var(--ha-muted)]">
                ${sellerAvatar
                  ? `<img src="${sellerAvatar}" alt="" class="size-7 rounded-full object-cover" />`
                  : `<span class="grid size-7 place-items-center rounded-full bg-[var(--ha-panel)] text-xs">${escapeHtml(seller.name.charAt(0).toUpperCase())}</span>`}
                Offered by <span class="text-[var(--ha-ink)]">${escapeHtml(seller.name)}</span>
              </p>` : ""}
          </header>

          <div class="mt-8">
            ${renderBidPanel(listing, highest, ended, isOwner, flash)}
          </div>
        </div>
      </div>

      <div class="mt-16 grid gap-14 lg:grid-cols-12">
        <div class="lg:col-span-7">
          <details class="ha-accordion border-t border-[var(--ha-line)]" open>
            <summary class="flex items-center justify-between py-5 text-lg">Description ${CHEVRON}</summary>
            <div class="ha-accordion-body pb-8 leading-relaxed whitespace-pre-line text-[#3a3833]">${description || "The seller hasn't added a description."}</div>
          </details>
          <details class="ha-accordion border-t border-[var(--ha-line)]">
            <summary class="flex items-center justify-between py-5 text-lg">Details ${CHEVRON}</summary>
            <div class="ha-accordion-body pb-8">
              <dl class="grid grid-cols-[9rem_1fr] gap-y-3 text-sm">
                <dt class="text-[var(--ha-muted)]">Lot number</dt><dd class="font-mono text-xs leading-5">${escapeHtml(listing.id)}</dd>
                <dt class="text-[var(--ha-muted)]">Listed</dt><dd>${escapeHtml(new Date(listing.created).toLocaleString())}</dd>
                <dt class="text-[var(--ha-muted)]">Last updated</dt><dd>${escapeHtml(new Date(listing.updated).toLocaleString())}</dd>
                <dt class="text-[var(--ha-muted)]">Closes</dt><dd>${escapeHtml(formatEndDate(listing.endsAt))}</dd>
                ${seller ? `<dt class="text-[var(--ha-muted)]">Seller</dt><dd>${escapeHtml(seller.name)}</dd>` : ""}
                ${tags.length ? `<dt class="text-[var(--ha-muted)]">Tags</dt><dd class="flex flex-wrap gap-1.5">${tags.map((t) => `<span class="border border-[var(--ha-line)] px-2 py-0.5 text-xs">${escapeHtml(t)}</span>`).join("")}</dd>` : ""}
              </dl>
            </div>
          </details>
          ${seller?.bio ? `
            <details class="ha-accordion border-t border-[var(--ha-line)]">
              <summary class="flex items-center justify-between py-5 text-lg">About the seller ${CHEVRON}</summary>
              <div class="ha-accordion-body pb-8 text-sm leading-relaxed text-[#3a3833]">${escapeHtml(seller.bio)}</div>
            </details>` : ""}
          <div class="border-t border-[var(--ha-line)]"></div>
        </div>

        <section class="lg:col-span-5" aria-labelledby="bid-history-title">
          <div class="mb-4 flex items-baseline justify-between">
            <h2 id="bid-history-title" class="ha-display text-3xl">Bid history</h2>
            <span class="text-sm text-[var(--ha-muted)]">${bids.length} ${bids.length === 1 ? "bid" : "bids"}</span>
          </div>
          ${renderBidHistory(bids)}
        </section>
      </div>
    </section>
  `);
  if (!el) return;
  outlet()?.replaceChildren(el);
  startCountdowns();
  wireGallery(el);
  wireCopyLink(el);
  wireBidForm(el, id, highest);
}

function wireGallery(root: HTMLElement) {
  const gallery = root.querySelector<HTMLElement>("[data-gallery]");
  if (!gallery) return;
  const main = gallery.querySelector<HTMLImageElement>("[data-gallery-main]");
  const thumbs = [...gallery.querySelectorAll<HTMLButtonElement>("[data-gallery-thumb]")];
  const counter = gallery.querySelector<HTMLElement>("[data-gallery-counter]");
  if (!main || thumbs.length < 2) return;

  const show = (index: number) => {
    const next = (index + thumbs.length) % thumbs.length;
    const thumb = thumbs[next];
    gallery.dataset.index = String(next);
    main.style.opacity = "0";
    window.setTimeout(() => {
      main.src = thumb.dataset.url ?? "";
      main.alt = thumb.dataset.alt ?? "";
      main.style.opacity = "1";
    }, 150);
    thumbs.forEach((t, i) => t.setAttribute("aria-selected", String(i === next)));
    if (counter) counter.textContent = `${next + 1} / ${thumbs.length}`;
  };
  const current = () => Number(gallery.dataset.index ?? 0);

  thumbs.forEach((thumb, i) => thumb.addEventListener("click", () => show(i)));
  gallery.querySelector("[data-gallery-prev]")?.addEventListener("click", () => show(current() - 1));
  gallery.querySelector("[data-gallery-next]")?.addEventListener("click", () => show(current() + 1));
  gallery.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(current() - 1);
    if (event.key === "ArrowRight") show(current() + 1);
  });
}

function wireCopyLink(root: HTMLElement) {
  const button = root.querySelector<HTMLButtonElement>("[data-copy-link]");
  button?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      button.textContent = "Link copied";
    } catch {
      button.textContent = "Copy failed";
    }
    window.setTimeout(() => (button.textContent = "Copy link"), 2000);
  });
}

function wireBidForm(root: HTMLElement, id: string, highest: number) {
  const form = root.querySelector<HTMLFormElement>("#bid-form");
  const input = root.querySelector<HTMLInputElement>("#bid-amount");
  const submit = root.querySelector<HTMLButtonElement>("#bid-submit");
  const message = root.querySelector<HTMLElement>("#bid-message");
  const balanceEl = root.querySelector<HTMLElement>("[data-balance]");
  if (!form || !input || !submit || !message) return;

  let balance: number | null = null;
  const name = getUserName();
  if (name && balanceEl) {
    fetchCredits(name)
      .then(({ data }) => {
        balance = data.credits;
        balanceEl.textContent = `You have ${formatCredits(balance)}`;
      })
      .catch(() => (balanceEl.textContent = "Balance unavailable"));
  }

  const setMessage = (text: string, kind: "error" | "info" = "error") => {
    message.textContent = text;
    message.className = `min-h-5 text-sm ${kind === "error" ? "text-[var(--ha-urgent)]" : "text-[var(--ha-muted)]"}`;
  };

  const quickButtons = [...root.querySelectorAll<HTMLButtonElement>("[data-quick-bid]")];
  const syncQuick = () =>
    quickButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.quickBid === input.value)));
  quickButtons.forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.dataset.quickBid ?? "";
      input.focus();
      syncQuick();
      setMessage("", "info");
    });
  });
  input.addEventListener("input", syncQuick);
  syncQuick();

  // If the countdown runs out while the page is open, close the form.
  root.addEventListener("countdown:ended", () => {
    submit.disabled = true;
    input.disabled = true;
    submit.textContent = "Auction ended";
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const amount = Number.parseInt(input.value, 10);
    if (Number.isNaN(amount) || amount <= highest) {
      setMessage(`Enter an amount greater than ${formatCredits(highest)}.`);
      input.focus();
      return;
    }
    if (balance !== null && amount > balance) {
      setMessage(`You only have ${formatCredits(balance)}.`);
      input.focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = "Placing bid…";
    setMessage("", "info");
    try {
      await bidOnListing(id, amount);
      window.dispatchEvent(new Event("credits:refresh"));
      await renderSpecificListing({ id }, { kind: "success", text: `Your bid of ${formatCredits(amount)} was placed. You're in the lead!` });
    } catch (err) {
      submit.disabled = false;
      submit.textContent = "Place bid";
      setMessage(err instanceof Error ? err.message : "Failed to place bid");
    }
  });
}
