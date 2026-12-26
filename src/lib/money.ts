export const CURRENCY = "usd";

const formatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: CURRENCY,
});

/** Formats integer cents for display. Never do arithmetic on the result. */
export function formatCents(cents: number) {
  return formatter.format(cents / 100);
}

export function sumCents(items: { priceCents: number; quantity: number }[]) {
  return items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
}
