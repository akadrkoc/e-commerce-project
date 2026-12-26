import { createHash } from "node:crypto";
import type Stripe from "stripe";
import type { Order, OrderItem } from "../generated/prisma/client";
import { Prisma } from "../generated/prisma/client";
import { quoteCart } from "./catalog";
import type { CheckoutRequest } from "./checkout-schema";
import { getAppUrl } from "./env";
import { HttpError } from "./http";
import { errorFields, log } from "./logger";
import { CURRENCY } from "./money";
import { getPrisma } from "./prisma";
import { getStripe } from "./stripe";

type OrderWithItems = Order & { items: OrderItem[] };

const SESSION_LIFETIME_SECONDS = 60 * 60;

function hashRequest({ items, shipping }: CheckoutRequest) {
  const lines = items.map(({ id, quantity }) => `${id}:${quantity}`).sort();
  const address = [
    shipping.email,
    shipping.name,
    shipping.address,
    shipping.city,
    shipping.postalCode,
    shipping.country,
  ];
  return createHash("sha256")
    .update(JSON.stringify([lines, address]))
    .digest("hex");
}

function findByKey(idempotencyKey: string) {
  return getPrisma().order.findUnique({
    where: { idempotencyKey },
    include: { items: true },
  });
}

/** Creates the order, or returns the one an earlier identical request made. */
async function findOrCreateOrder(
  request: CheckoutRequest
): Promise<OrderWithItems> {
  const { idempotencyKey, items: lines, shipping, expectedTotalCents } = request;
  const requestHash = hashRequest(request);

  let order = await findByKey(idempotencyKey);
  if (!order) {
    const quote = await quoteCart(lines);
    if (quote.unavailable.length || quote.totalCents !== expectedTotalCents) {
      throw new HttpError(
        409,
        "cart_changed",
        "Prices or availability changed. Please review your cart.",
        { quote }
      );
    }
    try {
      // The nested write is one transaction: order and items, or neither.
      order = await getPrisma().order.create({
        data: {
          idempotencyKey,
          requestHash,
          currency: CURRENCY,
          totalCents: quote.totalCents,
          ...shipping,
          items: {
            create: quote.items.map((item) => ({
              productId: item.id,
              name: item.name,
              unitPriceCents: item.priceCents,
              quantity: item.quantity,
            })),
          },
        },
        include: { items: true },
      });
      log("info", "order.created", {
        orderId: order.id,
        totalCents: order.totalCents,
      });
      return order;
    } catch (error) {
      const lostRace =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002";
      if (!lostRace) throw error;
      order = await findByKey(idempotencyKey);
      if (!order) throw error;
    }
  }

  if (order.requestHash !== requestHash) {
    throw new HttpError(
      409,
      "idempotency_conflict",
      "This checkout was already submitted with different details."
    );
  }
  return order;
}

const closedError = () =>
  new HttpError(
    409,
    "order_closed",
    "This checkout is no longer open. Please try again."
  );

/** Returns the Stripe payment page for a validated checkout request. */
export async function startCheckout(request: CheckoutRequest) {
  const order = await findOrCreateOrder(request);
  if (order.status !== "PENDING") throw closedError();

  const appUrl = getAppUrl();
  let session: Stripe.Checkout.Session;
  try {
    session = order.stripeSessionId
      ? await getStripe().checkout.sessions.retrieve(order.stripeSessionId)
      : await getStripe().checkout.sessions.create(
          {
            mode: "payment",
            customer_email: order.email,
            client_reference_id: order.id,
            metadata: { orderId: order.id },
            line_items: order.items.map((item) => ({
              price_data: {
                currency: order.currency,
                product_data: { name: item.name },
                unit_amount: item.unitPriceCents,
              },
              quantity: item.quantity,
            })),
            // Derived from the order so that a retry sends identical params.
            expires_at:
              Math.floor(order.createdAt.getTime() / 1000) +
              SESSION_LIFETIME_SECONDS,
            success_url: `${appUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${appUrl}/cart`,
          },
          { idempotencyKey: `order_${order.id}` }
        );
  } catch (error) {
    log("error", "checkout.stripe_failed", {
      orderId: order.id,
      ...errorFields(error),
    });
    throw new HttpError(
      502,
      "payment_unavailable",
      "The payment page could not be opened. You have not been charged."
    );
  }

  if (session.status !== "open" || !session.url) throw closedError();

  if (!order.stripeSessionId) {
    await getPrisma().order.update({
      where: { id: order.id },
      data: { stripeSessionId: session.id },
    });
  }
  return { url: session.url };
}

