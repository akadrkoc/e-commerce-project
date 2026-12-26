"use client";

/** Shown when a page fails to render, for example if the database is down. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section
      role="alert"
      className="mx-auto flex max-w-6xl flex-col items-center px-6 py-32 text-center"
    >
      <h1 className="text-3xl font-bold tracking-tight">
        Something went wrong
      </h1>
      <p className="mt-3 text-zinc-500">
        We couldn&apos;t load this page. Please try again in a moment.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-8 rounded-full bg-black px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
      >
        Try again
      </button>
    </section>
  );
}
