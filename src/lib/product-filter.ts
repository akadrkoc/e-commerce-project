export const SORTS = {
  newest: "Newest",
  name: "Name",
  "price-asc": "Price, low to high",
  "price-desc": "Price, high to low",
} as const;

export type Sort = keyof typeof SORTS;

export interface Filters {
  q: string;
  category: string;
  sort: Sort;
}

interface Filterable {
  name: string;
  category: string;
  description: string;
  priceCents: number;
}

/** Reads filters from the URL. Unknown sort orders fall back to the default. */
export function parseFilters(params: { get(name: string): string | null }): Filters {
  const sort = params.get("sort") ?? "";
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    category: params.get("category") ?? "",
    sort: Object.hasOwn(SORTS, sort) ? (sort as Sort) : "newest",
  };
}

/** The query string for the filters, without defaults. */
export function toQuery({ q, category, sort }: Filters) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (sort !== "newest") params.set("sort", sort);
  const query = params.toString();
  return query && `?${query}`;
}

/** Expects products in "newest" order. Every search word must match somewhere. */
export function filterProducts<T extends Filterable>(products: T[], filters: Filters) {
  const words = filters.q.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = products.filter((product) => {
    if (filters.category && product.category !== filters.category) return false;
    const text =
      `${product.name} ${product.category} ${product.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  switch (filters.sort) {
    case "name":
      return matches.sort((a, b) => a.name.localeCompare(b.name, "en"));
    case "price-asc":
      return matches.sort((a, b) => a.priceCents - b.priceCents);
    case "price-desc":
      return matches.sort((a, b) => b.priceCents - a.priceCents);
    default:
      return matches;
  }
}
