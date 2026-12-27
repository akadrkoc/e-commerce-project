import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getPrisma } from "./prisma";
import { PRODUCT_ID } from "./cart-limits";
import type { CartLine } from "./checkout-schema";
import { sumCents } from "./money";

const cardFields = {
  id: true,
  name: true,
  priceCents: true,
  image: true,
  category: true,
  description: true,
} as const;

/**
 * Public catalogue, shared between visitors for up to a minute. Checkout never
 * uses this cache; see quoteCart.
 */
export const listProducts = unstable_cache(
  () =>
    getPrisma().product.findMany({
      where: { active: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: cardFields,
    }),
  // Bump the version when the selected fields change: entries outlive deployments.
  ["products", "v2"],
  { revalidate: 60 }
);

/** Deduplicated per request, since metadata and page both need the product. */
export const getProduct = cache(async (id: string) => {
  if (!PRODUCT_ID.test(id)) return null;
  return getPrisma().product.findFirst({
    where: { id, active: true },
    select: cardFields,
  });
});

export interface QuotedItem {
  id: string;
  name: string;
  image: string;
  priceCents: number;
  quantity: number;
}

export interface Quote {
  items: QuotedItem[];
  unavailable: string[];
  totalCents: number;
}

/** Prices a cart from the database: the only source of amounts we charge. */
export async function quoteCart(lines: CartLine[]): Promise<Quote> {
  const products = await getPrisma().product.findMany({
    where: { id: { in: lines.map((line) => line.id) }, active: true },
    select: { id: true, name: true, image: true, priceCents: true },
  });
  const byId = new Map(products.map((product) => [product.id, product]));

  const items: QuotedItem[] = [];
  const unavailable: string[] = [];
  for (const { id, quantity } of lines) {
    const product = byId.get(id);
    if (product) items.push({ ...product, quantity });
    else unavailable.push(id);
  }
  return { items, unavailable, totalCents: sumCents(items) };
}
