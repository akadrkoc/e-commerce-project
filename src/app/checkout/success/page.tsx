import type { Metadata } from "next";
import ClearCart from "@/components/ClearCart";
import Message from "@/components/Message";
import { formatCents } from "@/lib/money";
import { getOrderBySession } from "@/lib/orders";

export const metadata: Metadata = {
  title: "Order status",
  robots: { index: false },
};

interface Props {
  searchParams: Promise<{ session_id?: string | string[] }>;
}

export default async function SuccessPage({ searchParams }: Props) {
  const { session_id: sessionId } = await searchParams;
  const order =
    typeof sessionId === "string" && /^cs_test_\w{1,200}$/.test(sessionId)
      ? await getOrderBySession(sessionId)
      : null;

  if (!order) {
    return (
      <Message title="Order not found">
        We couldn&apos;t find an order for this link.
      </Message>
    );
  }

  if (order.status === "PENDING") {
    return (
      <Message
        title="Payment not confirmed yet"
        icon="…"
        link={{
          href: `/checkout/success?session_id=${sessionId}`,
          label: "Check again",
        }}
      >
        We are waiting for Stripe to confirm your payment. Your cart is kept
        until then.
      </Message>
    );
  }

  if (order.status !== "PAID") {
    return (
      <Message
        title="Payment not completed"
        link={{ href: "/cart", label: "Return to Cart" }}
      >
        This order was not paid and you have not been charged.
      </Message>
    );
  }

  return (
    <Message
      title="Order confirmed!"
      icon="✓"
      iconClassName="bg-surface text-accent"
      link={{ href: "/products", label: "Continue Shopping" }}
    >
      <ClearCart orderId={order.id} />
      <p>Thank you! Your test payment was received.</p>
      <p>This is a portfolio demo, so nothing will be shipped.</p>
      <ul className="mt-8 space-y-2 text-left text-sm text-muted">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-12">
            <span>
              {item.name} x {item.quantity}
            </span>
            <span>{formatCents(item.unitPriceCents * item.quantity)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-12 border-t border-line pt-2 font-semibold text-foreground">
          <span>Total</span>
          <span>{formatCents(order.totalCents)}</span>
        </li>
      </ul>
      <p className="mt-4 text-sm">Order reference: {order.id}</p>
    </Message>
  );
}
