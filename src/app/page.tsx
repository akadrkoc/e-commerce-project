import { cookies } from "next/headers";
import Link from "next/link";
import { listProducts } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import ProductImage from "@/components/ProductImage";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

const DARK_HERO =
  "https://images.unsplash.com/photo-1510707577719-ae7c14805e3a?w=1920&q=80";
const LIGHT_HERO =
  "https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=1600&q=80";

export default async function Home() {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const featuredProducts = (await listProducts()).slice(0, 3);

  return (
    <>
      {/* Hero */}
      <section className="relative flex min-h-[38rem] items-end overflow-hidden bg-background sm:items-center">
        {/* Both are present for the theme switch; browsers skip the hidden one. */}
        <div className="absolute inset-x-0 top-0 h-3/5 light:hidden sm:inset-y-0 sm:left-auto sm:h-full sm:w-2/3">
          <ProductImage
            src={DARK_HERO}
            alt=""
            preload={theme === "dark"}
            sizes="(max-width: 640px) 100vw, 67vw"
            className="object-cover object-[30%_60%]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-background to-transparent to-60% sm:bg-linear-to-r sm:via-background/70 sm:via-30% sm:to-75%" />
        </div>
        <div className="absolute inset-0 mx-auto hidden max-w-6xl light:block">
          <div className="absolute inset-x-6 top-6 h-72 overflow-hidden rounded-card sm:inset-y-12 sm:left-auto sm:h-auto sm:w-[46%]">
            <ProductImage
              src={LIGHT_HERO}
              alt=""
              preload={theme === "light"}
              sizes="(max-width: 640px) 100vw, 46vw"
              className="object-cover object-[72%_50%]"
            />
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-80 light:max-sm:pt-88 sm:py-24">
          <h1 className="max-w-xl font-heading text-[2.625rem] leading-[1.08] sm:text-6xl lg:text-7xl light:sm:max-w-[48%] light:sm:text-5xl light:lg:text-6xl">
            Good coffee,
            <br />
            no compromise.
          </h1>
          <p className="mt-6 max-w-md light:sm:max-w-[40%] text-lg text-foreground/85">
            We source small-batch beans from farms we trust and roast them
            fresh every week. Simple as that.
          </p>
          <Link href="/products" className="btn-primary mt-10">
            Shop Now
          </Link>
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="font-heading text-4xl">Featured Products</h2>
          <Link
            href="/products"
            className="py-2 text-sm font-medium text-muted transition-colors hover:text-accent"
          >
            View All &rarr;
          </Link>
        </div>

        <div className="mt-10 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
    </>
  );
}
