import { createHTML } from "../services/utils";
import { isAuthenticated, getUserName, refreshAvatarFromProfile } from "../storage/authentication";
import { fetchProfile, updateProfile } from "../services/auctionHouseAPI";
import { escapeHtml, safeUrl } from "../ui/format";
import { breadcrumb, sectionHeading } from "../ui/listingForm";

const URL_LIMIT = 300;
const BIO_LIMIT = 160;

function messageCard(title: string, text: string, actions: string): string {
  return `
    <section class="mx-auto max-w-7xl px-6 py-20">
      <div class="ha-rise mx-auto max-w-xl border border-[var(--ha-line)] bg-white p-10 text-center">
        <p class="ha-eyebrow">Your account</p>
        <h1 class="ha-display mt-3 text-4xl text-[var(--ha-ink)]">${title}</h1>
        <p class="mt-4 text-[var(--ha-muted)]">${text}</p>
        <div class="mt-8 flex justify-center gap-3">${actions}</div>
      </div>
    </section>`;
}

/** URL + description inputs with a preview tile, for avatar or banner. */
function imageFields(key: "avatar" | "banner", url: string, alt: string): string {
  const round = key === "avatar";
  const safe = safeUrl(url);
  return `
    <div class="grid grid-cols-[4.5rem_1fr] gap-4">
      <div id="${key}Thumb" class="${round ? "rounded-full" : ""} aspect-square overflow-hidden border border-[var(--ha-line)] bg-[var(--ha-panel)]">
        ${safe ? `<img src="${safe}" alt="" class="h-full w-full object-cover" data-fallback />` : `<div class="ha-noimg !min-h-0 text-[10px]">None</div>`}
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label for="${key}Url" class="mb-1.5 block text-xs text-[var(--ha-muted)]">Image URL</label>
          <input id="${key}Url" type="url" placeholder="https://..." value="${escapeHtml(url)}" class="ha-field" />
        </div>
        <div>
          <label for="${key}Alt" class="mb-1.5 block text-xs text-[var(--ha-muted)]">Image description</label>
          <input id="${key}Alt" type="text" placeholder="${round ? "Avatar description" : "Banner description"}" value="${escapeHtml(alt)}" class="ha-field" />
        </div>
      </div>
    </div>`;
}

