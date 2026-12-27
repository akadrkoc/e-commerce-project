"use client";

import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { MAX_QUANTITY } from "@/lib/cart-limits";
import { formatCents } from "@/lib/money";
import CartSkeleton from "./CartSkeleton";
import CartSync from "./CartSync";
import ProductImage from "./ProductImage";

/** Removing a line deletes the focused button, so move focus somewhere useful. */
function focusHeading() {
  requestAnimationFrame(() => document.getElementById("cart-heading")?.focus());
}

export default function CartView() {
  const { items, ready, removeItem, updateQuantity, totalCents, totalItems } =
    useCart();

  function remove(id: string) {
    removeItem(id);
    focusHeading();
  }

  if (!ready) return <CartSkeleton />;

  if (items.length === 0) {
    return (
      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 py-32 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface">
          <span aria-hidden="true" className="text-3xl">&#9749;</span>
        </div>
        <h1
          id="cart-heading"
          tabIndex={-1}
          className="mt-6 font-heading text-4xl outline-none"
        >
          Your cart is empty
        </h1>
        <p className="mt-3 text-muted">
          Looks like you haven&apos;t added anything yet.
        </p>
        <CartSync />
        <Link
          href="/products"
          className="btn-primary mt-8"
        >
          Browse Products
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl px-6 py-16">
      <h1
        id="cart-heading"
        tabIndex={-1}
        className="font-heading text-4xl outline-none"
      >
        Shopping Cart
      </h1>
      <p role="status" className="mt-1 text-sm text-muted">
        {totalItems} {totalItems === 1 ? "item" : "items"}
      </p>
      <CartSync />

      <ul className="mt-10 space-y-4">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-card border border-line p-5"
          >
            <div className="flex items-start gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-field bg-surface">
                <ProductImage
                  src={item.image}
                  alt=""
                  className="object-cover"
                  sizes="80px"
                />
              </div>

              {/* Info */}
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="font-medium">{item.name}</h2>
                  <p className="mt-0.5 text-sm text-muted">
                    {formatCents(item.priceCents)} each
                  </p>
                </div>

                <p className="text-lg font-semibold sm:text-right">
                  {formatCents(item.priceCents * item.quantity)}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    item.quantity === 1
                      ? remove(item.id)
                      : updateQuantity(item.id, item.quantity - 1)
                  }
                  aria-label={
                    item.quantity === 1
                      ? `Remove last ${item.name}`
                      : `Decrease quantity of ${item.name}`
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-button border border-control transition-colors hover:border-accent hover:text-accent"
                >
                  &minus;
                </button>
                <span className="w-6 text-center text-sm font-medium">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                  disabled={item.quantity >= MAX_QUANTITY}
                  aria-label={`Increase quantity of ${item.name}`}
                  className="flex h-11 w-11 items-center justify-center rounded-button border border-control transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={() => remove(item.id)}
                aria-label={`Remove ${item.name}`}
                className="min-h-11 px-2 text-sm text-muted transition-colors hover:text-danger"
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Summary */}
      <div className="mt-10 rounded-card bg-surface p-6">
        <div className="flex items-center justify-between">
          <p className="text-muted">Subtotal</p>
          <p className="font-medium">{formatCents(totalCents)}</p>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <p className="text-muted">Shipping</p>
          <p className="font-medium">Free</p>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <p className="text-lg font-semibold">Total</p>
          <p className="text-xl font-bold">{formatCents(totalCents)}</p>
        </div>

        <Link
          href="/checkout"
          className="btn-primary mt-6 w-full"
        >
          Proceed to Checkout
        </Link>
      </div>
    </section>
  );
}
