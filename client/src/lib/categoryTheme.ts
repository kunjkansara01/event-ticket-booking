import type { Category } from "./types.js";

/** Each category's signature two-ink gradient (Tailwind gradient stops). */
export const categoryAccent: Record<Category, string> = {
  concert: "from-pink to-tangerine",
  conference: "from-ultra to-sky",
  sports: "from-mint to-lime",
  theatre: "from-violet to-pink"
};

/** Solid sticker fill + a text colour that clears 4.5:1 on it. */
export const categorySticker: Record<Category, string> = {
  concert: "bg-pink text-ink",
  conference: "bg-ultra text-white",
  sports: "bg-mint text-ink",
  theatre: "bg-violet text-white"
};

/** The category's main ink as a CSS colour (for --btn-bg on active chips). */
export const categoryInk: Record<Category, string> = {
  concert: "var(--color-pink)",
  conference: "var(--color-sky)",
  sports: "var(--color-mint)",
  theatre: "var(--color-violet)"
};

/** A faint wash of the category colour, used for hover blooms. */
export const categoryTint: Record<Category, string> = {
  concert: "from-pink/15",
  conference: "from-ultra/15",
  sports: "from-mint/15",
  theatre: "from-violet/15"
};
