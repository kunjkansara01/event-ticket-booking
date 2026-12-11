import type { Category } from "../lib/types.js";
import { categoryAccent } from "../lib/categoryTheme.js";

const styles: Record<Category, string> = {
  concert: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/25",
  conference: "bg-sky-500/15 text-sky-300 border-sky-500/25",
  sports: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
  theatre: "bg-amber-500/15 text-amber-300 border-amber-500/25"
};

const icons: Record<Category, string> = {
  concert: "🎸",
  conference: "🎤",
  sports: "🏟️",
  theatre: "🎭"
};

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${styles[category]}`}
    >
      <span aria-hidden>{icons[category]}</span>
      {category}
    </span>
  );
}

/** Thin strip of the category's signature gradient along a card's top edge. */
export function CategoryAccent({
  category,
  className = ""
}: {
  category: Category;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-linear-to-r ${categoryAccent[category]} ${className}`}
    />
  );
}
