import { escapeHtml, formatEndDate, formatTimeLeft, isEnded } from "../ui/format";
import { createHTML } from "../services/utils";
import { getUserName, isAuthenticated } from "../storage/authentication";
import { fetchSingleListing, updateListing } from "../services/listingsAPI";
import { startCountdowns } from "../ui/countdown";
import { breadcrumb, itemAndImageSections, previewAside, wireListingForm } from "../ui/listingForm";

function messageCard(title: string, text: string, actions: string): string {
  return `
    <section class="mx-auto max-w-7xl px-6 py-20">
      <div class="ha-rise mx-auto max-w-xl border border-[var(--ha-line)] bg-white p-10 text-center">
        <p class="ha-eyebrow">Edit listing</p>
        <h1 class="ha-display mt-3 text-4xl text-[var(--ha-ink)]">${title}</h1>
        <p class="mt-4 text-[var(--ha-muted)]">${text}</p>
        <div class="mt-8 flex justify-center gap-3">${actions}</div>
      </div>
    </section>`;
}

export async function renderEditListing(params?: { id?: string }) {
  const outlet = document.getElementById("app-content");
  if (!outlet) return;

  if (!isAuthenticated()) {
    const el = createHTML(messageCard(
      "Log in to edit",
      "You need to be logged in to edit a listing.",
      `<a href="/login" data-link class="ha-btn ha-btn-solid">Log in</a><a href="/register" data-link class="ha-btn ha-btn-outline">Register</a>`,
    ));
    if (el) outlet.replaceChildren(el);
    return;
  }

  const id = params?.id;
  if (!id) {
    const el = createHTML(messageCard("Listing not found", "We could not find that listing.", `<a href="/listings" data-link class="ha-btn ha-btn-outline">Browse listings</a>`));
    if (el) outlet.replaceChildren(el);
    return;
  }

  outlet.replaceChildren(createHTML(`
    <section class="mx-auto max-w-7xl px-6 py-14" aria-busy="true" aria-label="Loading listing">
      <div class="ha-shimmer h-4 w-60"></div>
      <div class="ha-shimmer mt-8 h-14 w-80 max-w-full"></div>
      <div class="mt-12 grid gap-12 lg:grid-cols-12">
        <div class="space-y-4 lg:col-span-7"><div class="ha-shimmer h-11"></div><div class="ha-shimmer h-36"></div><div class="ha-shimmer h-11"></div></div>
        <div class="ha-shimmer aspect-4/3 lg:col-span-5"></div>
      </div>
    </section>`)!);

  try {
    const envelope = await fetchSingleListing(id, { _seller: true, _bids: true });
    const listing = envelope.data;
    const listingHref = `/listings/${encodeURIComponent(listing.id)}`;
    const safeTitle = escapeHtml(listing.title || "Listing");

    // Only the seller can edit; the API would refuse anyway, so say so up front.
    const me = getUserName();
    if (listing.seller?.name && me && listing.seller.name.toLowerCase() !== me.toLowerCase()) {
      const el = createHTML(messageCard(
        "Not your listing",
        "Only the seller can edit this listing.",
        `<a href="${listingHref}" data-link class="ha-btn ha-btn-solid">View listing</a>`,
      ));
      if (el) outlet.replaceChildren(el);
      return;
    }

    const bidCount = listing._count?.bids ?? listing.bids?.length ?? 0;
    const ended = isEnded(listing.endsAt);

    const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-10 lg:py-14">
        ${breadcrumb([
          { label: "Home", href: "/" },
          { label: "All listings", href: "/listings" },
          { label: safeTitle, href: listingHref },
          { label: "Edit" },
        ])}

        <header class="ha-rise mt-8 max-w-2xl">
          <p class="ha-eyebrow">Editing your lot</p>
          <h1 class="ha-display mt-3 text-5xl text-[var(--ha-ink)] sm:text-6xl">Edit listing</h1>
          <p class="mt-4 text-lg text-[var(--ha-muted)]">Update the details and photos for <span class="text-[var(--ha-ink)]">${safeTitle}</span>. The preview updates as you type.</p>
        </header>

        <div class="mt-12 grid gap-12 lg:grid-cols-12">
          <form id="edit-listing-form" class="lg:col-span-7" novalidate>
            ${itemAndImageSections({ title: listing.title, description: listing.description, tags: listing.tags, media: listing.media })}

            <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:200ms">
              <legend class="sr-only">Auction end</legend>
              <div class="mb-6 flex items-baseline gap-4">
                <span class="ha-display text-2xl text-[var(--ha-accent)] tabular-nums">03</span>
                <div>
                  <h2 class="ha-display text-2xl text-[var(--ha-ink)]">Auction end</h2>
                  <p class="mt-1 text-sm text-[var(--ha-muted)]">The end time is locked once a listing is published.</p>
                </div>
              </div>
              <div class="ha-lot-grid grid-cols-1 sm:grid-cols-3">
                <div class="ha-lot px-5 py-4">
                  <p class="ha-eyebrow">Ends</p>
                  <p class="mt-1.5 text-sm text-[var(--ha-ink)]">${escapeHtml(formatEndDate(listing.endsAt))}</p>
                </div>
                <div class="ha-lot px-5 py-4">
                  <p class="ha-eyebrow">Time left</p>
                  <p class="mt-1.5 text-sm"><span class="ha-countdown" data-ends-at="${escapeHtml(listing.endsAt)}">${formatTimeLeft(listing.endsAt)}</span></p>
                </div>
                <div class="ha-lot px-5 py-4">
                  <p class="ha-eyebrow">Bids so far</p>
                  <p class="mt-1.5 text-sm text-[var(--ha-ink)] tabular-nums">${bidCount}</p>
                </div>
              </div>
              ${ended ? `<p class="mt-3 text-xs text-[var(--ha-muted)]">This auction has ended. You can still tidy up the details.</p>` : ""}
            </fieldset>

            <div class="mt-12 border-t border-[var(--ha-line)] pt-8">
              <p data-form-msg role="status" aria-live="polite" class="min-h-5 text-sm"></p>
              <div class="mt-4 flex flex-wrap gap-3">
                <button type="submit" class="ha-btn ha-btn-solid min-w-44">Save changes</button>
                <a href="${listingHref}" data-link class="ha-btn ha-btn-outline">Cancel</a>
              </div>
            </div>
          </form>

          ${previewAside(`Ends ${escapeHtml(formatEndDate(listing.endsAt))}`)}
        </div>
      </section>
    `);

    if (!el) return;
    outlet.replaceChildren(el);
    startCountdowns();

    const f = wireListingForm(el, () => ({
      endsAt: listing.endsAt,
      _count: { bids: bidCount },
      bids: listing.bids ?? [],
    }));

    f.form.addEventListener("submit", async (e) => {
      e.preventDefault();
      f.msg.textContent = "";
      const title = f.titleEl.value.trim();
      if (!title) {
        f.setMessage("Title is required.");
        f.titleEl.focus();
        return;
      }
      const mediaError = f.validateMedia();
      if (mediaError) {
        f.setMessage(mediaError.message);
        mediaError.input.focus();
        return;
      }

      const tags = f.parseTags();
      const media = f.readMedia();

      try {
        f.submitBtn.disabled = true;
        f.submitBtn.textContent = "Saving…";
        f.setMessage("Saving…", "info");
        await updateListing(id, {
          title,
          description: f.descEl.value.trim() || undefined,
          tags: tags.length ? tags : undefined,
          media: media.length ? media : undefined,
        });
        history.pushState({ path: listingHref }, "", listingHref);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (err: any) {
        f.setMessage(err?.message ?? "Failed to update listing.");
        f.submitBtn.disabled = false;
        f.submitBtn.textContent = "Save changes";
      }
    });
  } catch (err: any) {
    const el = createHTML(messageCard(
      "Could not load listing",
      escapeHtml(err?.message ?? "Unknown error"),
      `<a href="/listings" data-link class="ha-btn ha-btn-outline">Browse listings</a>`,
    ));
    if (el) outlet.replaceChildren(el);
  }
}
