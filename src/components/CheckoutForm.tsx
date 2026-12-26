"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/context/CartContext";
import type { Quote } from "@/lib/catalog";
import { formatCents } from "@/lib/money";
import CartSkeleton from "./CartSkeleton";
import CartSync from "./CartSync";

const FIELDS = [
  { id: "email", label: "Email", type: "email", autoComplete: "email", placeholder: "you@example.com", max: 254 },
  { id: "name", label: "Full Name", type: "text", autoComplete: "name", placeholder: "John Doe", max: 100 },
  { id: "address", label: "Address", type: "text", autoComplete: "street-address", placeholder: "123 Main St", max: 300 },
  { id: "city", label: "City", type: "text", autoComplete: "address-level2", placeholder: "New York", max: 100, half: true },
  { id: "postalCode", label: "Postal Code", type: "text", autoComplete: "postal-code", placeholder: "10001", max: 20, half: true },
  { id: "country", label: "Country", type: "text", autoComplete: "country-name", placeholder: "United States", max: 100 },
] as const;

type FieldId = (typeof FIELDS)[number]["id"];

interface ErrorResponse {
  error?: string;
  code?: string;
  fields?: string[];
  quote?: Quote;
}

const GENERIC_ERROR =
  "Something went wrong and you have not been charged. Please try again.";

export default function CheckoutForm() {
  const { items, ready, totalCents, applyQuote } = useCart();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  /** Reused while the submission is unchanged, so a retry cannot order twice. */
  const attempt = useRef<{ key: string; payload: string } | null>(null);

  // The browser may restore this page, still disabled, after "Back" from Stripe.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    const shipping = Object.fromEntries(
      FIELDS.map(({ id }) => [id, String(form.get(id) ?? "")])
    ) as Record<FieldId, string>;
    const request = {
      items: items.map(({ id, quantity }) => ({ id, quantity })),
      shipping,
      expectedTotalCents: totalCents,
    };
    const payload = JSON.stringify(request);
    if (attempt.current?.payload !== payload) {
      attempt.current = { key: crypto.randomUUID(), payload };
    }

    setPending(true);
    setError("");
    setInvalidFields([]);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...request, idempotencyKey: attempt.current.key }),
        signal: AbortSignal.timeout(30_000),
      });
      const data: ErrorResponse & { url?: string } = await res.json();
      if (res.ok && data.url) {
        // Stay disabled while the browser navigates to Stripe.
        window.location.assign(data.url);
        return;
      }

      // The server answered, so this attempt is over; the next one is new.
      attempt.current = null;
      if (data.quote) applyQuote(data.quote);
      setInvalidFields(
        (data.fields ?? []).map((field) => field.replace("shipping.", ""))
      );
      setError(data.error ?? GENERIC_ERROR);
    } catch {
      // No answer: keep the key, because the order may exist already.
      setError(GENERIC_ERROR);
    }
    setPending(false);
  }

  if (!ready) return <CartSkeleton />;

  if (items.length === 0) {
    return (
      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 py-32 text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          Nothing to checkout
        </h1>
        <p className="mt-3 text-zinc-500">
          Add some items to your cart first.
        </p>
        <CartSync />
        <Link
          href="/products"
          className="mt-8 rounded-full bg-black px-8 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
        >
          Browse Products
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>
      <CartSync />

      <form
        onSubmit={handleSubmit}
        className="mt-10 grid gap-10 md:grid-cols-2"
      >
        {/* Shipping Info */}
        <div>
          <h2 className="text-lg font-semibold">Shipping Information</h2>
          <p className="mt-1 text-sm text-zinc-500">All fields are required.</p>

          <div className="mt-6 grid grid-cols-2 gap-4">
            {FIELDS.map((field) => {
              const invalid = invalidFields.includes(field.id);
              return (
                <div
                  key={field.id}
                  className={"half" in field ? "col-span-1" : "col-span-2"}
                >
                  <label
                    htmlFor={field.id}
                    className="block text-sm text-zinc-600"
                  >
                    {field.label}
                  </label>
                  <input
                    id={field.id}
                    name={field.id}
                    type={field.type}
                    autoComplete={field.autoComplete}
                    placeholder={field.placeholder}
                    maxLength={field.max}
                    required
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? `${field.id}-error` : undefined}
                    className="mt-1 w-full rounded-lg border border-zinc-500 px-4 py-2.5 text-sm transition-colors placeholder:text-zinc-500 focus:border-black aria-invalid:border-red-600"
                  />
                  {invalid && (
                    <p
                      id={`${field.id}-error`}
                      className="mt-1 text-sm text-red-700"
                    >
                      Enter a valid {field.label.toLowerCase()}.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Order Summary */}
        <div>
          <h2 className="text-lg font-semibold">Order Summary</h2>

          <div className="mt-6 rounded-2xl bg-zinc-50 p-6">
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 text-sm">
                  <span className="text-zinc-600">
                    {item.name} x {item.quantity}
                  </span>
                  <span className="font-medium">
                    {formatCents(item.priceCents * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex justify-between border-t border-zinc-200 pt-4">
              <span className="font-semibold">Total</span>
              <span className="text-lg font-bold">
                {formatCents(totalCents)}
              </span>
            </div>

            <div role="alert">
              {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={pending}
              className="mt-6 w-full rounded-full bg-black py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
            >
              {pending ? "Redirecting to Stripe..." : "Pay with Stripe"}
            </button>

            <p className="mt-4 text-center text-xs text-zinc-500">
              Test mode: no real charges will be made and nothing is shipped.
              Please do not enter a real address.
            </p>
          </div>
        </div>
      </form>
    </section>
  );
}
