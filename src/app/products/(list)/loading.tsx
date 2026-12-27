export default function ProductsLoading() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-16">
      <div className="h-12 w-64 animate-pulse bg-surface" />
      <div className="mt-3 h-6 w-72 animate-pulse bg-surface" />
      <div className="mt-10 h-16 animate-pulse bg-surface" />

      <div className="mt-16 grid gap-x-7 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i}>
            <div className="aspect-square w-full animate-pulse bg-surface" />
            <div className="mt-5 h-5 w-24 animate-pulse bg-surface" />
            <div className="mt-2 h-7 w-48 animate-pulse bg-surface" />
          </div>
        ))}
      </div>
    </section>
  );
}