/**
 * Applies Stripe's view of a session to our order. Only PENDING orders ever
 * change, so repeated or late notifications are harmless.
 *
 * The session must come from Stripe: a signature-verified webhook or an API
 * response, never from the browser.
 */
async function applySession(
  tx: Prisma.TransactionClient,
  session: Stripe.Checkout.Session,
  outcome: "PAID" | "FAILED" | "EXPIRED"
) {
  const orderId = session.metadata?.orderId;
  const order = orderId
    ? await tx.order.findUnique({ where: { id: orderId } })
    : null;
  if (!order) {
    log("warn", "payment.unknown_order", { sessionId: session.id });
    return;
  }

  const matches =
    (order.stripeSessionId === null || order.stripeSessionId === session.id) &&
    session.amount_total === order.totalCents &&
    session.currency === order.currency;
  if (!matches) {
    log("error", "payment.mismatch", {
      orderId: order.id,
      sessionId: session.id,
      expectedCents: order.totalCents,
      receivedCents: session.amount_total,
    });
    return;
  }

  const { count } = await tx.order.updateMany({
    where: { id: order.id, status: "PENDING" },
    data: {
      status: outcome,
      stripeSessionId: session.id,
      paidAt: outcome === "PAID" ? new Date() : null,
    },
  });
  if (count) {
    log("info", `order.${outcome.toLowerCase()}`, { orderId: order.id });
  } else if (order.status !== outcome) {
    log("warn", "order.transition_rejected", {
      orderId: order.id,
      from: order.status,
      to: outcome,
    });
  }
}

/** Processes a signature-verified Stripe event exactly once. */
export async function handleStripeEvent(event: Stripe.Event) {
  await getPrisma().$transaction(async (tx) => {
    // Recording the event and updating the order commit together, so a crash
    // lets Stripe's retry run again. A concurrent duplicate waits, then skips.
    const { count } = await tx.webhookEvent.createMany({
      data: { id: event.id, type: event.type },
      skipDuplicates: true,
    });
    if (count === 0) {
      log("info", "webhook.duplicate", { eventId: event.id });
      return;
    }

    switch (event.type) {
      case "checkout.session.completed":
        // Delayed payment methods complete first and are paid later.
        if (event.data.object.payment_status === "paid") {
          await applySession(tx, event.data.object, "PAID");
        }
        break;
      case "checkout.session.async_payment_succeeded":
        await applySession(tx, event.data.object, "PAID");
        break;
      case "checkout.session.async_payment_failed":
        await applySession(tx, event.data.object, "FAILED");
        break;
      case "checkout.session.expired":
        await applySession(tx, event.data.object, "EXPIRED");
        break;
    }
  });
}

/**
 * Order for the confirmation page. When the webhook has not arrived yet, asks
 * Stripe directly instead of trusting that the customer was redirected.
 */
export async function getOrderBySession(sessionId: string) {
  const find = () =>
    getPrisma().order.findUnique({
      where: { stripeSessionId: sessionId },
      // Deliberately no address or email: the link may be shared.
      select: {
        id: true,
        status: true,
        totalCents: true,
        items: {
          select: { id: true, name: true, quantity: true, unitPriceCents: true },
          orderBy: { name: "asc" },
        },
      },
    });

  const order = await find();
  if (order?.status !== "PENDING") return order;

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") return order;
    await applySession(getPrisma(), session, "PAID");
    return await find();
  } catch (error) {
    log("error", "payment.lookup_failed", {
      orderId: order.id,
      ...errorFields(error),
    });
    return order;
  }
}
