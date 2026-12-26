import { quoteCart } from "@/lib/catalog";
import { quoteSchema } from "@/lib/checkout-schema";
import { apiRoute, HttpError, readJson } from "@/lib/http";
import { isRateLimited } from "@/lib/rate-limit";

/** Current prices and availability for a cart stored in the browser. */
export const POST = apiRoute("cart.quote", async (request) => {
  if (await isRateLimited(request, "quote", 60)) {
    throw new HttpError(429, "rate_limited", "Too many requests.");
  }
  const result = quoteSchema.safeParse(await readJson(request));
  if (!result.success) {
    throw new HttpError(400, "invalid_request", "Invalid cart.");
  }
  return quoteCart(result.data.items);
});
