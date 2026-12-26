import type Stripe from "stripe";
import { getStripeWebhookSecret } from "@/lib/env";
import { apiRoute, HttpError, readBody } from "@/lib/http";
import { handleStripeEvent } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";

export const POST = apiRoute("webhooks.stripe", async (request) => {
  const secret = getStripeWebhookSecret();
  const signature = request.headers.get("stripe-signature");
  // The signature covers the exact bytes, so the body must not be re-encoded.
  const body = await readBody(request, 262_144);

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(body, signature ?? "", secret);
  } catch {
    throw new HttpError(400, "invalid_signature", "Invalid signature");
  }
  await handleStripeEvent(event);
  return { received: true };
});
