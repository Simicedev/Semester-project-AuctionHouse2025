import { formatTimeLeft, isEnded } from "./format";

/**
 * One shared 1-second ticker for every element with `data-ends-at`.
 * It stops by itself when no countdowns are left on the page, so views
 * never leak intervals when the router swaps content.
 *
 * Each element gets `data-urgent` (< 1 hour left) and `data-ended` when
 * time runs out, and fires a bubbling `countdown:ended` event once.
 */
let ticker: number | null = null;

function tick() {
  const elements = document.querySelectorAll<HTMLElement>("[data-ends-at]");
  if (elements.length === 0) {
    stopCountdowns();
    return;
  }
  elements.forEach((el) => {
    const endsAt = el.dataset.endsAt;
    if (!endsAt) return;
    const remaining = new Date(endsAt).getTime() - Date.now();
    el.textContent = formatTimeLeft(endsAt);
    el.toggleAttribute("data-urgent", remaining > 0 && remaining < 60 * 60 * 1000);
    if (isEnded(endsAt) && !el.hasAttribute("data-ended")) {
      el.setAttribute("data-ended", "");
      el.dispatchEvent(new CustomEvent("countdown:ended", { bubbles: true }));
    }
  });
}

export function startCountdowns() {
  tick();
  if (ticker === null) ticker = window.setInterval(tick, 1000);
}

export function stopCountdowns() {
  if (ticker !== null) {
    window.clearInterval(ticker);
    ticker = null;
  }
}