export async function renderEditProfile() {
  const outlet = document.getElementById("app-content");
  if (!outlet) return;

  if (!isAuthenticated()) {
    const el = createHTML(messageCard(
      "Edit profile",
      "Log in to update your bio, avatar and banner.",
      `<a href="/login" data-link class="ha-btn ha-btn-solid">Log in</a><a href="/register" data-link class="ha-btn ha-btn-outline">Register</a>`,
    ));
    if (el) outlet.replaceChildren(el);
    return;
  }

  const name = getUserName();
  if (!name) {
    const el = createHTML(messageCard("Profile not found", "We could not find your profile. Try logging in again.", `<a href="/login" data-link class="ha-btn ha-btn-solid">Log in</a>`));
    if (el) outlet.replaceChildren(el);
    return;
  }

  outlet.replaceChildren(createHTML(`
    <section class="mx-auto max-w-7xl px-6 py-14" aria-busy="true" aria-label="Loading profile">
      <div class="ha-shimmer h-4 w-60"></div>
      <div class="ha-shimmer mt-8 h-14 w-80 max-w-full"></div>
      <div class="mt-12 grid gap-12 lg:grid-cols-12">
        <div class="space-y-4 lg:col-span-7"><div class="ha-shimmer h-36"></div><div class="ha-shimmer h-11"></div><div class="ha-shimmer h-11"></div></div>
        <div class="ha-shimmer h-72 lg:col-span-5"></div>
      </div>
    </section>`)!);

  try {
    const env = await fetchProfile(name);
    const profile = env.data;
    const displayName = escapeHtml(profile?.name ?? name);

    const el = createHTML(`
      <section class="mx-auto max-w-7xl px-6 py-10 lg:py-14">
        ${breadcrumb([{ label: "Home", href: "/" }, { label: "My profile", href: "/my-profile" }, { label: "Edit profile" }])}

        <header class="ha-rise mt-8 max-w-2xl">
          <p class="ha-eyebrow">Your account</p>
          <h1 class="ha-display mt-3 text-5xl text-[var(--ha-ink)] sm:text-6xl">Edit profile</h1>
          <p class="mt-4 text-lg text-[var(--ha-muted)]">Tell bidders a little about yourself and choose how your profile looks. The preview updates as you type.</p>
        </header>

        <div class="mt-12 grid gap-12 lg:grid-cols-12">
          <form id="edit-profile-form" class="lg:col-span-7" novalidate>
            <fieldset class="ha-rise border-t border-[var(--ha-line)] pt-8" style="--ha-delay:80ms">
              <legend class="sr-only">About you</legend>
              ${sectionHeading("01", "About you", "A short bio shown on your profile.")}
              <div class="mb-1.5 flex items-baseline justify-between">
                <label for="bio" class="text-sm font-medium text-[var(--ha-ink)]">Bio</label>
                <span id="bio-count" class="text-xs text-[var(--ha-muted)] tabular-nums">0 / ${BIO_LIMIT}</span>
              </div>
              <textarea id="bio" name="bio" rows="4" placeholder="Collector of vintage cameras and mid-century furniture." class="ha-field py-3">${escapeHtml(profile?.bio ?? "")}</textarea>
            </fieldset>

            <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:140ms">
              <legend class="sr-only">Avatar</legend>
              ${sectionHeading("02", "Avatar", "A square photo works best. It is shown round.")}
              ${imageFields("avatar", profile?.avatar?.url ?? "", profile?.avatar?.alt ?? "")}
            </fieldset>

            <fieldset class="ha-rise mt-12 border-t border-[var(--ha-line)] pt-8" style="--ha-delay:200ms">
              <legend class="sr-only">Banner</legend>
              ${sectionHeading("03", "Banner", "A wide image across the top of your profile.")}
              ${imageFields("banner", profile?.banner?.url ?? "", profile?.banner?.alt ?? "")}
              <p class="mt-4 text-xs text-[var(--ha-muted)]">Use public image links (http or https), up to ${URL_LIMIT} characters.</p>
            </fieldset>

            <div class="mt-12 border-t border-[var(--ha-line)] pt-8">
              <p id="profile-msg" role="status" aria-live="polite" class="min-h-5 text-sm"></p>
              <div class="mt-4 flex flex-wrap gap-3">
                <button type="submit" class="ha-btn ha-btn-solid min-w-44">Save changes</button>
                <a href="/my-profile" data-link class="ha-btn ha-btn-outline">Cancel</a>
              </div>
            </div>
          </form>

          <aside class="lg:col-span-5" aria-label="Profile preview">
            <div class="lg:sticky lg:top-24">
              <p class="ha-eyebrow flex items-center gap-2"><span class="ha-live-dot" aria-hidden="true"></span> Live preview</p>
              <div class="mt-4 overflow-hidden border border-[var(--ha-line)] bg-white" inert>
                <div id="preview-banner" class="relative h-36 bg-[var(--ha-navy)]"></div>
                <div class="px-6 pb-7">
                  <div id="preview-avatar" class="relative z-10 -mt-10 h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-[var(--ha-panel)]"></div>
                  <p class="ha-eyebrow mt-4">Member</p>
                  <p class="ha-display mt-1 text-3xl text-[var(--ha-ink)]">${displayName}</p>
                  <p id="preview-bio" class="mt-3 text-sm text-[var(--ha-muted)]"></p>
                </div>
              </div>
              <div class="mt-8 bg-[var(--ha-panel)] p-6">
                <p class="ha-eyebrow">Tips</p>
                <ul class="mt-4 space-y-3 text-sm text-[#45423c]">
                  <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> A friendly face builds trust with bidders.</li>
                  <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Mention what you collect or sell.</li>
                  <li class="flex gap-3"><span class="text-[var(--ha-accent)]">—</span> Describe your images for screen-reader users.</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </section>
    `);

    if (!el) return;
    outlet.replaceChildren(el);

    const form = el.querySelector("#edit-profile-form") as HTMLFormElement;
    const msg = el.querySelector("#profile-msg") as HTMLElement;
    const submitBtn = form.querySelector("button[type=submit]") as HTMLButtonElement;
    const bioEl = el.querySelector("#bio") as HTMLTextAreaElement;
    const bioCount = el.querySelector("#bio-count") as HTMLElement;
    const avatarUrlEl = el.querySelector("#avatarUrl") as HTMLInputElement;
    const avatarAltEl = el.querySelector("#avatarAlt") as HTMLInputElement;
    const bannerUrlEl = el.querySelector("#bannerUrl") as HTMLInputElement;
    const bannerAltEl = el.querySelector("#bannerAlt") as HTMLInputElement;
    const previewBanner = el.querySelector("#preview-banner") as HTMLElement;
    const previewAvatar = el.querySelector("#preview-avatar") as HTMLElement;
    const previewBio = el.querySelector("#preview-bio") as HTMLElement;
    const initial = escapeHtml((profile?.name ?? name).charAt(0).toUpperCase());

    const setMessage = (text: string, kind: "error" | "info" = "error") => {
      msg.textContent = text;
      msg.className = `min-h-5 text-sm ${kind === "error" ? "text-[var(--ha-urgent)]" : "text-[var(--ha-muted)]"}`;
    };

    function updateBio() {
      const len = bioEl.value.trim().length;
      bioCount.textContent = `${len} / ${BIO_LIMIT}`;
      bioCount.className = `text-xs tabular-nums ${len > BIO_LIMIT ? "text-[var(--ha-urgent)]" : "text-[var(--ha-muted)]"}`;
      previewBio.textContent = bioEl.value.trim() || "No bio yet.";
    }

    function updateImages() {
      const avatar = safeUrl(avatarUrlEl.value.trim());
      const banner = safeUrl(bannerUrlEl.value.trim());
      const img = (src: string) => `<img src="${src}" alt="" class="h-full w-full object-cover" data-fallback />`;
      const none = `<div class="ha-noimg !min-h-0 text-[10px]">None</div>`;
      (el!.querySelector("#avatarThumb") as HTMLElement).innerHTML = avatar ? img(avatar) : none;
      (el!.querySelector("#bannerThumb") as HTMLElement).innerHTML = banner ? img(banner) : none;
      previewAvatar.innerHTML = avatar
        ? img(avatar)
        : `<span class="ha-display grid h-full place-items-center text-3xl text-[var(--ha-accent)]">${initial}</span>`;
      previewBanner.innerHTML = banner
        ? `<img src="${banner}" alt="" class="absolute inset-0 h-full w-full object-cover" data-fallback />`
        : `<div class="ha-shimmer absolute inset-0 opacity-20"></div>`;
    }

    let imageTimer: number | undefined;
    form.addEventListener("input", (e) => {
      if (e.target === avatarUrlEl || e.target === bannerUrlEl) {
        // Wait until typing pauses before loading the image.
        window.clearTimeout(imageTimer);
        imageTimer = window.setTimeout(updateImages, 400);
      } else if (e.target === bioEl) {
        updateBio();
      }
    });
    updateBio();
    updateImages();

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      msg.textContent = "";

      if (bioEl.value.trim().length > BIO_LIMIT) {
        setMessage(`Your bio can be at most ${BIO_LIMIT} characters.`);
        bioEl.focus();
        return;
      }
      const aUrl = avatarUrlEl.value.trim();
      const bUrl = bannerUrlEl.value.trim();
      for (const [url, input, label] of [[aUrl, avatarUrlEl, "Avatar"], [bUrl, bannerUrlEl, "Banner"]] as const) {
        if (url && !/^https?:\/\//i.test(url)) {
          setMessage(`${label} URL must start with http:// or https://.`);
          input.focus();
          return;
        }
        if (url.length > URL_LIMIT) {
          setMessage(`${label} URL is too long (max ${URL_LIMIT} characters).`);
          input.focus();
          return;
        }
      }

      try {
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving…";
        setMessage("Saving…", "info");
        await updateProfile(name, {
          bio: bioEl.value.trim() || undefined,
          avatar: aUrl ? { url: aUrl, alt: avatarAltEl.value.trim() } : undefined,
          banner: bUrl ? { url: bUrl, alt: bannerAltEl.value.trim() } : undefined,
        });
        // Keep the avatar in the navigation bar in sync with the new one.
        await refreshAvatarFromProfile();
        history.pushState({ path: "/my-profile" }, "", "/my-profile");
        window.dispatchEvent(new PopStateEvent("popstate"));
      } catch (err: any) {
        setMessage(err?.message ?? "Failed to update profile.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Save changes";
      }
    });
  } catch (err: any) {
    const el = createHTML(messageCard(
      "Could not load your profile",
      escapeHtml(err?.message ?? "Unknown error"),
      `<a href="/my-profile" data-link class="ha-btn ha-btn-outline">Back to profile</a>`,
    ));
    if (el) outlet.replaceChildren(el);
  }
}
