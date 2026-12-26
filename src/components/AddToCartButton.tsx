"use client";

import { useEffect, useRef, useState } from "react";
import { useCart, type CartItem } from "@/context/CartContext";
import { MAX_QUANTITY } from "@/lib/cart-limits";

export default function AddToCartButton(product: Omit<CartItem, "quantity">) {
  const { addItem, items, ready } = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const inCart = items.find((item) => item.id === product.id)?.quantity ?? 0;
  const atLimit = inCart >= MAX_QUANTITY;

  function handleClick() {
    addItem(product);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1500);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={!ready || atLimit}
        className="mt-8 w-full rounded-full bg-black py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 md:w-auto md:px-12"
      >
        {atLimit ? "Maximum in cart" : added ? "Added!" : "Add to Cart"}
      </button>
      <span role="status" className="sr-only">
        {added && `${product.name} added. ${inCart} in cart.`}
      </span>
    </>
  );
}
