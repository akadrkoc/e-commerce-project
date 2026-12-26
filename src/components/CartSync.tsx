"use client";

import { useEffect } from "react";
import { useCart } from "@/context/CartContext";
import { getCart } from "@/lib/cart-store";

/** Refreshes a stored cart against current prices and announces any change. */
export default function CartSync() {
  const { applyQuote, notice } = useCart();

  useEffect(() => {
    const items = getCart().map(({ id, quantity }) => ({ id, quantity }));
    if (!items.length) return;

    const controller = new AbortController();
    fetch("/api/cart/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.ok) applyQuote(await res.json());
      })
      // Checkout validates again, so a failed refresh is safe to ignore.
      .catch(() => {});
    return () => controller.abort();
  }, [applyQuote]);

  return (
    <div role="status">
      {notice && (
        <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {notice}
        </p>
      )}
    </div>
  );
}
