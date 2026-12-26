import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AddToCartButton from "@/components/AddToCartButton";
import ProductImage from "@/components/ProductImage";
import { getProduct } from "@/lib/catalog";
import { getAppUrl } from "@/lib/env";
import { CURRENCY, formatCents } from "@/lib/money";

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
      <div className="grid gap-12 md:grid-cols-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-zinc-100">
          <ProductImage
            src={product.image}
            alt={product.name}
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 50vw"
            preload
          />
        </div>

        <div className="flex flex-col justify-center">
          <p className="text-sm font-medium text-zinc-500">
            {product.category}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            {product.name}
          </h1>
          <p className="mt-4 text-lg text-zinc-500">{product.description}</p>
          <p className="mt-6 text-2xl font-semibold">
            {formatCents(product.priceCents)}
          </p>

          <div>
            <AddToCartButton
              id={product.id}
              name={product.name}
              priceCents={product.priceCents}
              image={product.image}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
