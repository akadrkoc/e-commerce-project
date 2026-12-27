"use client";

import { useEffect, useRef, useState } from "react";
import { useCart, type CartItem } from "@/context/CartContext";
import { MAX_QUANTITY } from "@/lib/cart-limits";

interface Props extends Omit<CartItem, "quantity"> {
  /** "card" is a compact button; "page" adds a quantity picker. */
  variant?: "card" | "page";
}

const stepButton =
  "flex h-12 w-12 items-center justify-center text-lg transition-colors hover:text-accent disabled:opacity-50";

export default function AddToCartButton({ variant = "page", ...product }: Props) {
  const { addItem, items, ready } = useCart();
  const [added, setAdded] = useState(false);
  const [chosen, setChosen] = useState(1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const inCart = items.find((item) => item.id === product.id)?.quantity ?? 0;
  const remaining = MAX_QUANTITY - inCart;
  const atLimit = remaining <= 0;
  const quantity = Math.max(1, Math.min(chosen, remaining));

  function handleClick() {
    addItem(product, quantity);
    setChosen(1);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1500);
  }

  const label = atLimit ? "Maximum in cart" : added ? "Added!" : "Add to Cart";
  const status = (
    <span role="status" className="sr-only">
      {added && `${product.name} added. ${inCart} in cart.`}
    </span>
  );

  if (variant === "card") {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          disabled={!ready || atLimit}
          className="btn-secondary w-full"
        >
          {label}
          <span className="sr-only">{product.name}</span>
        </button>
        {status}
      </>
    );
  }

  return (
    <div className="mt-8 flex flex-wrap gap-4">
      <div
        role="group"
        aria-label="Quantity"
        className="flex items-center rounded-button border border-control"
      >
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => setChosen(quantity - 1)}
          disabled={!ready || quantity <= 1}
          className={stepButton}
        >
          &minus;
        </button>
        <span aria-live="polite" className="w-8 text-center font-medium">
          {quantity}
        </span>
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={() => setChosen(quantity + 1)}
          disabled={!ready || quantity >= remaining}
          className={stepButton}
        >
          +
        </button>
      </div>
      <button
        type="button"
        onClick={handleClick}
        disabled={!ready || atLimit}
        className="btn-primary min-w-44 flex-1 sm:flex-none"
      >
        {label}
      </button>
      {status}
    </div>
  );
}
