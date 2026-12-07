/** Thin-line gavel mark. Colour comes from `currentColor`. */
export function logoMark(className = "h-7 w-7"): string {
  return `<svg class="${className}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <g transform="rotate(-45 13 11)"><rect x="6" y="7.5" width="14" height="7" rx="1.6"/><path d="M9.5 7.5v7M16.5 7.5v7"/></g>
    <path d="M15.5 13.5 25.5 23.5"/><path d="M17 28.5h12"/>
  </svg>`;
}

/**
 * Full logo: gavel + "Hammer*Auctions*" wordmark.
 * `tone: "dark"` is for navy backgrounds (footer).
 */
export function logoLockup(opts: { tone?: "light" | "dark"; size?: "md" | "lg" } = {}): string {
  const dark = opts.tone === "dark";
  const lg = opts.size === "lg";
  return `<span class="inline-flex items-center gap-2.5">
    <span class="${dark ? "text-[#d6bd8f]" : "text-[var(--ha-accent)]"} transition-transform duration-300 group-hover:-rotate-12">${logoMark(lg ? "h-10 w-10" : "h-8 w-8")}</span>
    <span class="ha-display ${lg ? "text-3xl" : "text-2xl"} tracking-tight ${dark ? "text-white" : "text-[var(--ha-ink)]"}">Hammer<span class="italic">Auctions</span></span>
  </span>`;
}
