import "@tailwindplus/elements";
import "./style.css";
import { isAuthenticated, getUserName, clearAuth, getProfilePicture } from "./storage/authentication";
import { Router, type Route } from "./router/router";
import { createHTML } from "./services/utils";
import { fetchCredits } from "./services/auctionHouseAPI";
import { fetchListings } from "./services/listingsAPI";
import { startCountdowns } from "./ui/countdown";
import { escapeHtml, formatCredits, formatTimeLeft, highestBid, safeUrl } from "./ui/format";
import { renderListingCard, renderListingCardSkeletons } from "./ui/listingCard";
import { logoLockup } from "./ui/logo";

// Replace any broken image marked with data-fallback by a neutral placeholder.
document.addEventListener(
  "error",
  (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.hasAttribute("data-fallback")) {
      if (target.hasAttribute("data-gallery-main")) {
        target.alt = "No image";
        return;
      }

      const placeholder = document.createElement("div");
      placeholder.className = `ha-noimg ${target.className}`;
      placeholder.textContent = "No image";
      target.replaceWith(placeholder);
    }
  },
  true,
);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((registration) => {
        console.log("Service Worker registered successfully:", registration);
      })
      .catch((error) => {
        console.log("Service Worker registration failed:", error);
      });
  });
};


// Ensure the page uses a simple app shell so footer sits correctly
function ensureAppShell() {
  document.body.classList.add("min-h-screen", "flex", "flex-col");
  let outlet = document.getElementById("app-content") as HTMLElement | null;
  if (!outlet) {
    outlet = document.createElement("main");
    outlet.id = "app-content";
    document.body.appendChild(outlet);
  }
  outlet.classList.add("flex-1");
}


// Home view using layout utilities
export function ensureFooter(): HTMLElement {
  const outlet = document.getElementById("app-content") as HTMLElement | null;
  const root = (outlet?.parentElement ?? document.body) as HTMLElement;
  let footer = document.getElementById("site-footer") as HTMLElement | null;
  if (!footer) {
    footer = document.createElement("footer");
    footer.id = "site-footer";
    footer.className = "mt-auto bg-[var(--ha-navy)] text-white/70";
    footer.innerHTML = `
      <div class="mx-auto grid max-w-7xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div class="lg:col-span-2">
          <a href="/" class="group inline-block" aria-label="HammerAuctions home">${logoLockup({ tone: "dark", size: "lg" })}</a>
          <p class="mt-3 max-w-sm text-sm leading-relaxed">Worlds largest auction house since 1950. Discover unique items, bid live and win your next treasure.</p>
        </div>
        <div class="text-sm">
          <p class="ha-eyebrow !text-white/50">Visit us</p>
          <p class="mt-3 leading-relaxed">Oslo / Kristiansand<br />Henrik Wergelands gate 93</p>
        </div>
        <div class="text-sm">
          <p class="ha-eyebrow !text-white/50">Contact</p>
          <p class="mt-3 leading-relaxed">info@auctionhouse.com<br />+47 123 45 678</p>
          <p class="mt-4 flex gap-4">
            <a href="/listings" data-link class="text-white/80 underline-offset-4 transition hover:text-white hover:underline">Browse listings</a>
          </p>
        </div>
      </div>
      <div class="border-t border-white/10">
        <p class="mx-auto max-w-7xl px-6 py-5 text-xs text-white/50">&copy; ${new Date().getFullYear()} AuctionHouse. All rights reserved.</p>
      </div>
    `;

    // If we have an outlet, place the footer after it; otherwise append to root
    if (outlet && outlet.parentElement) {
      outlet.parentElement.appendChild(footer);
    } else {
      root.appendChild(footer);
    }
  }
  return footer;
}



function ensureNav(): HTMLElement {
  let nav = document.getElementById("site-nav") as HTMLElement | null;
  if (!nav) {
    nav = document.createElement("nav");
    nav.id = "site-nav";
    // Insert before app-content if available, otherwise at top of body
    const outlet = document.getElementById("app-content");
    if (outlet && outlet.parentElement) {
      outlet.parentElement.insertBefore(nav, outlet);
    } else {
      document.body.prepend(nav);
    }
  }
  return nav;
}


const NAV_LINK = "relative py-2 text-[15px] text-[var(--ha-muted)] transition-colors hover:text-[var(--ha-ink)] aria-[current=page]:text-[var(--ha-ink)] after:absolute after:inset-x-0 after:-bottom-px after:h-px after:origin-left after:scale-x-0 after:bg-[var(--ha-ink)] after:transition-transform hover:after:scale-x-100 aria-[current=page]:after:scale-x-100";
const MOBILE_LINK = "block border-b border-[var(--ha-line)] py-3 text-base text-[var(--ha-ink)]";

