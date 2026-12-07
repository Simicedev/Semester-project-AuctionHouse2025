import { registerUser, loginUser } from "../services/authApi";
import { updateProfile } from "../services/auctionHouseAPI";
import { setAuth, emitAuthChanged } from "../storage/authentication";
import { createHTML } from "../services/utils";

const outletId = "app-content";

export function renderRegister() {
  const root = document.getElementById(outletId);
  if (!root) return;
  const el = createHTML(`
    <section class="main-color min-h-screen">
      <div class="relative grid w-full min-h-screen md:grid-cols-2">
        <div class="hidden md:flex h-full flex-col justify-center p-8 text-white">
          <div class="max-w-[80%]">
            <h2 class="text-4xl font-extrabold mb-3">
              <span class="bg-clip-text text-transparent bg-linear-to-r from-[#f1ede6] to-[#c9b48f]">HammerAuctions</span>
            </h2>
            <p class="text-white/80 mb-5 text-xl">Create your account to start bidding and listing.</p>
            <ul class="space-y-2 text-white/80 text-lg">
              <li>• Build a profile with avatar and banner</li>
              <li>• Earn and track credits for bidding</li>
              <li>• Follow auctions with live countdowns</li>
              <li>• x@stud.noroff.no required</li>
            </ul>
          </div>
        </div>
        <div class="bg-white h-full md:flex p-0">     
          <div class="p-8 flex-1">
          <h1 class="ha-display text-4xl mb-1">Register</h1>
          <p class="text-gray-600 mb-4 text-lg">Join HammerAuctions — it’s quick and free.</p>
          <form id="register-form" class="flex flex-col gap-3">
            <label class="flex flex-col text-sm font-medium text-gray-700">Username
              <input class="mt-1 border rounded-none p-2 text-black bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[var(--ha-ink)]" name="name" required pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscore only" />
            </label>
            <label class="flex flex-col text-sm font-medium text-gray-700">Email
              <input class="mt-1 border rounded-none p-2 text-black bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[var(--ha-ink)]" name="email" type="email" required />
            </label>
            <label class="flex flex-col text-sm font-medium text-gray-700">Password
              <input class="mt-1 border rounded-none p-2 text-black bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[var(--ha-ink)]" name="password" type="password" minlength="8" required />
            </label>
            <label class="flex flex-col text-sm font-medium text-gray-700">Avatar URL
              <input class="mt-1 border rounded-none p-2 text-black bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[var(--ha-ink)]" name="avatar" type="url" placeholder="https://..." />
            </label>
            <label class="flex flex-col text-sm font-medium text-gray-700">Banner URL
              <input class="mt-1 border rounded-none p-2 text-black bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[var(--ha-ink)]" name="banner" type="url" placeholder="https://..." />
            </label>
            <label class="flex flex-col text-sm font-medium text-gray-700">Bio (optional)
              <textarea class="mt-1 border rounded-none p-2 text-black bg-gray-100 focus:outline-none focus:ring-2 focus:ring-[var(--ha-ink)]" name="bio" rows="4" placeholder="Tell us about yourself"></textarea>
            </label>
            <div class="flex items-start gap-2 mb-1">
              <input id="checkbox-2" type="checkbox" required class="mt-1 w-4 h-4 text-[var(--ha-accent)] bg-gray-100 border-gray-300 rounded-sm focus:ring-[var(--ha-ink)]" />
              <label for="checkbox-2" class="text-sm font-medium text-gray-700">I agree to the <a href="#" class="text-[var(--ha-accent)] hover:underline">terms and conditions</a>.</label>
            </div>
            <button class="mt-2 bg-[var(--ha-ink)] hover:bg-[#2b2b2b] text-white font-semibold py-2 px-4 rounded-none transition" type="submit">Create account</button>
            <p id="register-msg" class="mt-2 text-sm text-gray-700"></p>
            <div class="mt-3 text-sm text-gray-600">Already have an account? <a href="/login" data-link class="text-[var(--ha-accent)] hover:underline">Login</a></div>
          </form>
          </div>
        </div>
      </div>
    </section>
  `);
  if (el) root.replaceChildren(el);

  const form = document.getElementById(
    "register-form"
  ) as HTMLFormElement | null;
  const msg = document.getElementById("register-msg");
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const body = {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      password: String(formData.get("password") || ""),
      avatar: formData.get("avatar")
        ? { url: String(formData.get("avatar")), alt: "Avatar" }
        : undefined,
      banner: formData.get("banner")
        ? { url: String(formData.get("banner")), alt: "Banner" }
        : undefined,
    };
    const bio = String(formData.get("bio") || "").trim();
    if (msg) msg.textContent = "Registering…";
    try {
      const response = await registerUser(body);
      console.log("Register response:", response);
      const loginRes = await loginUser({
        email: body.email,
        password: body.password,
      });
      setAuth({
        accessToken: loginRes.data.accessToken,
        name: loginRes.data.name,
        email: loginRes.data.email,
      });
      console.log(
        "register.ts: accessToken now in LS?",
        localStorage.getItem("accessToken")
      );
      emitAuthChanged();
      // Optionally set bio via profile update after registration
      if (bio) {
        try {
          await updateProfile(loginRes.data.name, { bio });
        } catch (e) {
          console.warn("Failed to set bio on registration:", e);
        }
      }
      if (msg) msg.textContent = `Registered as ${loginRes.data.name}`;
      history.pushState({ path: "/" }, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    } catch (err: any) {
      if (msg) msg.textContent = err?.message || "Registration failed";
    }
  });
}
