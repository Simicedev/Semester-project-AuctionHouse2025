import { escapeHtml, formatCredits, formatTimeLeft, highestBid, isEnded, safeUrl, timeAgo } from "../ui/format";
import { startCountdowns } from "../ui/countdown";
import { openListingPreview } from "../ui/listingPreviewDialog";
import { createHTML } from "../services/utils";
import { deleteListing } from "../services/listingsAPI";
import { isAuthenticated, getUserName } from "../storage/authentication";
import {
  fetchProfile,
  fetchProfileListings,
  fetchProfileWins,
  fetchProfileBids,
  fetchCredits,
  type Profile,
  type Listing,
  type Bid,
} from "../services/auctionHouseAPI";

const smallBtn = "ha-btn min-h-9 px-3 text-sm";

/** One of the user's own listings: a lot card with View / Edit / Delete actions. */
function ownListingCard(l: Listing, index: number): string {
  const cover = safeUrl(l.media?.[0]?.url);
  const id = encodeURIComponent(l.id);
  const bids = l._count?.bids ?? 0;
  const ended = isEnded(l.endsAt);
  return `
    <article class="ha-lot ha-rise flex flex-col p-5" style="--ha-delay:${Math.min(index, 8) * 60}ms">
      <a href="/listings/${id}" data-link class="group block">
        <div class="relative aspect-4/3 overflow-hidden bg-[var(--ha-panel)]">
          ${cover
            ? `<img src="${cover}" alt="${escapeHtml(l.media?.[0]?.alt || l.title)}" loading="lazy" class="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" data-fallback />`
            : `<div class="ha-noimg">No image</div>`}
          <span class="absolute top-3 left-3 px-2 py-1 text-[11px] font-medium tracking-wider uppercase ${ended ? "bg-white/95" : "bg-[var(--ha-ink)] text-white"}">${ended ? "Ended" : "Active"}</span>
        </div>
        <h3 class="mt-4 line-clamp-2 text-[15px] leading-snug font-medium text-[var(--ha-ink)] underline-offset-4 group-hover:underline">${escapeHtml(l.title)}</h3>
      </a>
      <p class="mt-2 line-clamp-2 text-[13px] text-[var(--ha-muted)]">${l.description ? escapeHtml(l.description) : "No description"}</p>
      <p class="mt-3 text-[13px] text-[var(--ha-muted)]">
        ${bids} ${bids === 1 ? "bid" : "bids"} <span aria-hidden="true">|</span>
        <span class="ha-countdown" data-ends-at="${escapeHtml(l.endsAt)}">${formatTimeLeft(l.endsAt)}</span>
      </p>
      <div class="mt-auto flex flex-wrap gap-2 pt-5">
        <button type="button" data-preview-id="${escapeHtml(l.id)}" data-preview-kind="own" aria-haspopup="dialog" class="${smallBtn} ha-btn-solid">View</button>
        <a href="/listings/${id}/edit" data-link class="${smallBtn} ha-btn-outline">Edit</a>
        <button type="button" data-delete-id="${escapeHtml(l.id)}" class="${smallBtn} ml-auto border-transparent text-[var(--ha-urgent)] hover:border-[var(--ha-urgent)]">Delete</button>
      </div>
    </article>`;
}

function stat(label: string, value: string): string {
  return `
    <div class="ha-lot px-6 py-5">
      <p class="ha-eyebrow">${label}</p>
      <p class="ha-display mt-2 text-3xl text-[var(--ha-ink)] tabular-nums">${value}</p>
    </div>`;
}

function emptyState(text: string, cta = ""): string {
  return `<div class="border border-dashed border-[var(--ha-line)] bg-white px-6 py-10 text-center text-sm text-[var(--ha-muted)]">${text}${cta}</div>`;
}