function renderNav() {
  const nav = ensureNav();
  const authenticated = isAuthenticated();
  const name = escapeHtml(getUserName() ?? "");
  const avatar = safeUrl(getProfilePicture());
  nav.className = "sticky top-0 z-40 border-b border-[var(--ha-line)] bg-[var(--ha-paper)]/90 backdrop-blur-md transition-shadow";

  const links = `
    <a href="/" data-nav class="${NAV_LINK}">Home</a>
    <a href="/listings" data-nav class="${NAV_LINK}">Browse all listings</a>
    ${authenticated ? `<a href="/create-listing" data-nav class="${NAV_LINK}">Create listing</a>` : ""}
  `;

  nav.innerHTML = `
    <div class="mx-auto flex h-18 max-w-7xl items-center justify-between gap-6 px-6">
      <div class="flex items-center gap-3">
        <button type="button" command="--toggle" commandfor="mobile-menu" class="-ml-2 inline-flex size-10 cursor-pointer items-center justify-center text-[var(--ha-ink)] sm:hidden" aria-label="Toggle menu">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-6 in-aria-expanded:hidden"><path d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-6 not-in-aria-expanded:hidden"><path d="M6 18 18 6M6 6l12 12" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <a href="/" class="group" aria-label="HammerAuctions home">${logoLockup()}</a>
      </div>

      <div class="hidden items-center gap-8 sm:flex">${links}</div>

      <div class="flex items-center gap-3">
        ${authenticated ? `
          <span class="hidden border border-[var(--ha-line)] bg-white px-3 py-1.5 text-sm tabular-nums md:inline-block" data-credits>Credits: …</span>
          <el-dropdown class="relative">
            <button class="flex cursor-pointer rounded-full ring-1 ring-[var(--ha-line)] transition hover:ring-[var(--ha-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ha-ink)]">
              <span class="sr-only">Open user menu</span>
              ${avatar
                ? `<img src="${avatar}" alt="" class="size-9 rounded-full object-cover" />`
                : `<span class="grid size-9 place-items-center rounded-full bg-[var(--ha-panel)] text-sm">${name.charAt(0).toUpperCase() || "?"}</span>`}
            </button>
            <el-menu anchor="bottom end" popover class="w-56 origin-top-right border border-[var(--ha-line)] bg-white py-2 shadow-xl transition transition-discrete [--anchor-gap:--spacing(2)] data-closed:scale-95 data-closed:transform data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in">
              <div class="border-b border-[var(--ha-line)] px-4 pb-2 text-sm">
                <p class="text-[var(--ha-muted)]">Logged in as</p>
                <p class="truncate font-medium">${name}</p>
                <p class="mt-1 text-xs tabular-nums text-[var(--ha-muted)] md:hidden" data-credits>Credits: …</p>
              </div>
              <a href="/my-profile" class="block px-4 py-2 text-sm hover:bg-[var(--ha-panel)] focus:bg-[var(--ha-panel)] focus:outline-hidden">Your profile</a>
              <a href="/create-listing" class="block px-4 py-2 text-sm hover:bg-[var(--ha-panel)] focus:bg-[var(--ha-panel)] focus:outline-hidden">Create listing</a>
              <a href="#" data-logout class="block px-4 py-2 text-sm hover:bg-[var(--ha-panel)] focus:bg-[var(--ha-panel)] focus:outline-hidden">Sign out</a>
            </el-menu>
          </el-dropdown>
        ` : `
          <a href="/login" data-link class="hidden text-[15px] text-[var(--ha-muted)] transition hover:text-[var(--ha-ink)] sm:inline">Log in</a>
          <a href="/register" data-link class="ha-btn ha-btn-outline min-h-10 px-4 text-sm">Register</a>
        `}
      </div>
    </div>

    <el-disclosure id="mobile-menu" hidden class="block border-t border-[var(--ha-line)] px-6 pb-4 sm:hidden">
      <a href="/" class="${MOBILE_LINK}">Home</a>
      <a href="/listings" class="${MOBILE_LINK}">Browse all listings</a>
      ${authenticated
        ? `<a href="/create-listing" class="${MOBILE_LINK}">Create listing</a><a href="/my-profile" class="${MOBILE_LINK}">Your profile</a>`
        : `<a href="/login" class="${MOBILE_LINK}">Log in</a>`}
    </el-disclosure>
  `;

  markActiveNav();

  // Attach logout handler if present
  const logoutLink = nav.querySelector("[data-logout]") as HTMLAnchorElement | null;
  if (logoutLink) {
    logoutLink.addEventListener("click", (e) => {
      e.preventDefault();
      clearAuth();
      // After logout, route to home
      history.pushState({ path: "/" }, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
  }

  // Populate credits for authenticated users
  const rawName = getUserName();
  if (authenticated && rawName) {
    updateCreditsInNav(rawName).catch(() => {
      nav.querySelectorAll<HTMLElement>("[data-credits]").forEach((el) => (el.textContent = "Credits: -"));
    });
  }
}

/** Highlight the nav link for the current route and close the mobile menu. */
function markActiveNav() {
  const path = window.location.pathname;
  document.querySelectorAll<HTMLAnchorElement>("#site-nav [data-nav]").forEach((link) => {
    const href = link.getAttribute("href") ?? "";
    const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.getElementById("mobile-menu")?.setAttribute("hidden", "");
}

window.addEventListener(
  "scroll",
  () => document.getElementById("site-nav")?.classList.toggle("shadow-sm", window.scrollY > 4),
  { passive: true },
);

function renderNotFound() {
  const outlet = document.getElementById("app-content");
  if (!outlet) return;
  const el = createHTML(`
    <section class="mx-auto max-w-3xl px-6 py-28 text-center ha-fade">
      <p class="ha-eyebrow">Error 404</p>
      <h1 class="ha-display mt-3 text-5xl">Page not found</h1>
      <p class="mt-4 text-[var(--ha-muted)]">The page you were looking for has been moved or no longer exists.</p>
      <a href="/listings" data-link class="ha-btn ha-btn-outline mt-8">Browse all listings</a>
    </section>
  `);
  if (el) outlet.replaceChildren(el);
}



// Initialize router
ensureAppShell();
// Ensure persistent shell elements for all routes
renderNav();
ensureFooter();
const routes: Route[] = [
  { path: "/", view: renderHome },
  { path: "/login", view: async () => (await import("./pages/login")).renderLogin() },
  { path: "/register", view: async () => (await import("./pages/register")).renderRegister() },
  { path: "/listings", view: async () => (await import("./pages/allListings")).renderAllListings() },
  { path: "/listings/:id", view: async (params) => {
      try {
        (await import("./pages/specificListing.ts")).renderSpecificListing(params);
      } catch (err) {
        console.error("Failed to load specificListing module", err);
        const outlet = document.getElementById("app-content");
        if (outlet) {
          outlet.replaceChildren(createHTML(`<section class="p-6"><div class="text-red-600">Failed to load listing page module. Try a hard refresh.</div></section>`)!);
        }
      }
    }
  },
  { path: "/listings/:id/edit", view: async (params) => (await import("./pages/editListing")).renderEditListing(params) },
  { path: "/my-profile", view: async () => (await import("./pages/myProfile")).renderMyProfile() },
  { path: "/my-profile/edit", view: async () => (await import("./pages/editProfile")).renderEditProfile() },
  { path: "/create-listing", view: async () => (await import("./pages/createListing")).renderCreateListing() },
];

const outletEl = document.getElementById("app-content") as HTMLElement | null;
const router = new Router(routes, outletEl ?? document.body, renderNotFound);

// After every route change: mark the active nav link and start at the top.
const resolveRoute = router.resolve.bind(router);
router.resolve = () => {
  resolveRoute();
  markActiveNav();
  window.scrollTo({ top: 0 });
};

// Initial render
router.resolve();

window.addEventListener("auth:changed", () => {
  renderNav();
});

// Refresh credits badge when app dispatches a credits:refresh event
window.addEventListener("credits:refresh", () => {
  if (isAuthenticated()) {
    const name = getUserName();
    if (name) updateCreditsInNav(name);
  }
});

// Re-fetch listings when crossing the mobile/desktop breakpoint
const reloadListing = window.matchMedia("(max-width: 639px)");
const onBreakpointChange = () => {
  // Only reload if we're on the home page (grid exists)
  if (document.getElementById("home-listings")) {
    loadHomeListings();
  }
};
if (typeof reloadListing.addEventListener === "function") {
  reloadListing.addEventListener("change", onBreakpointChange);
} else if (typeof (reloadListing as any).addListener === "function") {
  (reloadListing as any).addListener(onBreakpointChange);
}

function renderHome() {
  renderNav();
  ensureFooter();
  const outlet = document.getElementById("app-content");
  if (!outlet) return;
  const authenticated = isAuthenticated();
  const primaryCtaLabel = authenticated ? "Browse all listings" : "Log in";
  const secondaryCtaLabel = authenticated ? "How it works" : "Register";
  const primaryCtaHref = authenticated ? "/listings" : "/login";
  const secondaryCtaHref = authenticated ? "#how-it-works" : "/register";
  const el = createHTML(`
    <div>
      <section class="grid lg:grid-cols-12">
        <div class="flex flex-col justify-center bg-[var(--ha-panel)] px-6 py-16 sm:px-12 lg:col-span-5 lg:py-24 xl:pl-[max(3rem,calc((100vw-80rem)/2+1.5rem))]">
          <p class="ha-eyebrow ha-rise flex items-center gap-2"><span class="ha-live-dot" aria-hidden="true"></span> Live auctions</p>
          <h1 class="ha-display ha-rise mt-5 text-5xl sm:text-6xl xl:text-7xl" style="--ha-delay:80ms">Hammer<span class="block italic">Auctions</span></h1>
          <p class="ha-rise mt-5 max-w-md text-lg leading-relaxed text-[#45423c]" style="--ha-delay:160ms">Discover unique items and bid live. Join the excitement and win your next treasure.</p>
          <div class="ha-rise mt-8 flex flex-wrap gap-3" style="--ha-delay:240ms">
            <a href="${primaryCtaHref}" data-link class="ha-btn ha-btn-solid">${primaryCtaLabel}</a>
            <a href="${secondaryCtaHref}" data-link class="ha-btn ha-btn-outline">${secondaryCtaLabel}</a>
          </div>
        </div>
        <div class="hero-section relative min-h-80 bg-[var(--ha-ink)] lg:col-span-7 lg:min-h-[34rem]">
          <div class="ha-shimmer absolute inset-0 opacity-20"></div>
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-6 py-20">
        <div class="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p class="ha-eyebrow">Last chance</p>
            <h2 class="ha-display mt-2 text-4xl sm:text-5xl">Ending soon</h2>
          </div>
          <a href="/listings" data-link class="text-[15px] underline underline-offset-4 hover:no-underline">See all listings</a>
        </div>
        <div id="home-listings" class="ha-lot-grid sm:grid-cols-2 lg:grid-cols-4"></div>
      </section>

      <section id="how-it-works" class="border-y border-[var(--ha-line)] bg-white">
        <div class="mx-auto grid max-w-7xl gap-12 px-6 py-20 md:grid-cols-3">
          ${[
            ["01", "Find", "Browse live lots, search by title or filter by tag to find something you love."],
            ["02", "Bid", "Place a bid with your credits. Every bid is shown live in the lot's bid history."],
            ["03", "Win", "Hold the highest bid when the countdown ends and the lot is yours."],
          ].map(([num, title, text]) => `
            <div>
              <p class="ha-display text-5xl text-[var(--ha-accent)]">${num}</p>
              <h3 class="ha-display mt-4 text-2xl">${title}</h3>
              <p class="mt-2 leading-relaxed text-[var(--ha-muted)]">${text}</p>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-6 py-20">
        <div class="grid overflow-hidden bg-[var(--ha-navy)] text-white lg:grid-cols-2">
          <div class="p-10 sm:p-14">
            <p class="ha-eyebrow !text-white/50">Thinking of selling?</p>
            <h2 class="ha-display mt-3 text-4xl sm:text-5xl">Online evaluation</h2>
          </div>
          <div class="flex flex-col justify-center gap-5 border-t border-white/10 p-10 text-lg leading-relaxed text-white/80 sm:p-14 lg:border-t-0 lg:border-l">
            <p>Send in your items you’d like to auction away! One of our professional and certified “item handlers” will confirm your price for you by doing extensive research on your item! Maybe you’ve got a hidden gem?</p>
            <p class="text-base text-white/60">Press read more to learn more about our online evaluation programme!</p>
            <a href="#" data-link class="ha-btn ha-btn-outline w-fit !border-white !text-white hover:!bg-white hover:!text-[var(--ha-ink)]">Read more</a>
          </div>
        </div>
      </section>

      <section class="mx-auto max-w-3xl px-6 pb-24 text-center">
        <h2 class="ha-display text-3xl leading-tight sm:text-4xl">Sign up at Auction House’s newsletter — get updates about the hottest auctions!</h2>
        <a href="#" data-link class="ha-btn ha-btn-outline mt-8">Sign up</a>
      </section>
    </div>
  `);
  if (el) outlet.replaceChildren(el);
  loadHeroHighlight();
  loadHomeListings();
}

async function loadHomeListings() {
  const grid = document.getElementById("home-listings");
  if (!grid) return;
  const matchesSmBreakpoint = typeof window.matchMedia === "function" && window.matchMedia("(max-width: 639px)").matches;
  const widthMobile = (window.innerWidth || document.documentElement.clientWidth) < 640;
  const isMobile = matchesSmBreakpoint || widthMobile; // Treat as mobile if either check says so
  const limit = isMobile ? 4 : 8;
  grid.innerHTML = renderListingCardSkeletons(limit);
  try {
    const { data } = await fetchListings({ _active: true, _bids: true, sort: "endsAt", sortOrder: "asc", limit });
    if (!data || data.length === 0) {
      grid.outerHTML = `<p id="home-listings" class="border border-dashed border-[var(--ha-line)] p-10 text-center text-[var(--ha-muted)]">No listings found.</p>`;
      return;
    }
    grid.innerHTML = data.map((item, i) => renderListingCard(item, i)).join("");
    startCountdowns();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    grid.innerHTML = `<p class="col-span-full p-6 text-[var(--ha-urgent)]">Failed to load listings: ${escapeHtml(message)}</p>`;
  }
}

async function loadHeroHighlight() {
  const hero = document.querySelector<HTMLElement>(".hero-section");
  if (!hero) return;
  try {
    // Fetch a larger sample of ongoing listings and include bids for current price
    const { data } = await fetchListings({ _active: true, _bids: true, sort: "endsAt", sortOrder: "asc", limit: 50 });
    if (!data || data.length === 0) {
      hero.innerHTML = `<div class="grid h-full place-items-center p-10 text-white/70">No active auctions</div>`;
      return;
    }
    // Pick the item with the most bids (robust to API variations)
    const getBidCount = (it: any) => (Array.isArray(it?.bids) ? it.bids.length : (it?._count?.bids ?? 0));
    const top = data.reduce((best, item) => (getBidCount(item) > getBidCount(best) ? item : best), data[0]);

    const cover = safeUrl(top.media?.[0]?.url);
    const title = escapeHtml(top.title || "Untitled");
    const bidsCount = top._count?.bids ?? 0;
    const currentPrice = highestBid(top);

    hero.innerHTML = `
      ${cover
        ? `<img src="${cover}" alt="${escapeHtml(top.media?.[0]?.alt || top.title || "")}" fetchpriority="high" data-fallback class="ha-fade absolute inset-0 h-full w-full object-cover" />`
        : `<div class="absolute inset-0 bg-[var(--ha-navy)]"></div>`}
      <div class="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"></div>
      <a href="/listings/${encodeURIComponent(top.id)}" data-link class="group ha-rise absolute right-6 bottom-6 left-6 block max-w-md bg-white p-6 shadow-2xl transition hover:-translate-y-1 sm:left-auto" style="--ha-delay:300ms">
        <p class="ha-eyebrow">Most bids right now</p>
        <h2 class="ha-display mt-2 text-2xl leading-tight group-hover:underline decoration-1 underline-offset-4">${title}</h2>
        <p class="mt-3 text-sm text-[var(--ha-muted)]">${bidsCount} bids <span aria-hidden="true">|</span> <span class="ha-countdown" data-ends-at="${escapeHtml(top.endsAt)}">${formatTimeLeft(top.endsAt)}</span></p>
        <p class="mt-1 text-sm">Current bid: <strong>${formatCredits(currentPrice)}</strong></p>
        <span class="mt-4 inline-flex items-center gap-2 text-sm font-medium">View listing <span aria-hidden="true" class="transition-transform group-hover:translate-x-1">→</span></span>
      </a>
    `;
    startCountdowns();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    hero.innerHTML = `<div class="grid h-full place-items-center p-10 text-red-200">Failed to load highlight: ${escapeHtml(message)}</div>`;
  }
}

async function updateCreditsInNav(profileName: string) {
  try {
    const envelope = await fetchCredits(profileName);
    const credits = envelope?.data?.credits;
    document.querySelectorAll<HTMLElement>("#site-nav [data-credits]").forEach((el) => {
      el.textContent = credits !== undefined ? `Credits: ${credits.toLocaleString()}` : "Credits: -";
    });
  } catch {
    document.querySelectorAll<HTMLElement>("#site-nav [data-credits]").forEach((el) => (el.textContent = "Credits: -"));
  }
}