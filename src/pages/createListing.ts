import { createListing } from '../services/listingsAPI';
import type { CreateListingPayload } from '../services/listingsAPI';
import type { Listing } from '../services/auctionHouseAPI';
import { createHTML } from '../services/utils';
import { isAuthenticated } from '../storage/authentication';
import { escapeHtml, formatEndDate, formatTimeLeft, safeUrl } from '../ui/format';
import { renderListingCard } from '../ui/listingCard';

const outletId = "app-content";

/** End-time presets offered as quick chips (in hours). */
const END_PRESETS = [
  { label: "1 day", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
  { label: "14 days", hours: 336 },
];

const chipClass =
  "cursor-pointer border border-[var(--ha-line)] bg-white px-3 py-1.5 text-sm transition hover:-translate-y-px hover:border-[var(--ha-ink)] aria-pressed:border-[var(--ha-ink)] aria-pressed:bg-[var(--ha-ink)] aria-pressed:text-white";

/** Format a Date as the value a datetime-local input expects (local time). */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function sectionHeading(step: string, title: string, hint: string): string {
  return `
    <div class="mb-6 flex items-baseline gap-4">
      <span class="ha-display text-2xl text-[var(--ha-accent)] tabular-nums">${step}</span>
      <div>
        <h2 class="ha-display text-2xl text-[var(--ha-ink)]">${title}</h2>
        <p class="mt-1 text-sm text-[var(--ha-muted)]">${hint}</p>
      </div>
    </div>`;
}

function mediaRow(n: 1 | 2, altPlaceholder: string): string {
  return `
    <div class="grid grid-cols-[4.5rem_1fr] gap-4">
      <div id="mediaThumb${n}" class="aspect-square overflow-hidden border border-[var(--ha-line)] bg-[var(--ha-panel)]">
        <div class="ha-noimg !min-h-0 text-[10px]">${n === 1 ? "Cover" : "Extra"}</div>
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label for="mediaUrl${n}" class="mb-1.5 block text-xs text-[var(--ha-muted)]">Image URL ${n}</label>
          <input id="mediaUrl${n}" type="url" placeholder="https://..." class="ha-field" />
        </div>
        <div>
          <label for="mediaAlt${n}" class="mb-1.5 block text-xs text-[var(--ha-muted)]">Image description</label>
          <input id="mediaAlt${n}" type="text" placeholder="${altPlaceholder}" class="ha-field" />
        </div>
      </div>
    </div>`;
}

export function renderCreateListing() {
    const root = document.getElementById(outletId);
    if (!root) return;

    if (!isAuthenticated()) {
        const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-20">
        <div class="ha-rise mx-auto max-w-xl border border-[var(--ha-line)] bg-white p-10 text-center">
          <p class="ha-eyebrow">Sell with HammerAuctions</p>
          <h1 class="ha-display mt-3 text-4xl text-[var(--ha-ink)]">Create a listing</h1>
          <p class="mt-4 text-[var(--ha-muted)]">You need an account to put items up for auction.</p>
          <div class="mt-8 flex justify-center gap-3">
            <a href="/login" data-link class="ha-btn ha-btn-solid">Log in</a>
            <a href="/register" data-link class="ha-btn ha-btn-outline">Register</a>
          </div>
        </div>
      </section>
    `);
        if (el) root.replaceChildren(el);
        return;
    }

    const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-10 lg:py-14">
        <nav aria-label="Breadcrumb" class="text-sm text-[var(--ha-muted)]">
          <ol class="flex flex-wrap items-center gap-2">
            <li><a href="/" data-link class="hover:text-[var(--ha-ink)]">Home</a></li>
            <li aria-hidden="true">/</li>
            <li><a href="/listings" data-link class="hover:text-[var(--ha-ink)]">All listings</a></li>
            <li aria-hidden="true">/</li>
            <li class="text-[var(--ha-ink)]" aria-current="page">Create listing</li>
          </ol>
        </nav>

        <header class="ha-rise mt-8 max-w-2xl">
          <p class="ha-eyebrow">Sell with HammerAuctions</p>
          <h1 class="ha-display mt-3 text-5xl text-[var(--ha-ink)] sm:text-6xl">Create a listing</h1>
          <p class="mt-4 text-lg text-[var(--ha-muted)]">Describe your item, add a few photos and choose when bidding closes. The preview updates as you type.</p>
        </header>

        <div class="mt-12 grid gap-12 lg:grid-cols-12">
          <form id="create-listing-form" class="lg:col-span-7" novalidate>
            <fieldset class="ha-rise border-t border-[var(--ha-line)] pt-8" style="--ha-delay:80ms">
              <legend class="sr-only">The item</legend>
              ${sectionHeading("01", "The item", "A clear title and honest description get more bids.")}
              <div class="space-y-5">
                <div>
                  <div class="mb-1.5 flex items-baseline justify-between">
                    <label for="title" class="text-sm font-medium text-[var(--ha-ink)]">Title <span class="text-[var(--ha-urgent)]" aria-hidden="true">*</span></label>
                    <span id="title-count" class="text-xs text-[var(--ha-muted)] tabular-nums">0 characters</span>
                  </div>
                  <input id="title" name="title" type="text" required placeholder="e.g. Mid-century teak armchair" class="ha-field" />
                </div>
                <div>
                  <div class="mb-1.5 flex items-baseline justify-between">
                    <label for="description" class="text-sm font-medium text-[var(--ha-ink)]">Description</label>
                    <span id="desc-count" class="text-xs text-[var(--ha-muted)] tabular-nums">0 characters</span>
                  </div>
                  <textarea id="description" name="description" rows="6" placeholder="Condition, size, history, anything a bidder should know." class="ha-field py-3"></textarea>
                </div>
                <div>
                  <label for="tags" class="mb-1.5 block text-sm font-medium text-[var(--ha-ink)]">Tags</label>
                  <input id="tags" name="tags" type="text" placeholder="art, vintage, electronics" class="ha-field" aria-describedby="tags-hint" />
                  <p id="tags-hint" class="mt-1.5 text-xs text-[var(--ha-muted)]">Separate with commas. The first tag is shown on the card.</p>
                  <ul id="tag-chips" class="mt-3 flex flex-wrap gap-2" aria-label="Tags added"></ul>
                </div>
              </div>
            </fieldset>

            <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:140ms">
              <legend class="sr-only">Images</legend>
              ${sectionHeading("02", "Images", "Paste public image links. The first one becomes the cover. Optional.")}
              <div class="space-y-5">
                ${mediaRow(1, "Main image description")}
                ${mediaRow(2, "Second image description")}
              </div>
            </fieldset>

            <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:200ms">
              <legend class="sr-only">Auction end</legend>
              ${sectionHeading("03", "Auction end", "Pick how long bidding stays open.")}
              <div class="flex flex-wrap gap-2" role="group" aria-label="Quick durations">
                ${END_PRESETS.map((p) => `<button type="button" class="${chipClass}" data-preset-hours="${p.hours}" aria-pressed="false">${p.label}</button>`).join("")}
              </div>
              <label for="endsAt" class="mt-5 mb-1.5 block text-sm font-medium text-[var(--ha-ink)]">Ends at <span class="text-[var(--ha-urgent)]" aria-hidden="true">*</span></label>
              <input id="endsAt" name="endsAt" type="datetime-local" required class="dt-input ha-field cursor-pointer sm:max-w-xs" />
              <p id="ends-hint" class="mt-1.5 text-xs text-[var(--ha-muted)]">Choose a future date and time.</p>
            </fieldset>

            <div class="mt-12 border-t border-[var(--ha-line)] pt-8">
              <p id="create-msg" role="status" aria-live="polite" class="min-h-5 text-sm"></p>
              <div class="mt-4 flex flex-wrap gap-3">
                <button id="create-submit" type="submit" class="ha-btn ha-btn-solid min-w-44">Publish listing</button>
                <a href="/listings" data-link class="ha-btn ha-btn-outline">Cancel</a>
              </div>
            </div>
          </form>

          <aside class="lg:col-span-5" aria-label="Listing preview">
            <div class="lg:sticky lg:top-24">
              <p class="ha-eyebrow flex items-center gap-2"><span class="ha-live-dot" aria-hidden="true"></span> Live preview</p>
              <div id="preview" class="ha-lot-grid pointer-events-none mt-4 select-none" inert></div>
              <p id="preview-ends" class="mt-3 text-sm text-[var(--ha-muted)]">Showing 3 days until you pick an end time.</p>
              <div class="mt-8 bg-[var(--ha-panel)] p-6">
                <p class="ha-eyebrow">Tips for a good listing</p>
                <ul class="mt-4 space-y-3 text-sm text-[#45423c]">
                  <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Use a sharp, well-lit cover photo.</li>
                  <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Mention condition and size up front.</li>
                  <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Auctions of 3–7 days usually attract the most bids.</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </section>
    `);
    if (!el) return;
    root.replaceChildren(el);

    // refs
    const form = el.querySelector("#create-listing-form") as HTMLFormElement;
    const msg = el.querySelector("#create-msg") as HTMLElement;
    const submitBtn = el.querySelector("#create-submit") as HTMLButtonElement;
    const titleEl = el.querySelector("#title") as HTMLInputElement;
    const descEl = el.querySelector("#description") as HTMLTextAreaElement;
    const tagsEl = el.querySelector("#tags") as HTMLInputElement;
    const endsAtEl = el.querySelector("#endsAt") as HTMLInputElement;
    const mediaUrl1 = el.querySelector("#mediaUrl1") as HTMLInputElement;
    const mediaAlt1 = el.querySelector("#mediaAlt1") as HTMLInputElement;
    const mediaUrl2 = el.querySelector("#mediaUrl2") as HTMLInputElement;
    const mediaAlt2 = el.querySelector("#mediaAlt2") as HTMLInputElement;
    const titleCount = el.querySelector("#title-count") as HTMLElement;
    const descCount = el.querySelector("#desc-count") as HTMLElement;
    const tagChips = el.querySelector("#tag-chips") as HTMLElement;
    const endsHint = el.querySelector("#ends-hint") as HTMLElement;
    const preview = el.querySelector("#preview") as HTMLElement;
    const previewEnds = el.querySelector("#preview-ends") as HTMLElement;
    const presetButtons = Array.from(el.querySelectorAll<HTMLButtonElement>("[data-preset-hours]"));

    endsAtEl.min = toLocalInputValue(new Date());

    const parseTags = () =>
      tagsEl.value.split(",").map((t) => t.trim()).filter(Boolean);

    const setMessage = (text: string, kind: "error" | "info" = "error") => {
      msg.textContent = text;
      msg.className = `min-h-5 text-sm ${kind === "error" ? "text-[var(--ha-urgent)]" : "text-[var(--ha-muted)]"}`;
    };

    const plural = (n: number) => `${n} character${n === 1 ? "" : "s"}`;

    function updateThumb(n: 1 | 2, urlInput: HTMLInputElement) {
      const thumb = el!.querySelector(`#mediaThumb${n}`) as HTMLElement;
      const url = safeUrl(urlInput.value.trim());
      thumb.innerHTML = url
        ? `<img src="${url}" alt="" class="h-full w-full object-cover" data-fallback />`
        : `<div class="ha-noimg !min-h-0 text-[10px]">${n === 1 ? "Cover" : "Extra"}</div>`;
    }

    function updateEndsHint() {
      const value = endsAtEl.value;
      const date = value ? new Date(value) : null;
      if (!date || isNaN(date.getTime())) {
        endsHint.textContent = "Choose a future date and time.";
        endsHint.className = "mt-1.5 text-xs text-[var(--ha-muted)]";
        previewEnds.textContent = "Showing 3 days until you pick an end time.";
        return;
      }
      const iso = date.toISOString();
      const future = date.getTime() > Date.now();
      endsHint.textContent = future ? `Bidding closes in ${formatTimeLeft(iso)}.` : "That time has already passed.";
      endsHint.className = `mt-1.5 text-xs ${future ? "text-[var(--ha-muted)]" : "text-[var(--ha-urgent)]"}`;
      previewEnds.textContent = `Ends ${formatEndDate(iso)}`;
    }

    function updatePreview() {
      titleCount.textContent = plural(titleEl.value.trim().length);
      descCount.textContent = plural(descEl.value.trim().length);

      const tags = parseTags();
      tagChips.innerHTML = tags
        .map((t) => `<li class="border border-[var(--ha-line)] bg-[var(--ha-panel)] px-2.5 py-1 text-xs tracking-wide">${escapeHtml(t)}</li>`)
        .join("");

      const endsDate = endsAtEl.value ? new Date(endsAtEl.value) : null;
      const endsAt = endsDate && !isNaN(endsDate.getTime())
        ? endsDate.toISOString()
        : new Date(Date.now() + 72 * 3600 * 1000).toISOString();
      const now = new Date().toISOString();
      const draft: Listing = {
        id: "preview",
        title: titleEl.value.trim() || "Your item title",
        description: descEl.value.trim(),
        tags,
        media: mediaUrl1.value.trim() ? [{ url: mediaUrl1.value.trim(), alt: mediaAlt1.value.trim() }] : [],
        created: now,
        updated: now,
        endsAt,
        _count: { bids: 0 },
        bids: [],
      };
      // Drop the entrance animation so the card does not replay it on every keystroke.
      preview.innerHTML = renderListingCard(draft).replace("ha-lot ha-rise", "ha-lot");
      updateEndsHint();
    }

    let thumbTimer: number | undefined;
    form.addEventListener("input", (e) => {
      const target = e.target as HTMLElement;
      if (target === endsAtEl) {
        presetButtons.forEach((b) => b.setAttribute("aria-pressed", "false"));
      }
      if (target === mediaUrl1 || target === mediaUrl2) {
        // Wait until typing pauses before loading the image.
        window.clearTimeout(thumbTimer);
        thumbTimer = window.setTimeout(() => {
          updateThumb(1, mediaUrl1);
          updateThumb(2, mediaUrl2);
          updatePreview();
        }, 400);
        return;
      }
      updatePreview();
    });

    presetButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const hours = Number(btn.dataset.presetHours);
        endsAtEl.value = toLocalInputValue(new Date(Date.now() + hours * 3600 * 1000));
        presetButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        updatePreview();
      });
    });

    updatePreview();

    // Submit handler: validate, build payload, create, then navigate
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      msg.textContent = "";
      const title = titleEl.value.trim();
      if (!title) {
        setMessage("Title is required.");
        titleEl.focus();
        return;
      }
      for (const input of [mediaUrl1, mediaUrl2]) {
        const url = input.value.trim();
        if (url && !/^https?:\/\//i.test(url)) {
          setMessage("Image URLs must start with http:// or https://.");
          input.focus();
          return;
        }
      }
      if (!endsAtEl.value) {
        setMessage("Please select an end date/time.");
        endsAtEl.focus();
        return;
      }
      const endsAtDate = new Date(endsAtEl.value);
      if (isNaN(endsAtDate.getTime())) {
        setMessage("Ends At must be a valid date/time.");
        endsAtEl.focus();
        return;
      }
      if (endsAtDate.getTime() <= Date.now()) {
        setMessage("Ends At must be in the future.");
        endsAtEl.focus();
        return;
      }

      const tags = parseTags();
      const media = [
        mediaUrl1.value.trim()
          ? { url: mediaUrl1.value.trim(), alt: mediaAlt1.value.trim() }
          : null,
        mediaUrl2.value.trim()
          ? { url: mediaUrl2.value.trim(), alt: mediaAlt2.value.trim() }
          : null,
      ].filter(Boolean) as { url: string; alt: string }[];

      const payload: CreateListingPayload = {
        title,
        description: descEl.value.trim() || undefined,
        tags: tags.length ? tags : undefined,
        media: media.length ? media : undefined,
        endsAt: endsAtDate.toISOString(),
      };

      try {
        submitBtn.disabled = true;
        submitBtn.textContent = "Publishing…";
        setMessage("Creating listing…", "info");
        const envelope = await createListing(payload);
        const created = envelope?.data;
        if (!created?.id) {
          throw new Error("Failed to create listing.");
        }
        // Navigate to the new listing page
        history.pushState({ path: `/listings/${created.id}` }, "", `/listings/${created.id}`);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (err: any) {
        setMessage(err?.message ?? "Failed to create listing.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Publish listing";
      }
    });
}
