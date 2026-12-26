import { MAX_CART_LINES, MAX_QUANTITY } from "./cart-limits";

const STORAGE_KEY = "coffeein.cart.v1";

/** Name, price and image are only a display snapshot; the server re-prices. */
export interface CartItem {
  id: string;
  name: string;
  priceCents: number;
  image: string;
  quantity: number;
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.image === "string" &&
    Number.isInteger(item.priceCents) &&
    (item.priceCents as number) > 0 &&
    Number.isInteger(item.quantity) &&
    (item.quantity as number) >= 1 &&
    (item.quantity as number) <= MAX_QUANTITY
  );
}

export const EMPTY_CART: CartItem[] = [];

const listeners = new Set<() => void>();
let lastRaw: string | null = null;
let lastItems = EMPTY_CART;
/** Used when storage is blocked, for example by browser privacy settings. */
let memory: string | null = null;

function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return memory;
  }
}

function parse(raw: string | null): CartItem[] {
  if (!raw) return EMPTY_CART;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter(isCartItem).slice(0, MAX_CART_LINES)
      : EMPTY_CART;
  } catch {
    return EMPTY_CART;
  }
}

/** Returns the same array until the stored cart changes, as React requires. */
export function getCart() {
  const raw = readRaw();
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastItems = parse(raw);
  }
  return lastItems;
}

/** Reads the latest cart first, so that open tabs do not overwrite each other. */
export function updateCart(change: (items: CartItem[]) => CartItem[]) {
  const raw = JSON.stringify(change(getCart()));
  memory = raw;
  try {
    localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // The in-memory copy still works for this visit.
  }
  listeners.forEach((notify) => notify());
}

export function subscribeToCart(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
