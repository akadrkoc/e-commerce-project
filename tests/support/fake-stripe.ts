import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import Stripe from "stripe";

export const WEBHOOK_SECRET = "whsec_local_tests_only";

const signer = new Stripe("sk_test_fake");

export interface FakeSession {
  id: string;
  object: "checkout.session";
  status: "open" | "complete" | "expired";
  payment_status: "paid" | "unpaid";
  amount_total: number;
  currency: string;
  url: string;
  metadata: Record<string, string>;
  success_url: string;
  cancel_url: string;
  /** Decoded request, for assertions. */
  request: Record<string, string>;
}

/** Builds a signed webhook request body the way Stripe does. */
export function signEvent(type: string, session: object, id: string) {
  const body = JSON.stringify({
    id,
    object: "event",
    type,
    data: { object: session },
  });
  const signature = signer.webhooks.generateTestHeaderString({
    payload: body,
    secret: WEBHOOK_SECRET,
  });
  return { body, signature };
}

/**
 * Minimal stand-in for the parts of the Stripe API this shop uses, so tests
 * run the real SDK over HTTP without network access or an account.
 */
export class FakeStripe {
  sessions = new Map<string, FakeSession>();
  /** Number of upcoming API calls that fail. */
  failNext = 0;
  private byIdempotencyKey = new Map<string, string>();
  private counter = 0;
  private server: Server;
  url = "";

  constructor(private webhookUrl?: string) {
    this.server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const body = Buffer.concat(chunks).toString();
      const [, scope, ...path] = new URL(req.url!, this.url).pathname.split("/");

      const json = (status: number, value: object) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(value));
      };

      if (scope === "health") return json(200, {});

      if (scope === "v1") {
        if (this.failNext > 0) {
          this.failNext--;
          return json(400, {
            error: { type: "invalid_request_error", message: "simulated" },
          });
        }
        if (req.method === "POST") {
          const key = String(req.headers["idempotency-key"]);
          return json(200, this.create(new URLSearchParams(body), key));
        }
        const session = this.sessions.get(path[2]);
        return session
          ? json(200, session)
          : json(404, { error: { type: "invalid_request_error" } });
      }

      // The hosted payment page: /pay/:id[/:action]
      const session = this.sessions.get(path[0]);
      if (scope !== "pay" || !session) return json(404, {});
      if (path[1]) {
        this.complete(session.id);
        if (path[1] === "paid") await this.notify(session);
        res.writeHead(303, {
          location: session.success_url.replace(
            "{CHECKOUT_SESSION_ID}",
            session.id
          ),
        });
        return res.end();
      }
      res.writeHead(200, { "content-type": "text/html" });
      res.end(`<!doctype html><title>Fake Stripe</title>
        <p>Total ${session.amount_total}</p>
        <a href="/pay/${session.id}/paid">Pay</a>
        <a href="/pay/${session.id}/paid-without-webhook">Pay, webhook delayed</a>
        <a href="${session.cancel_url}">Cancel</a>`);
    });
  }

  private create(params: URLSearchParams, key: string) {
    const existing = this.byIdempotencyKey.get(key);
    if (existing) return this.sessions.get(existing)!;

    let total = 0;
    for (let i = 0; params.has(`line_items[${i}][quantity]`); i++) {
      total +=
        Number(params.get(`line_items[${i}][price_data][unit_amount]`)) *
        Number(params.get(`line_items[${i}][quantity]`));
    }
    const id = `cs_test_${process.pid}x${Date.now()}x${++this.counter}`;
    const session: FakeSession = {
      id,
      object: "checkout.session",
      status: "open",
      payment_status: "unpaid",
      amount_total: total,
      currency: params.get("line_items[0][price_data][currency]")!,
      url: `${this.url}/pay/${id}`,
      metadata: { orderId: params.get("metadata[orderId]")! },
      success_url: params.get("success_url")!,
      cancel_url: params.get("cancel_url")!,
      request: Object.fromEntries(params),
    };
    this.sessions.set(id, session);
    this.byIdempotencyKey.set(key, id);
    return session;
  }

  complete(id: string) {
    const session = this.sessions.get(id)!;
    session.status = "complete";
    session.payment_status = "paid";
    return session;
  }

  private async notify(session: FakeSession) {
    if (!this.webhookUrl) return;
    const { body, signature } = signEvent(
      "checkout.session.completed",
      session,
      `evt_${session.id}`
    );
    const res = await fetch(this.webhookUrl, {
      method: "POST",
      headers: { "stripe-signature": signature },
      body,
    });
    if (!res.ok) throw new Error(`Webhook failed: ${res.status}`);
  }

  async start(port = 0) {
    await new Promise<void>((done) =>
      this.server.listen(port, "127.0.0.1", done)
    );
    const address = this.server.address() as AddressInfo;
    this.url = `http://127.0.0.1:${address.port}`;
    return this.url;
  }

  stop() {
    this.server.closeAllConnections();
    this.server.close();
  }
}
