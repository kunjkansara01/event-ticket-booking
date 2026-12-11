import type { Category } from "./types.js";

/** Each category's signature gradient (Tailwind gradient stops). */
export const categoryAccent: Record<Category, string> = {
  concert: "from-fuchsia-500 via-pink-400 to-orange-300",
  conference: "from-sky-400 via-indigo-400 to-violet-500",
  sports: "from-emerald-400 via-teal-300 to-cyan-300",
  theatre: "from-amber-300 via-orange-400 to-rose-500"
};

/** A faint wash of the category colour, used for hover blooms. */
export const categoryTint: Record<Category, string> = {
  concert: "from-fuchsia-500/12",
  conference: "from-sky-500/12",
  sports: "from-emerald-500/12",
  theatre: "from-amber-500/12"
};
