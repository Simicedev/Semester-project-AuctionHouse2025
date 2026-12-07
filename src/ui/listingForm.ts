import type { Listing } from "../services/auctionHouseAPI";
import { escapeHtml, safeUrl } from "./format";
import { renderListingCard } from "./listingCard";

/** Shared building blocks for the Create listing and Edit listing pages. */

export interface ListingFormValues {
  title?: string;
  description?: string;
  tags?: string[];
  media?: { url?: string; alt?: string }[];
}

export const chipClass =
  "cursor-pointer border border-[var(--ha-line)] bg-white px-3 py-1.5 text-sm transition hover:-translate-y-px hover:border-[var(--ha-ink)] aria-pressed:border-[var(--ha-ink)] aria-pressed:bg-[var(--ha-ink)] aria-pressed:text-white";

/** Format a Date as the value a datetime-local input expects (local time). */
export function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function breadcrumb(items: { label: string; href?: string }[]): string {
  return `
    <nav aria-label="Breadcrumb" class="text-sm text-[var(--ha-muted)]">
      <ol class="flex flex-wrap items-center gap-2">
        ${items.map((item, i) => `
          ${i > 0 ? `<li aria-hidden="true">/</li>` : ""}
          ${item.href
            ? `<li><a href="${item.href}" data-link class="hover:text-[var(--ha-ink)]">${item.label}</a></li>`
            : `<li class="max-w-[16rem] truncate text-[var(--ha-ink)]" aria-current="page">${item.label}</li>`}
        `).join("")}
      </ol>
    </nav>`;
}

export function sectionHeading(step: string, title: string, hint: string): string {
  return `
    <div class="mb-6 flex items-baseline gap-4">
      <span class="ha-display text-2xl text-[var(--ha-accent)] tabular-nums">${step}</span>
      <div>
        <h2 class="ha-display text-2xl text-[var(--ha-ink)]">${title}</h2>
        <p class="mt-1 text-sm text-[var(--ha-muted)]">${hint}</p>
      </div>
    </div>`;
}

function thumbHtml(n: 1 | 2, url: string): string {
  return url
    ? `<img src="${url}" alt="" class="h-full w-full object-cover" data-fallback />`
    : `<div class="ha-noimg !min-h-0 text-[10px]">${n === 1 ? "Cover" : "Extra"}</div>`;
}

function mediaRow(n: 1 | 2, altPlaceholder: string, media?: { url?: string; alt?: string }): string {
  const url = media?.url ?? "";
  return `
    <div class="grid grid-cols-[4.5rem_1fr] gap-4">
      <div id="mediaThumb${n}" class="aspect-square overflow-hidden border border-[var(--ha-line)] bg-[var(--ha-panel)]">
        ${thumbHtml(n, safeUrl(url))}
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label for="mediaUrl${n}" class="mb-1.5 block text-xs text-[var(--ha-muted)]">Image URL ${n}</label>
          <input id="mediaUrl${n}" type="url" placeholder="https://..." value="${escapeHtml(url)}" class="ha-field" />
        </div>
        <div>
          <label for="mediaAlt${n}" class="mb-1.5 block text-xs text-[var(--ha-muted)]">Image description</label>
          <input id="mediaAlt${n}" type="text" placeholder="${altPlaceholder}" value="${escapeHtml(media?.alt ?? "")}" class="ha-field" />
        </div>
      </div>
    </div>`;
}

