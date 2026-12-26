"use client";

import { useEffect } from "react";
import { useCart } from "@/context/CartContext";

const STORAGE_KEY = "coffeein.last-order";

/** Empties the cart once per paid order, so reopening the page is harmless. */
export default function ClearCart({ orderId }: { orderId: string }) {
  const { clearCart } = useCart();

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === orderId) return;
      localStorage.setItem(STORAGE_KEY, orderId);
    } catch {
      // Without storage there is no persisted cart to protect either.
    }
    clearCart();
  }, [clearCart, orderId]);

  return null;
}
