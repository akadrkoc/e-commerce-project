import type { Metadata } from "next";
import { listProducts } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";

export const metadata: Metadata = {
  title: "All Products",
  description: "Browse our collection of premium coffee beans.",
  alternates: { canonical: "/products" },
};

export default async function ProductsPage() {
  const products = await listProducts();

  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">All Products</h1>
      <p className="mt-2 text-zinc-500">
        Browse our collection of premium coffee beans.
      </p>

      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product, index) => (
          <ProductCard
            key={product.id}
            {...product}
            heading="h2"
            priority={index === 0}
          />
        ))}
      </div>
      {products.length === 0 && (
        <p className="text-zinc-500">
          No products are available right now. Please check back soon.
        </p>
      )}
    </section>
  );
}