/** Sections 01 (the item) and 02 (images), pre-filled with `values` when editing. */
export function itemAndImageSections(values: ListingFormValues = {}): string {
  return `
    <fieldset class="ha-rise border-t border-[var(--ha-line)] pt-8" style="--ha-delay:80ms">
      <legend class="sr-only">The item</legend>
      ${sectionHeading("01", "The item", "A clear title and honest description get more bids.")}
      <div class="space-y-5">
        <div>
          <div class="mb-1.5 flex items-baseline justify-between">
            <label for="title" class="text-sm font-medium text-[var(--ha-ink)]">Title <span class="text-[var(--ha-urgent)]" aria-hidden="true">*</span></label>
            <span id="title-count" class="text-xs text-[var(--ha-muted)] tabular-nums">0 characters</span>
          </div>
          <input id="title" name="title" type="text" required placeholder="e.g. Mid-century teak armchair" value="${escapeHtml(values.title ?? "")}" class="ha-field" />
        </div>
        <div>
          <div class="mb-1.5 flex items-baseline justify-between">
            <label for="description" class="text-sm font-medium text-[var(--ha-ink)]">Description</label>
            <span id="desc-count" class="text-xs text-[var(--ha-muted)] tabular-nums">0 characters</span>
          </div>
          <textarea id="description" name="description" rows="6" placeholder="Condition, size, history, anything a bidder should know." class="ha-field py-3">${escapeHtml(values.description ?? "")}</textarea>
        </div>
        <div>
          <label for="tags" class="mb-1.5 block text-sm font-medium text-[var(--ha-ink)]">Tags</label>
          <input id="tags" name="tags" type="text" placeholder="art, vintage, electronics" value="${escapeHtml((values.tags ?? []).join(", "))}" class="ha-field" aria-describedby="tags-hint" />
          <p id="tags-hint" class="mt-1.5 text-xs text-[var(--ha-muted)]">Separate with commas. The first tag is shown on the card.</p>
          <ul id="tag-chips" class="mt-3 flex flex-wrap gap-2" aria-label="Tags added"></ul>
        </div>
      </div>
    </fieldset>

    <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:140ms">
      <legend class="sr-only">Images</legend>
      ${sectionHeading("02", "Images", "Paste public image links. The first one becomes the cover. Optional.")}
      <div class="space-y-5">
        ${mediaRow(1, "Main image description", values.media?.[0])}
        ${mediaRow(2, "Second image description", values.media?.[1])}
      </div>
    </fieldset>`;
}

/** Sticky right-hand column with the live card preview and tips. */
export function previewAside(endsText: string): string {
  return `
    <aside class="lg:col-span-5" aria-label="Listing preview">
      <div class="lg:sticky lg:top-24">
        <p class="ha-eyebrow flex items-center gap-2"><span class="ha-live-dot" aria-hidden="true"></span> Live preview</p>
        <div id="preview" class="ha-lot-grid pointer-events-none mt-4 select-none" inert></div>
        <p id="preview-ends" class="mt-3 text-sm text-[var(--ha-muted)]">${endsText}</p>
        <div class="mt-8 bg-[var(--ha-panel)] p-6">
          <p class="ha-eyebrow">Tips for a good listing</p>
          <ul class="mt-4 space-y-3 text-sm text-[#45423c]">
            <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Use a sharp, well-lit cover photo.</li>
            <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Mention condition and size up front.</li>
            <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Auctions of 3–7 days usually attract the most bids.</li>
          </ul>
        </div>
      </div>
    </aside>`;
}

export interface ListingFormRefs {
  form: HTMLFormElement;
  msg: HTMLElement;
  submitBtn: HTMLButtonElement;
  titleEl: HTMLInputElement;
  descEl: HTMLTextAreaElement;
  tagsEl: HTMLInputElement;
  mediaUrl1: HTMLInputElement;
  mediaAlt1: HTMLInputElement;
  mediaUrl2: HTMLInputElement;
  mediaAlt2: HTMLInputElement;
  /** Re-render counters, tag chips and the preview card. */
  update: () => void;
  setMessage: (text: string, kind?: "error" | "info") => void;
  /** Tags as an array, trimmed and without empties. */
  parseTags: () => string[];
  /** Media from the two rows; rows without a URL are skipped. */
  readMedia: () => { url: string; alt: string }[];
  /** Returns an error message if an image URL is not http(s) or too long. */
  validateMedia: () => { message: string; input: HTMLInputElement } | null;
}

/**
 * Wire counters, tag chips, image thumbnails and the live preview card.
 * `getDraft` supplies the fields the form itself does not own (endsAt, bids).
 */