export async function renderMyProfile() {
  const outlet = document.getElementById("app-content");
  if (!outlet) return;

  if (!isAuthenticated()) {
    const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-20">
        <div class="ha-rise mx-auto max-w-xl border border-[var(--ha-line)] bg-white p-10 text-center">
          <p class="ha-eyebrow">Your account</p>
          <h1 class="ha-display mt-3 text-4xl text-[var(--ha-ink)]">My profile</h1>
          <p class="mt-4 text-[var(--ha-muted)]">Log in to see your listings, bids and wins.</p>
          <div class="mt-8 flex justify-center gap-3">
            <a href="/login" data-link class="ha-btn ha-btn-solid">Log in</a>
            <a href="/register" data-link class="ha-btn ha-btn-outline">Register</a>
          </div>
        </div>
      </section>
    `);
    if (el) outlet.replaceChildren(el);
    return;
  }

  const name = getUserName();
  outlet.replaceChildren(createHTML(`
    <section aria-busy="true" aria-label="Loading profile">
      <div class="ha-shimmer h-56 md:h-72"></div>
      <div class="mx-auto max-w-7xl px-6">
        <div class="ha-shimmer -mt-14 h-28 w-28 rounded-full border-4 border-[var(--ha-paper)]"></div>
        <div class="ha-shimmer mt-5 h-10 w-64"></div>
        <div class="ha-shimmer mt-3 h-4 w-96 max-w-full"></div>
      </div>
    </section>`)!);

  try {
    const [{ data: profileEnv }, listingsEnv, winsEnv, bidsEnv, creditsEnv] = await Promise.all([
      fetchProfile(name as string),
      fetchProfileListings(name as string, { sort: "created", sortOrder: "desc", limit: 12 }),
      fetchProfileWins(name as string, { sort: "created", sortOrder: "desc", limit: 12 }),
      fetchProfileBids(name as string, { sort: "created", sortOrder: "desc", limit: 12, _listings: true }),
      fetchCredits(name as string),
    ]);

    const profile = profileEnv as Profile;
    const credits = creditsEnv?.data?.credits ?? 0;

    const bannerUrl = safeUrl(profile?.banner?.url);
    const avatarUrl = safeUrl(profile?.avatar?.url);
    const displayName = escapeHtml(profile?.name ?? "Unnamed");
    const initial = escapeHtml((profile?.name ?? "?").charAt(0).toUpperCase());
    const bio = escapeHtml(profile?.bio || "");

    const listings = (listingsEnv?.data ?? []) as Listing[];
    const wins = (winsEnv?.data ?? []) as Listing[];
    const bids = (bidsEnv?.data ?? []) as Bid[];
    const activeListings = listings.filter((l) => !isEnded(l.endsAt)).length;

    const el = createHTML(`
      <section>
        <div class="relative h-56 overflow-hidden bg-[var(--ha-navy)] md:h-72">
          ${bannerUrl
            ? `<img src="${bannerUrl}" alt="" class="ha-fade absolute inset-0 h-full w-full object-cover" data-fallback>`
            : `<div class="ha-shimmer absolute inset-0 opacity-20"></div>`}
          <div class="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent"></div>
        </div>

        <div class="mx-auto max-w-7xl px-6">
          <div class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div class="flex flex-col gap-5 sm:flex-row sm:items-end">
              <div class="relative -mt-14 h-28 w-28 shrink-0 overflow-hidden rounded-full border-4 border-[var(--ha-paper)] bg-[var(--ha-panel)] shadow-sm">
                ${avatarUrl
                  ? `<img src="${avatarUrl}" alt="${displayName}" class="h-full w-full object-cover" data-fallback>`
                  : `<span class="ha-display grid h-full place-items-center text-4xl text-[var(--ha-accent)]">${initial}</span>`}
              </div>
              <div class="ha-rise">
                <p class="ha-eyebrow">Member</p>
                <h1 class="ha-display mt-1 text-4xl text-[var(--ha-ink)] sm:text-5xl">${displayName}</h1>
              </div>
            </div>
            <div class="ha-rise flex flex-wrap gap-3" style="--ha-delay:80ms">
              <a href="/create-listing" data-link class="ha-btn ha-btn-solid">
                <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z"/></svg>
                Create listing
              </a>
              <a href="/my-profile/edit" data-link class="ha-btn ha-btn-outline">Edit profile</a>
            </div>
          </div>
          ${bio ? `<p class="ha-rise mt-5 max-w-2xl text-[var(--ha-muted)]" style="--ha-delay:120ms">${bio}</p>` : ""}

          <div class="ha-lot-grid ha-rise mt-10 grid-cols-2 lg:grid-cols-4" style="--ha-delay:160ms">
            ${stat("Credits", formatCredits(credits))}
            ${stat("Listings", String(profile?._count?.listings ?? listings.length))}
            ${stat("Active in this list", String(activeListings))}
            ${stat("Wins", String(profile?._count?.wins ?? wins.length))}
          </div>

          <div class="mt-14 grid gap-12 pb-20 lg:grid-cols-12">
            <div class="lg:col-span-8">
              <p class="ha-eyebrow">Selling</p>
              <h2 class="ha-display mt-1 text-3xl text-[var(--ha-ink)]">Your listings</h2>
              <p id="profile-msg" role="status" aria-live="polite" class="mt-3 text-sm empty:hidden"></p>
              <div class="mt-5">
              ${listings.length === 0
                ? emptyState("You have not listed anything yet.", `<div class="mt-5"><a href="/create-listing" data-link class="ha-btn ha-btn-solid">Create your first listing</a></div>`)
                : `<div class="ha-lot-grid sm:grid-cols-2 xl:grid-cols-3">${listings.map(ownListingCard).join("")}</div>`}
              </div>
            </div>

            <aside class="space-y-12 lg:col-span-4">
              <div>
                <p class="ha-eyebrow">Bidding</p>
                <h2 class="ha-display mt-1 mb-5 text-3xl text-[var(--ha-ink)]">Recent bids</h2>
                ${bids.length === 0 ? emptyState("No bids yet.", ` <a href="/listings" data-link class="text-[var(--ha-ink)] underline underline-offset-4">Browse listings</a>`) : `
                  <ul class="divide-y divide-[var(--ha-line)] border border-[var(--ha-line)] bg-white">
                    ${bids.slice(0, 8).map((b) => {
                      const listingId = b.listing?.id;
                      const listingTitle = escapeHtml(b.listing?.title || "Listing");
                      const leading = !!b.listing?.bids?.length && highestBid(b.listing) <= b.amount;
                      const thumb = safeUrl(b.listing?.media?.[0]?.url);
                      return `
                        <li>
                          <button type="button" ${listingId ? `data-preview-id="${escapeHtml(listingId)}"` : "disabled"} data-preview-kind="bid" data-amount="${b.amount}" data-created="${escapeHtml(b.created)}" aria-haspopup="dialog" class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--ha-panel)] focus-visible:bg-[var(--ha-panel)] focus-visible:outline-none">
                            <span class="h-11 w-11 shrink-0 overflow-hidden bg-[var(--ha-panel)]">${thumb ? `<img src="${thumb}" alt="" class="h-full w-full object-cover" data-fallback>` : ""}</span>
                            <span class="min-w-0 flex-1">
                              <span class="line-clamp-1 text-sm font-medium text-[var(--ha-ink)]">${listingTitle}</span>
                              <span class="text-xs text-[var(--ha-muted)]">${timeAgo(b.created)}${leading ? ` · <span class="text-[var(--ha-live)]">Leading</span>` : ""}</span>
                            </span>
                            <span class="shrink-0 text-sm font-semibold tabular-nums">${formatCredits(b.amount)}</span>
                          </button>
                        </li>`;
                    }).join("")}
                  </ul>`}
              </div>

              <div>
                <p class="ha-eyebrow">Collection</p>
                <h2 class="ha-display mt-1 mb-5 text-3xl text-[var(--ha-ink)]">Wins</h2>
                ${wins.length === 0 ? emptyState("No wins yet. Keep bidding!") : `
                  <ul class="divide-y divide-[var(--ha-line)] border border-[var(--ha-line)] bg-white">
                    ${wins.slice(0, 8).map((w) => {
                      const thumb = safeUrl(w.media?.[0]?.url);
                      return `
                        <li>
                          <button type="button" data-preview-id="${escapeHtml(w.id)}" data-preview-kind="win" aria-haspopup="dialog" class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--ha-panel)] focus-visible:bg-[var(--ha-panel)] focus-visible:outline-none">
                            <span class="h-11 w-11 shrink-0 overflow-hidden bg-[var(--ha-panel)]">${thumb ? `<img src="${thumb}" alt="" class="h-full w-full object-cover" data-fallback>` : ""}</span>
                            <span class="line-clamp-1 flex-1 text-sm text-[var(--ha-ink)]">${escapeHtml(w.title)}</span>
                            <span class="text-xs tracking-wide text-[var(--ha-muted)]">Preview</span>
                          </button>
                        </li>`;
                    }).join("")}
                  </ul>`}
              </div>
            </aside>
          </div>
        </div>
      </section>
    `);
    if (!el) return;
    outlet.replaceChildren(el);
    startCountdowns();

    // Recent bids and wins open a lot preview window instead of navigating away.
    outlet.querySelectorAll<HTMLButtonElement>("[data-preview-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.previewId!;
        if (btn.dataset.previewKind === "bid") {
          openListingPreview(id, { kind: "bid", amount: Number(btn.dataset.amount), created: btn.dataset.created ?? "" });
        } else if (btn.dataset.previewKind === "own") {
          openListingPreview(id, { kind: "own" });
        } else {
          openListingPreview(id, { kind: "win" });
        }
      });
    });

    // Delete: first click turns the button into "Confirm delete", a second click within 4 s deletes.
    const msg = outlet.querySelector("#profile-msg") as HTMLElement;
    const armedClasses = ["!bg-[var(--ha-urgent)]", "!text-white"];
    outlet.querySelectorAll<HTMLButtonElement>("[data-delete-id]").forEach((btn) => {
      let armedTimer: number | undefined;
      const disarm = () => {
        btn.dataset.armed = "";
        btn.textContent = "Delete";
        btn.classList.remove(...armedClasses);
      };
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        if (!id) return;
        if (btn.dataset.armed !== "true") {
          btn.dataset.armed = "true";
          btn.textContent = "Confirm delete";
          btn.classList.add(...armedClasses);
          armedTimer = window.setTimeout(disarm, 4000);
          return;
        }
        window.clearTimeout(armedTimer);
        btn.disabled = true;
        btn.textContent = "Deleting…";
        try {
          await deleteListing(id);
          await renderMyProfile();
        } catch (err: any) {
          msg.textContent = err?.message ?? "Failed to delete listing.";
          msg.className = "mt-3 text-sm text-[var(--ha-urgent)]";
          btn.disabled = false;
          disarm();
        }
      });
    });
  } catch (err: any) {
    const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-20">
        <div class="mx-auto max-w-xl border border-[var(--ha-line)] bg-white p-10 text-center">
          <h1 class="ha-display text-3xl text-[var(--ha-ink)]">Could not load your profile</h1>
          <p class="mt-3 text-sm text-[var(--ha-urgent)]">${escapeHtml(err?.message ?? "Unknown error")}</p>
          <button type="button" id="profile-retry" class="ha-btn ha-btn-outline mt-6">Try again</button>
        </div>
      </section>`);
    if (el) {
      outlet.replaceChildren(el);
      el.querySelector("#profile-retry")?.addEventListener("click", () => renderMyProfile());
    }
  }
}
