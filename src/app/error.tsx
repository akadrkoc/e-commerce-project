"use client";

/** Shown when a page fails to render, for example if the database is down. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section
      role="alert"
      className="mx-auto flex max-w-6xl flex-col items-center px-6 py-32 text-center"
    >
      <h1 className="font-heading text-4xl">
        Something went wrong
      </h1>
      <p className="mt-3 text-muted">
        We couldn&apos;t load this page. Please try again in a moment.
      </p>
      <button
        type="button"
        onClick={reset}
        className="btn-primary mt-8"
      >
        Try again
      </button>
    </section>
  );
}
