import { createHTML } from "../services/utils";
import { fetchListings, searchListings } from "../services/listingsAPI";
import type { PagedEnvelope } from "../services/auctionHouseAPI";
import { startCountdowns } from "../ui/countdown";
import { escapeHtml } from "../ui/format";
import { renderListingCard, renderListingCardSkeletons } from "../ui/listingCard";

let liveReloadTimer: number | null = null;

export async function renderAllListings() {
	const outlet = document.getElementById("app-content");
	if (!outlet) return;

	if (liveReloadTimer !== null) {
		window.clearTimeout(liveReloadTimer);
		liveReloadTimer = null;
	}

	const el = createHTML(`
		<section class="mx-auto max-w-7xl px-6 pt-12 pb-20">
			<header class="ha-rise mb-10 flex flex-wrap items-end justify-between gap-4">
				<div>
					<p class="ha-eyebrow">Catalogue</p>
					<h1 class="ha-display mt-2 text-5xl">All listings</h1>
					<p class="mt-3 text-[var(--ha-muted)]">Browse every ongoing auction.</p>
				</div>
				<p id="results-count" class="text-sm text-[var(--ha-muted)]" aria-live="polite"></p>
			</header>

			<!-- Filters/Search -->
			<form id="listings-filters" class="ha-rise mb-8 grid items-end gap-4 border-y border-[var(--ha-line)] py-6 sm:grid-cols-2 lg:grid-cols-[2fr_1.2fr_1fr_1fr_auto]" style="--ha-delay:80ms">
				<div>
					<label for="search-q" class="block ha-eyebrow mb-2">Search</label>
					<div class="relative">
						<svg class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ha-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5" stroke-linecap="round"/></svg>
						<input id="search-q" name="q" type="search" placeholder="Title or description" class="ha-field pl-9" />
					</div>
				</div>
				<div>
					<label for="filter-tag" class="block ha-eyebrow mb-2">Tag</label>
					<input id="filter-tag" name="_tag" type="text" placeholder="e.g. electronics" class="ha-field" />
				</div>
				<div>
					<label for="sort" class="block ha-eyebrow mb-2">Sort</label>
					<select id="sort" name="sort" class="ha-field cursor-pointer">
						<option value="endsAt">Ends at</option>
						<option value="created">Created</option>
						<option value="_count.bids">Most bids</option>
					</select>
				</div>
				<div>
					<label for="sortOrder" class="block ha-eyebrow mb-2">Direction</label>
					<select id="sortOrder" name="sortOrder" class="ha-field cursor-pointer">
						<option value="asc">Ascending</option>
						<option value="desc">Descending</option>
					</select>
				</div>
				<div class="flex items-center gap-4 sm:col-span-2 lg:col-span-1">
					<label for="active-only" class="flex cursor-pointer items-center gap-2 text-sm whitespace-nowrap">
						<input id="active-only" name="_active" type="checkbox" class="size-4 cursor-pointer accent-[var(--ha-ink)]" checked />
						Active only
					</label>
					<button id="apply-filters" type="submit" class="ha-btn ha-btn-solid">Apply</button>
				</div>
			</form>

			<div id="listings-grid" class="ha-lot-grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"></div>
		</section>
	`);

	if (el) outlet.replaceChildren(el);

	const grid = document.getElementById("listings-grid") as HTMLElement | null;
	const filtersForm = document.getElementById("listings-filters") as HTMLFormElement | null;
	const qInput = document.getElementById("search-q") as HTMLInputElement | null;
	const tagInput = document.getElementById("filter-tag") as HTMLInputElement | null;
	const sortSelect = document.getElementById("sort") as HTMLSelectElement | null;
	const orderSelect = document.getElementById("sortOrder") as HTMLSelectElement | null;
	const activeOnly = document.getElementById("active-only") as HTMLInputElement | null;
	
	// New pagination controls (Prev/Next + info)
	const pager = createHTML(`
		<nav class="mt-10 flex items-center justify-center gap-5" aria-label="Pagination">
			<button id="prev-page" type="button" class="ha-arrow" aria-label="Previous page"><svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
			<span id="page-info" class="min-w-28 text-center text-sm tabular-nums text-[var(--ha-muted)]">Page 1 of …</span>
			<button id="next-page" type="button" class="ha-arrow" aria-label="Next page"><svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
		</nav>
	`);
	if (pager && grid?.parentElement) grid.parentElement.appendChild(pager);
	const prevBtn = document.getElementById("prev-page") as HTMLButtonElement | null;
	const nextBtn = document.getElementById("next-page") as HTMLButtonElement | null;
	const pageInfo = document.getElementById("page-info") as HTMLSpanElement | null;
	const resultsCount = document.getElementById("results-count") as HTMLParagraphElement | null;

	let page = 1;
	const limit = 12;
	let requestId = 0;

	function syncSortControls() {
		if (!sortSelect || !orderSelect) return;
		const isBidSort = sortSelect.value === "_count.bids";
		orderSelect.disabled = isBidSort;
		orderSelect.classList.toggle("opacity-60", isBidSort);
		orderSelect.classList.toggle("cursor-not-allowed", isBidSort);
		if (isBidSort) {
			orderSelect.value = "desc";
		}
	}

	function queueReload() {
		page = 1;
		if (liveReloadTimer !== null) {
			window.clearTimeout(liveReloadTimer);
		}
		liveReloadTimer = window.setTimeout(() => {
			liveReloadTimer = null;
			void loadPage(false);
		}, 250);
	}

	function reloadNow() {
		page = 1;
		void loadPage(false);
	}

	// If user selects "Most Bids", default to Desc order
	sortSelect?.addEventListener("change", () => {
		syncSortControls();
		reloadNow();
	});
	orderSelect?.addEventListener("change", () => {
		reloadNow();
	});
	qInput?.addEventListener("input", () => {
		queueReload();
	});
	tagInput?.addEventListener("input", () => {
		queueReload();
	});
	activeOnly?.addEventListener("change", () => {
		reloadNow();
	});
	syncSortControls();

	async function loadPage(append = false) {
		if (!grid) return;
		const currentRequest = ++requestId;
		if (!append) grid.innerHTML = renderListingCardSkeletons(limit);
		try {
			const selectedSort = sortSelect?.value || "endsAt";
			const base: Record<string, any> = {
				sort: selectedSort,
				sortOrder: (orderSelect?.value as "asc" | "desc") || "asc",
				_active: activeOnly?.checked ?? true,
				page,
				limit,
			};
			// Always include bids so we can compute current price from highest bid
			base._bids = true;
			let envelope: PagedEnvelope<any>;
			const searchText = qInput?.value.trim() ?? "";
			if (searchText) {
				const searchQuery = { ...base };
				delete (searchQuery as any)._active; // not supported on search
				envelope = await searchListings(searchText, searchQuery as any) as PagedEnvelope<any>;
			} else {
				const listQuery = { ...base, _tag: tagInput?.value?.trim() || undefined } as any;
				envelope = await fetchListings(listQuery) as PagedEnvelope<any>;
			}
			if (currentRequest !== requestId) return;
			const { data, meta } = envelope;
			const html = data.length
				? data.map((item: any, i: number) => renderListingCard(item, i)).join("")
				: `<div class="col-span-full border-r border-b border-[var(--ha-line)] bg-white px-6 py-16 text-center">
						<p class="ha-display text-3xl">No listings found</p>
						<p class="mt-2 text-[var(--ha-muted)]">Try another search, a different tag or include ended auctions.</p>
					</div>`;

			if (append) grid.insertAdjacentHTML("beforeend", html);
			else grid.innerHTML = html;

			if (resultsCount && meta) {
				resultsCount.textContent = `${meta.totalCount ?? data.length} ${meta.totalCount === 1 ? "lot" : "lots"}`;
			}

			// Update pagination controls
			if (pageInfo && meta) pageInfo.textContent = `Page ${meta.currentPage} of ${meta.pageCount}`;
			if (prevBtn && meta) {
				prevBtn.disabled = meta.isFirstPage;

			}
			if (nextBtn && meta) {
				nextBtn.disabled = meta.isLastPage;

			}
			
			startCountdowns();
		} catch (error) {
			if (currentRequest !== requestId || !grid) return;
			const message = error instanceof Error ? error.message : "Unknown error";
			grid.innerHTML = `<p class="col-span-full border-r border-b border-[var(--ha-line)] bg-white p-8 text-[var(--ha-urgent)]">Failed to load listings: ${escapeHtml(message)}</p>`;
		}
	}

	// initial load
	loadPage(false);

	// Explicit pagination handlers
	prevBtn?.addEventListener("click", () => {
		if (page > 1) {
			page -= 1;
			loadPage(false);
			grid?.scrollIntoView({ behavior: "smooth", block: "start" });
		}
	});
	nextBtn?.addEventListener("click", () => {
		page += 1;
		loadPage(false);
		grid?.scrollIntoView({ behavior: "smooth", block: "start" });
	});

	// Apply filters/search
	filtersForm?.addEventListener("submit", (e) => {
		e.preventDefault();
		reloadNow();
	});
}
