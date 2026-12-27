import type { Metadata } from "next";
import { listProducts } from "@/lib/catalog";
import ProductBrowser from "@/components/ProductBrowser";

export const metadata: Metadata = {
  title: "All Products",
  description: "Browse our collection of premium coffee beans.",
  alternates: { canonical: "/products" },
};

export default async function ProductsPage() {
  const products = await listProducts();

  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="font-heading text-5xl">All Products</h1>
      <p className="mt-3 text-muted">
        Browse our collection of premium coffee beans.
      </p>

      {products.length > 0 ? (
        <ProductBrowser products={products} />
      ) : (
        <p className="mt-10 text-muted">
          No products are available right now. Please check back soon.
        </p>
      )}
    </section>
  );
}
