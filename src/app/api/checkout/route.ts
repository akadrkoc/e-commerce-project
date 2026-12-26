import { checkoutSchema } from "@/lib/checkout-schema";
import { apiRoute, HttpError, readJson } from "@/lib/http";
import { startCheckout } from "@/lib/orders";
import { isRateLimited } from "@/lib/rate-limit";

export const POST = apiRoute("checkout", async (request) => {
  if (await isRateLimited(request, "checkout", 10)) {
    throw new HttpError(429, "rate_limited", "Too many attempts. Try again in a minute.");
  }
  const result = checkoutSchema.safeParse(await readJson(request));
  if (!result.success) {
    throw new HttpError(400, "invalid_request", "Please check your details.", {
      fields: [...new Set(result.error.issues.map((i) => i.path.join(".")))],
    });
  }
  return startCheckout(result.data);
});
