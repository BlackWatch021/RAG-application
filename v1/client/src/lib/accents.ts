// Colour palettes the user can pick from (account menu → Colour).
// Each palette only changes the accent: buttons, links, citation chips, focus rings.
// The calm base (off-white background, soft text) stays the same.
// The colours themselves live in globals.css under html[data-accent="…"].

export const ACCENTS = [
  { id: "sage", label: "Sage", swatch: "oklch(0.6 0.07 170)" },
  { id: "ocean", label: "Ocean", swatch: "oklch(0.6 0.08 235)" },
  { id: "lavender", label: "Lavender", swatch: "oklch(0.62 0.08 295)" },
  { id: "clay", label: "Clay", swatch: "oklch(0.62 0.09 45)" },
  { id: "rose", label: "Rose", swatch: "oklch(0.62 0.08 5)" },
  { id: "slate", label: "Slate", swatch: "oklch(0.5 0.02 260)" },
] as const;

export type AccentId = (typeof ACCENTS)[number]["id"];
export const DEFAULT_ACCENT: AccentId = "sage";
export const ACCENT_STORAGE_KEY = "accent";

/**
 * Runs in <head> before the page paints, so a saved palette shows from the first frame
 * (no flash of the default colour). Same trick next-themes uses for dark mode.
 */
export const ACCENT_SCRIPT = `try{var a=localStorage.getItem("${ACCENT_STORAGE_KEY}");if(a&&${JSON.stringify(
  ACCENTS.map((a) => a.id),
)}.indexOf(a)>-1)document.documentElement.dataset.accent=a}catch(e){}`;
