"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { Quote } from "@/lib/catalog";
import {
  EMPTY_CART,
  getCart,
  subscribeToCart,
  updateCart,
  type CartItem,
} from "@/lib/cart-store";
import { MAX_CART_LINES, MAX_QUANTITY } from "@/lib/cart-limits";
import { sumCents } from "@/lib/money";

export type { CartItem };

interface CartContextType {
  items: CartItem[];
  /** False until the cart stored in the browser has been read. */
  ready: boolean;
  /** Explains changes the server made to the cart. */
  notice: string;
  addItem: (product: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  /** Replaces outdated prices and drops products that are no longer sold. */
  applyQuote: (quote: Quote) => void;
  totalCents: number;
  totalItems: number;
}

const CartContext = createContext<CartContextType | null>(null);

const noSubscription = () => () => {};

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(subscribeToCart, getCart, () => EMPTY_CART);
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);
  const [notice, setNotice] = useState("");

  const addItem = useCallback((product: Omit<CartItem, "quantity">, added = 1) => {
    updateCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (!existing) {
        if (prev.length >= MAX_CART_LINES) return prev;
        return [...prev, { ...product, quantity: Math.min(added, MAX_QUANTITY) }];
      }
      const quantity = Math.min(existing.quantity + added, MAX_QUANTITY);
      return prev.map((item) =>
        item.id === product.id ? { ...item, ...product, quantity } : item
      );
    });
  }, []);

  const removeItem = useCallback((id: string) => {
    updateCart((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateQuantity = useCallback(
    (id: string, quantity: number) => {
      if (quantity <= 0) return removeItem(id);
      const bounded = Math.min(Math.trunc(quantity), MAX_QUANTITY);
      updateCart((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, quantity: bounded } : item
        )
      );
    },
    [removeItem]
  );

  const clearCart = useCallback(() => updateCart(() => []), []);

  const applyQuote = useCallback((quote: Quote) => {
    const current = getCart();
    const quoted = new Map(quote.items.map((item) => [item.id, item]));
    const gone = new Set(quote.unavailable);

    const removed = current.filter((item) => gone.has(item.id));
    const repriced = current.filter((item) => {
      const next = quoted.get(item.id);
      return next && next.priceCents !== item.priceCents;
    });
    if (!removed.length && !repriced.length) return;

    updateCart((prev) =>
      prev
        .filter((item) => !gone.has(item.id))
        .map((item) => {
          const next = quoted.get(item.id);
          return next
            ? { ...item, name: next.name, image: next.image, priceCents: next.priceCents }
            : item;
        })
    );
    const names = (list: CartItem[]) => list.map((item) => item.name).join(", ");
    setNotice(
      [
        removed.length && `No longer available and removed: ${names(removed)}.`,
        repriced.length && `Price updated: ${names(repriced)}.`,
      ]
        .filter(Boolean)
        .join(" ")
    );
  }, []);

  const value = useMemo(
    () => ({
      items,
      ready,
      notice,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      applyQuote,
      totalCents: sumCents(items),
      totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    }),
    [items, ready, notice, addItem, removeItem, updateQuantity, clearCart, applyQuote]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