export function wireListingForm(
  root: HTMLElement,
  getDraft: () => Pick<Listing, "endsAt" | "_count" | "bids">,
  onUpdate?: () => void,
): ListingFormRefs {
  const q = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const form = q<HTMLFormElement>("form");
  const msg = q<HTMLElement>("[data-form-msg]");
  const submitBtn = q<HTMLButtonElement>("button[type=submit]");
  const titleEl = q<HTMLInputElement>("#title");
  const descEl = q<HTMLTextAreaElement>("#description");
  const tagsEl = q<HTMLInputElement>("#tags");
  const mediaUrl1 = q<HTMLInputElement>("#mediaUrl1");
  const mediaAlt1 = q<HTMLInputElement>("#mediaAlt1");
  const mediaUrl2 = q<HTMLInputElement>("#mediaUrl2");
  const mediaAlt2 = q<HTMLInputElement>("#mediaAlt2");
  const titleCount = q<HTMLElement>("#title-count");
  const descCount = q<HTMLElement>("#desc-count");
  const tagChips = q<HTMLElement>("#tag-chips");
  const preview = q<HTMLElement>("#preview");

  const plural = (n: number) => `${n} character${n === 1 ? "" : "s"}`;
  const parseTags = () => tagsEl.value.split(",").map((t) => t.trim()).filter(Boolean);
  const readMedia = () =>
    [
      [mediaUrl1, mediaAlt1],
      [mediaUrl2, mediaAlt2],
    ]
      .map(([u, a]) => ({ url: u.value.trim(), alt: a.value.trim() }))
      .filter((m) => m.url);

  const setMessage = (text: string, kind: "error" | "info" = "error") => {
    msg.textContent = text;
    msg.className = `min-h-5 text-sm ${kind === "error" ? "text-[var(--ha-urgent)]" : "text-[var(--ha-muted)]"}`;
  };

  const validateMedia = () => {
    for (const input of [mediaUrl1, mediaUrl2]) {
      const url = input.value.trim();
      if (url && !/^https?:\/\//i.test(url)) return { message: "Image URLs must start with http:// or https://.", input };
      if (url.length > 300) return { message: "Image URLs can be at most 300 characters.", input };
    }
    return null;
  };

  function update() {
    titleCount.textContent = plural(titleEl.value.trim().length);
    descCount.textContent = plural(descEl.value.trim().length);
    const tags = parseTags();
    tagChips.innerHTML = tags
      .map((t) => `<li class="border border-[var(--ha-line)] bg-[var(--ha-panel)] px-2.5 py-1 text-xs tracking-wide">${escapeHtml(t)}</li>`)
      .join("");

    const now = new Date().toISOString();
    const draft: Listing = {
      id: "preview",
      title: titleEl.value.trim() || "Your item title",
      description: descEl.value.trim(),
      tags,
      media: readMedia().slice(0, 1),
      created: now,
      updated: now,
      ...getDraft(),
    };
    // Drop the entrance animation so the card does not replay it on every keystroke.
    preview.innerHTML = renderListingCard(draft).replace("ha-lot ha-rise", "ha-lot");
    onUpdate?.();
  }

  let thumbTimer: number | undefined;
  form.addEventListener("input", (e) => {
    const target = e.target;
    if (target === mediaUrl1 || target === mediaUrl2) {
      // Wait until typing pauses before loading the image.
      window.clearTimeout(thumbTimer);
      thumbTimer = window.setTimeout(() => {
        q<HTMLElement>("#mediaThumb1").innerHTML = thumbHtml(1, safeUrl(mediaUrl1.value.trim()));
        q<HTMLElement>("#mediaThumb2").innerHTML = thumbHtml(2, safeUrl(mediaUrl2.value.trim()));
        update();
      }, 400);
      return;
    }
    update();
  });

  update();

  return { form, msg, submitBtn, titleEl, descEl, tagsEl, mediaUrl1, mediaAlt1, mediaUrl2, mediaAlt2, update, setMessage, parseTags, readMedia, validateMedia };
}
