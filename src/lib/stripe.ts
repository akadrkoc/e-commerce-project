import Stripe from "stripe";
import { getStripeMockUrl, getStripeSecretKey } from "./env";

let client: Stripe | undefined;

/** Created on first use so that `next build` needs no Stripe key. */
export function getStripe() {
  if (!client) {
    const mock = getStripeMockUrl();
    client = new Stripe(getStripeSecretKey(), {
      timeout: 10_000,
      maxNetworkRetries: 2,
      ...(mock && { host: mock.hostname, port: mock.port, protocol: "http" }),
    });
  }
  return client;
}
