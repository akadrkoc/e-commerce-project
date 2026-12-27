"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  filterProducts,
  parseFilters,
  SORTS,
  toQuery,
  type Filters,
  type Sort,
} from "@/lib/product-filter";
import ProductCard, { type CardProduct } from "./ProductCard";

/** Filters the listing in the browser. The URL holds the state, so it can be shared. */
export default function ProductBrowser({ products }: { products: CardProduct[] }) {
  const filters = parseFilters(useSearchParams());
  const search = useRef<HTMLInputElement>(null);
  const categories = [...new Set(products.map((product) => product.category))].sort();
  const matches = filterProducts(products, filters);

  // The field is only applied on submit, so follow changes made elsewhere.
  useEffect(() => {
    if (search.current) search.current.value = filters.q;
  }, [filters.q]);

  function apply(change: Partial<Filters>) {
    // Not the rendered filters: those lag behind when changes follow quickly.
    const current = parseFilters(new URLSearchParams(window.location.search));
    const query = toQuery({ ...current, ...change });
    window.history.pushState(null, "", `/products${query}`);
  }

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    apply({ q: search.current?.value.trim() ?? "" });
  }

  return (
    <>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
        <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
          {["", ...categories].map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={filters.category === category}
              onClick={() => apply({ category })}
              className="btn-secondary aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:hover:text-background"
            >
              {category || "All"}
            </button>
          ))}
        </div>

        <div className="flex w-full flex-wrap items-end gap-4 lg:w-auto">
          <form role="search" onSubmit={handleSearch} className="flex flex-1 items-end gap-2">
            <div className="flex-1">
              <label htmlFor="product-search" className="block text-sm text-muted">
                Search coffee
              </label>
              <input
                ref={search}
                id="product-search"
                name="q"
                type="search"
                defaultValue={filters.q}
                maxLength={100}
                className="mt-1 min-h-11 w-full min-w-40 rounded-field border border-control bg-surface px-4 text-sm"
              />
            </div>
            <button type="submit" className="btn-secondary">
              Search
            </button>
          </form>
          <div>
            <label htmlFor="product-sort" className="block text-sm text-muted">
              Sort by
            </label>
            <select
              id="product-sort"
              value={filters.sort}
              onChange={(event) => apply({ sort: event.target.value as Sort })}
              className="mt-1 min-h-11 rounded-field border border-control bg-surface px-3 text-sm"
            >
              {Object.entries(SORTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <p role="status" className="mt-8 text-sm text-muted">
        {matches.length} {matches.length === 1 ? "coffee" : "coffees"}
      </p>

      {matches.length > 0 ? (
        <div className="mt-6 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              heading="h2"
              priority={index === 0}
            />
          ))}
        </div>
      ) : (
        <div className="mt-6 border-t border-line py-16 text-center">
          <p>No coffee matches your search.</p>
          <button
            type="button"
            onClick={() => apply({ q: "", category: "" })}
            className="btn-secondary mt-6"
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}
