import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listProducts } from "@/lib/catalog";
import { getAppUrl } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = getAppUrl();
  const products = await listProducts();
  return [
    { url: base },
    { url: `${base}/products` },
    ...products.map(({ id }) => ({ url: `${base}/products/${id}` })),
  ];
}
