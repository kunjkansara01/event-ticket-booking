import type { Category } from "../lib/types.js";
import { categoryAccent, categorySticker } from "../lib/categoryTheme.js";

const icons: Record<Category, string> = {
  concert: "🎸",
  conference: "🎤",
  sports: "🏟️",
  theatre: "🎭"
};

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wide ${categorySticker[category]}`}
    >
      <span aria-hidden>{icons[category]}</span>
      {category}
    </span>
  );
}

/** Thick band of the category's signature gradient along a card's top edge. */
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
      className={`pointer-events-none absolute inset-x-0 top-0 h-3 border-b-2 border-ink bg-linear-to-r ${categoryAccent[category]} ${className}`}
    />
  );
}
