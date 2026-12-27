/** Shown while the cart is read from the browser, instead of flashing "empty". */
export default function CartSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading cart"
      className="mx-auto max-w-3xl px-6 py-16"
    >
      <div className="h-9 w-56 animate-pulse rounded bg-surface" />
      <div className="mt-10 h-40 animate-pulse rounded-card bg-surface" />
      <div className="mt-10 h-52 animate-pulse rounded-card bg-surface" />
    </section>
  );
}
