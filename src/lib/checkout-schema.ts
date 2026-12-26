import { z } from "zod";
import { MAX_CART_LINES, MAX_QUANTITY, PRODUCT_ID } from "./cart-limits";

export const cartLinesSchema = z
  .array(
    // Strict: a client that sends its own price or name is rejected.
    z.strictObject({
      id: z.string().regex(PRODUCT_ID),
      quantity: z.number().int().min(1).max(MAX_QUANTITY),
    })
  )
  .min(1)
  .max(MAX_CART_LINES)
  .refine((lines) => new Set(lines.map((l) => l.id)).size === lines.length, {
    message: "Duplicate product",
  });

// Rejects control characters, including the NUL byte Postgres cannot store.
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^\P{Cc}*$/u);

export const shippingSchema = z.strictObject({
  email: z.string().trim().max(254).pipe(z.email()),
  name: text(100),
  address: text(300),
  city: text(100),
  postalCode: text(20),
  country: text(100),
});

export const quoteSchema = z.strictObject({ items: cartLinesSchema });

export const checkoutSchema = z.strictObject({
  idempotencyKey: z.uuid(),
  items: cartLinesSchema,
  shipping: shippingSchema,
  /** What the customer saw. Only compared with the server total, never charged. */
  expectedTotalCents: z.number().int().positive(),
});

export type CartLine = z.infer<typeof cartLinesSchema>[number];
export type CheckoutRequest = z.infer<typeof checkoutSchema>;
