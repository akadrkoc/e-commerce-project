import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AddToCartButton from "@/components/AddToCartButton";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import { getProduct, listProducts } from "@/lib/catalog";
import { getAppUrl } from "@/lib/env";
import { CURRENCY, formatCents } from "@/lib/money";
import { tastingNotes } from "@/lib/tasting-notes";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).id);
  if (!product) notFound();

  const url = `/products/${product.id}`;
  return {
    title: product.name,
    description: product.description,
    alternates: { canonical: url },
    openGraph: {
      title: product.name,
      description: product.description,
      url,
      images: [{ url: product.image, alt: product.name }],
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const product = await getProduct((await params).id);
  if (!product) notFound();

  const notes = tastingNotes(product);
  // Same category first; the sort is stable, so the rest stays newest first.
  const related = (await listProducts())
    .filter((item) => item.id !== product.id)
    .sort(
      (a, b) =>
        Number(b.category === product.category) -
        Number(a.category === product.category)
    )
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    category: product.category,
    image: product.image,
    offers: {
      "@type": "Offer",
      url: `${getAppUrl()}/products/${product.id}`,
      price: (product.priceCents / 100).toFixed(2),
      priceCurrency: CURRENCY.toUpperCase(),
    },
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <script
        type="application/ld+json"
        // Escaping "<" keeps product text from closing the script element.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="grid gap-12 md:grid-cols-2 lg:gap-16">
        <div className="relative aspect-square w-full overflow-hidden rounded-card bg-surface">
          <ProductImage
            src={product.image}
            alt={product.name}
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 50vw"
            preload
          />
        </div>

        <div className="flex flex-col justify-center">
          <p className="text-sm text-muted">{product.category}</p>
          <h1 className="mt-2 font-heading text-4xl lg:text-5xl">
            {product.name}
          </h1>
          <p className="mt-4 text-2xl text-accent">
            {formatCents(product.priceCents)}
          </p>
          <p className="mt-6 max-w-prose text-lg text-muted">
            {product.description}
          </p>

          {notes.length > 0 && (
            <>
              <h2 className="mt-8 text-sm font-semibold">Tasting notes</h2>
              <ul className="mt-3 border-b border-line">
                {notes.map((note) => (
                  <li key={note} className="border-t border-line py-3">
                    {note}
                  </li>
                ))}
              </ul>
            </>
          )}

          <AddToCartButton
            id={product.id}
            name={product.name}
            priceCents={product.priceCents}
            image={product.image}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-24">
          <h2 className="font-heading text-3xl">You may also like</h2>
          <div className="mt-8 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
