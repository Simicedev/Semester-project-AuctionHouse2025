import { createListing } from '../services/listingsAPI';
import type { CreateListingPayload } from '../services/listingsAPI';
import { createHTML } from '../services/utils';
import { isAuthenticated } from '../storage/authentication';
import { formatEndDate, formatTimeLeft } from '../ui/format';
import {
  breadcrumb,
  chipClass,
  itemAndImageSections,
  previewAside,
  toLocalInputValue,
  wireListingForm,
} from '../ui/listingForm';

const outletId = "app-content";

/** End-time presets offered as quick chips (in hours). */
const END_PRESETS = [
  { label: "1 day", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
  { label: "14 days", hours: 336 },
];

const DEFAULT_PREVIEW_HOURS = 72;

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
        ${breadcrumb([{ label: "Home", href: "/" }, { label: "All listings", href: "/listings" }, { label: "Create listing" }])}

        <header class="ha-rise mt-8 max-w-2xl">
          <p class="ha-eyebrow">Sell with HammerAuctions</p>
          <h1 class="ha-display mt-3 text-5xl text-[var(--ha-ink)] sm:text-6xl">Create a listing</h1>
          <p class="mt-4 text-lg text-[var(--ha-muted)]">Describe your item, add a few photos and choose when bidding closes. The preview updates as you type.</p>
        </header>

        <div class="mt-12 grid gap-12 lg:grid-cols-12">
          <form id="create-listing-form" class="lg:col-span-7" novalidate>
            ${itemAndImageSections()}

            <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:200ms">
              <legend class="sr-only">Auction end</legend>
              <div class="mb-6 flex items-baseline gap-4">
                <span class="ha-display text-2xl text-[var(--ha-accent)] tabular-nums">03</span>
                <div>
                  <h2 class="ha-display text-2xl text-[var(--ha-ink)]">Auction end</h2>
                  <p class="mt-1 text-sm text-[var(--ha-muted)]">Pick how long bidding stays open.</p>
                </div>
              </div>
              <div class="flex flex-wrap gap-2" role="group" aria-label="Quick durations">
                ${END_PRESETS.map((p) => `<button type="button" class="${chipClass}" data-preset-hours="${p.hours}" aria-pressed="false">${p.label}</button>`).join("")}
              </div>
              <label for="endsAt" class="mt-5 mb-1.5 block text-sm font-medium text-[var(--ha-ink)]">Ends at <span class="text-[var(--ha-urgent)]" aria-hidden="true">*</span></label>
              <input id="endsAt" name="endsAt" type="datetime-local" required class="dt-input ha-field cursor-pointer sm:max-w-xs" />
              <p id="ends-hint" class="mt-1.5 text-xs text-[var(--ha-muted)]">Choose a future date and time.</p>
            </fieldset>

            <div class="mt-12 border-t border-[var(--ha-line)] pt-8">
              <p data-form-msg role="status" aria-live="polite" class="min-h-5 text-sm"></p>
              <div class="mt-4 flex flex-wrap gap-3">
                <button type="submit" class="ha-btn ha-btn-solid min-w-44">Publish listing</button>
                <a href="/listings" data-link class="ha-btn ha-btn-outline">Cancel</a>
              </div>
            </div>
          </form>

          ${previewAside(`Showing ${DEFAULT_PREVIEW_HOURS / 24} days until you pick an end time.`)}
        </div>
      </section>
    `);
    if (!el) return;
    root.replaceChildren(el);

    const endsAtEl = el.querySelector("#endsAt") as HTMLInputElement;
    const endsHint = el.querySelector("#ends-hint") as HTMLElement;
    const previewEnds = el.querySelector("#preview-ends") as HTMLElement;
    const presetButtons = Array.from(el.querySelectorAll<HTMLButtonElement>("[data-preset-hours]"));
    endsAtEl.min = toLocalInputValue(new Date());

    const chosenEnd = (): Date | null => {
      const date = endsAtEl.value ? new Date(endsAtEl.value) : null;
      return date && !isNaN(date.getTime()) ? date : null;
    };

    function updateEndsHint() {
      const date = chosenEnd();
      if (!date) {
        endsHint.textContent = "Choose a future date and time.";
        endsHint.className = "mt-1.5 text-xs text-[var(--ha-muted)]";
        previewEnds.textContent = `Showing ${DEFAULT_PREVIEW_HOURS / 24} days until you pick an end time.`;
        return;
      }
      const iso = date.toISOString();
      const future = date.getTime() > Date.now();
      endsHint.textContent = future ? `Bidding closes in ${formatTimeLeft(iso)}.` : "That time has already passed.";
      endsHint.className = `mt-1.5 text-xs ${future ? "text-[var(--ha-muted)]" : "text-[var(--ha-urgent)]"}`;
      previewEnds.textContent = `Ends ${formatEndDate(iso)}`;
    }

    const f = wireListingForm(
      el,
      () => ({
        endsAt: (chosenEnd() ?? new Date(Date.now() + DEFAULT_PREVIEW_HOURS * 3600 * 1000)).toISOString(),
        _count: { bids: 0 },
        bids: [],
      }),
      updateEndsHint,
    );

    endsAtEl.addEventListener("input", () => presetButtons.forEach((b) => b.setAttribute("aria-pressed", "false")));
    presetButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const hours = Number(btn.dataset.presetHours);
        endsAtEl.value = toLocalInputValue(new Date(Date.now() + hours * 3600 * 1000));
        presetButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        f.update();
      });
    });

    // Submit handler: validate, build payload, create, then navigate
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
      if (!endsAtEl.value) {
        f.setMessage("Please select an end date/time.");
        endsAtEl.focus();
        return;
      }
      const endsAtDate = chosenEnd();
      if (!endsAtDate) {
        f.setMessage("Ends At must be a valid date/time.");
        endsAtEl.focus();
        return;
      }
      if (endsAtDate.getTime() <= Date.now()) {
        f.setMessage("Ends At must be in the future.");
        endsAtEl.focus();
        return;
      }

      const tags = f.parseTags();
      const media = f.readMedia();
      const payload: CreateListingPayload = {
        title,
        description: f.descEl.value.trim() || undefined,
        tags: tags.length ? tags : undefined,
        media: media.length ? media : undefined,
        endsAt: endsAtDate.toISOString(),
      };

      try {
        f.submitBtn.disabled = true;
        f.submitBtn.textContent = "Publishing…";
        f.setMessage("Creating listing…", "info");
        const envelope = await createListing(payload);
        const created = envelope?.data;
        if (!created?.id) {
          throw new Error("Failed to create listing.");
        }
        // Navigate to the new listing page
        history.pushState({ path: `/listings/${created.id}` }, "", `/listings/${created.id}`);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (err: any) {
        f.setMessage(err?.message ?? "Failed to create listing.");
        f.submitBtn.disabled = false;
        f.submitBtn.textContent = "Publish listing";
      }
    });
}
