import Link from "next/link";
import AddToCartButton from "./AddToCartButton";
import ProductImage from "./ProductImage";
import { formatCents } from "@/lib/money";
import { tastingNotes } from "@/lib/tasting-notes";

export interface CardProduct {
  id: string;
  name: string;
  priceCents: number;
  category: string;
  description: string;
  image: string;
}

interface ProductCardProps {
  product: CardProduct;
  /** Set for images visible without scrolling, to improve LCP. */
  priority?: boolean;
  /** Keeps heading levels in order on pages with and without a section title. */
  heading?: "h2" | "h3";
}

export default function ProductCard({
  product,
  priority = false,
  heading: Heading = "h3",
}: ProductCardProps) {
  const { id, name, priceCents, category, image } = product;
  const notes = tastingNotes(product);

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-square w-full overflow-hidden rounded-card bg-surface">
        {/* The name follows as text, so the image itself is decorative. */}
        <ProductImage
          src={image}
          alt=""
          preload={priority}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
      </div>
      <p className="mt-5 text-sm text-muted">{category}</p>
      <div className="mt-1 flex items-baseline justify-between gap-4">
        <Heading className="font-heading text-2xl">
          {/* The link covers the whole card; the button sits above it. */}
          <Link
            href={`/products/${id}`}
            className="transition-colors after:absolute after:inset-0 group-hover:text-accent"
          >
            {name}
          </Link>
        </Heading>
        <p className="text-lg text-accent">{formatCents(priceCents)}</p>
      </div>
      {notes.length > 0 && (
        <p className="mt-2 text-sm text-muted">{notes.join(", ")}</p>
      )}
      <div className="relative z-10 mt-auto pt-5">
        <AddToCartButton
          variant="card"
          id={id}
          name={name}
          priceCents={priceCents}
          image={image}
        />
      </div>
    </article>
  );
}
