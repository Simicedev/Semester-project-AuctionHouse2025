import { escapeHtml, safeUrl } from "../ui/format";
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



export async function renderMyProfile() {
  const outlet = document.getElementById("app-content");
  if (!outlet) return;

  if (!isAuthenticated()) {
    const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-12">
        <h1 class="ha-display text-4xl text-black mb-4">My Profile</h1>
        <p class="text-gray-700">You need to <a href="/login" data-link class="text-[var(--ha-accent)] underline">log in</a> to view your profile.</p>
      </section>
    `);
    if (el) outlet.replaceChildren(el);
    return;
  }

  const name = getUserName();
  outlet.replaceChildren(createHTML(`<section class="p-6"><div class="text-gray-600">Loading profile…</div></section>`)!);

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
    const bio = escapeHtml(profile?.bio || "");

    const listings = (listingsEnv?.data ?? []) as Listing[];
    const wins = (winsEnv?.data ?? []) as Listing[];
    const bids = (bidsEnv?.data ?? []) as Bid[];

    const el = createHTML(`
      <section class="mx-auto max-w-full">
        <div class="overflow-hidden border bg-white">
          <div class="relative w-full max-w-full h-64 bg-gray-100">
            ${bannerUrl ? `<img src="${bannerUrl}" alt="Banner" class="absolute inset-0 w-full h-full object-cover">` : ``}
          </div>
          <div class="p-6 flex items-center gap-4">
            <div class="relative w-20 h-20 rounded-full overflow-hidden border bg-gray-100">
              ${avatarUrl ? `<img src="${avatarUrl}" alt="Avatar" class="absolute inset-0 w-full h-full object-cover">` : ``}
            </div>
            <div class="flex-1">
              <h1 class="ha-display text-4xl text-black">${escapeHtml(profile?.name ?? "Unnamed")}</h1>
              ${bio ? `<p class="text-gray-700">${bio}</p>` : ``}
              <div class="mt-2 flex flex-wrap items-center gap-2 ">
                <span class="inline-flex items-center rounded-none bg-gray-100 text-gray-900 px-2 py-1">Credits: ${credits}</span>
                <span class="inline-flex items-center rounded-none bg-gray-100 text-gray-900 px-2 py-1">Listings: ${profile?._count?.listings ?? 0}</span>
                <span class="inline-flex items-center rounded-none bg-gray-100 text-gray-900 px-2 py-1">Wins: ${profile?._count?.wins ?? 0}</span>
                <a href="/my-profile/edit" data-link class="block rounded-none px-2 py-1 text-base font-medium text-white bg-[var(--ha-ink)] hover:bg-[#2b2b2b]">Edit Profile</a>
                <a href="/create-listing" class="block rounded-none px-2 py-1 text-base font-medium text-white hover:bg-[#2b2b2b] hover:text-white bg-[var(--ha-ink)]">+ Create Listing</a>
              </div>
             
            </div>
          </div>
        </div>

        <div class="mt-8 grid gap-8 md:grid-cols-3 p-6">
          <div class="md:col-span-2">
            <h2 class="text-xl font-semibold text-black mb-3">Your Listings</h2>
            ${listings.length === 0 ? `<div class="text-gray-600">No listings yet.</div>` : `
              <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                ${listings.map((l) => `
                  <article class="rounded-none overflow-hidden border bg-white">
                    ${safeUrl(l.media?.[0]?.url) ? `<img src="${safeUrl(l.media?.[0]?.url)}" alt="${escapeHtml(l.media?.[0]?.alt ?? l.title)}" class="w-full h-50 object-cover" data-fallback>` : `<div class="w-full h-40 bg-gray-100"></div>`}
                    <div class="p-4">
                      <h3 class="font-semibold text-black line-clamp-2">${escapeHtml(l.title)}</h3>
                      <p class="text-gray-700 mt-2 line-clamp-3">${l.description ? escapeHtml(l.description) : "No description"}</p>
                      <a href="/listings/${l.id}" data-link class="mt-3 inline-block rounded-none bg-[var(--ha-ink)] text-white px-3 py-2 text-sm hover:bg-[#2b2b2b]">View</a>
                      <a href="/listings/${l.id}/edit" data-link class="mt-3 inline-block rounded-none bg-[var(--ha-ink)] text-white px-3 py-2 text-sm hover:bg-[#2b2b2b]">Edit</a>
                      <button type="button" data-delete-id="${l.id}" class="mt-3 inline-block rounded-none bg-red-600 text-white px-3 py-2 text-sm hover:bg-red-700">Delete</button>
                    </div>
                  </article>
                `).join("")}
              </div>
            `}
          </div>

          <div>
            <h2 class="text-xl font-semibold text-black mb-3">Recent Bids</h2>
            ${bids.length === 0 ? `<div class="text-gray-600">No bids yet.</div>` : `
              <ul class="divide-y rounded-none border bg-white">
                ${bids.slice(0, 8).map((b) => {
                  const listingId = b.listing?.id;
                  const listingTitle = escapeHtml(b.listing?.title || "Listing");
                  const when = new Date(b.created).toLocaleString();
                  return `
                    <li class="p-3 flex items-center justify-between gap-3">
                      <div class="flex flex-col">
                        <a href="${listingId ? `/listings/${listingId}` : '#'}" ${listingId ? 'data-link' : ''} class="text-sm font-medium text-[var(--ha-accent)] hover:underline line-clamp-1">${listingTitle}</a>
                        <div class="text-xs text-gray-600">${when}</div>
                      </div>
                      <div class="text-sm font-semibold text-black">${b.amount}</div>
                    </li>
                  `;
                }).join("")}
              </ul>
            `}
            <h2 class="text-xl font-semibold text-black mt-8 mb-3">Wins</h2>
            ${wins.length === 0 ? `<div class="text-gray-600">No wins yet.</div>` : `
              <ul class="divide-y rounded-none border bg-white">
                ${wins.slice(0, 8).map((w) => `
                  <li class="p-3 flex items-center justify-between">
                    <div class="text-sm text-gray-700 line-clamp-1">${escapeHtml(w.title)}</div>
                    <a href="/listings/${w.id}" data-link class="text-[var(--ha-accent)] text-sm">View</a>
                  </li>
                `).join("")}
              </ul>
            `}
          </div>
        </div>
      </section>
    `);
    if (el) outlet.replaceChildren(el);

    // Wire delete buttons
    const deleteButtons = outlet.querySelectorAll<HTMLButtonElement>("[data-delete-id]");
    deleteButtons.forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-delete-id");
        if (!id) return;
        const ok = confirm("Delete this listing? This action cannot be undone.");
        if (!ok) return;
        try {
          await deleteListing(id);
          // Refresh profile after deletion
          await renderMyProfile();
        } catch (err: any) {
          alert(err?.message ?? "Failed to delete listing");
        }
      });
    });
  } catch (err: any) {
    const el = createHTML(`<section class="p-6"><div class="text-red-600">Failed to load profile: ${err?.message ?? "Unknown error"}</div></section>`);
    if (el) outlet.replaceChildren(el);
  }
}

