import { describe, expect, it } from "vitest";
import { filterProducts, parseFilters, toQuery } from "@/lib/product-filter";
import { tastingNotes } from "@/lib/tasting-notes";

const products = [
  { name: "Kenya AA", category: "Single Origin", description: "Blackcurrant and grapefruit.", priceCents: 2199 },
  { name: "House Blend", category: "Blend", description: "Chocolate and toasted almond.", priceCents: 1499 },
  { name: "Decaf Swiss Water", category: "Decaf", description: "Chocolate and hazelnut.", priceCents: 1599 },
];
const names = (query: string) =>
  filterProducts(products, parseFilters(new URLSearchParams(query))).map((p) => p.name);

describe("product filters", () => {
  it("keeps the given order without filters", () => {
    expect(names("")).toEqual(["Kenya AA", "House Blend", "Decaf Swiss Water"]);
  });

  it("matches every word in name, category or description, ignoring case", () => {
    expect(names("q=CHOCOLATE")).toEqual(["House Blend", "Decaf Swiss Water"]);
    expect(names("q=blend+almond")).toEqual(["House Blend"]);
    expect(names("q=blend+hazelnut")).toEqual([]);
  });

  it("combines category and sorting without changing the input", () => {
    expect(names("category=Blend")).toEqual(["House Blend"]);
    expect(names("sort=price-asc")).toEqual(["House Blend", "Decaf Swiss Water", "Kenya AA"]);
    expect(names("sort=price-desc")[0]).toBe("Kenya AA");
    expect(names("sort=name")[0]).toBe("Decaf Swiss Water");
    expect(products[0].name).toBe("Kenya AA");
  });

  it("ignores unknown sort orders, including inherited property names", () => {
    expect(parseFilters(new URLSearchParams("sort=constructor")).sort).toBe("newest");
  });

  it("round-trips through the URL and leaves out defaults", () => {
    const filters = { q: "dark & bold", category: "Single Origin", sort: "name" } as const;
    expect(parseFilters(new URLSearchParams(toQuery(filters)))).toEqual(filters);
    expect(toQuery({ q: "", category: "", sort: "newest" })).toBe("");
  });
});

describe("tastingNotes", () => {
  it("shows only notes the description still mentions", () => {
    expect(tastingNotes(products[0])).toEqual(["Blackcurrant", "Grapefruit"]);
    expect(tastingNotes({ name: "Unknown", description: "Blueberry" })).toEqual([]);
  });
});
