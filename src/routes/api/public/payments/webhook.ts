import { createFileRoute } from "@tanstack/react-router";

import { DEPOSIT_TOTAL_CENTS, isVerifiedPaidSession } from "@/lib/deposit-rules";
import { storeFailedDeposit, storeSucceededDeposit } from "@/lib/deposit-store";
import { type StripeEnv, verifyWebhook } from "@/lib/stripe.server";

function requestId(metadata: Record<string, string> | null | undefined): string | null {
  const value = metadata?.["request_id"];
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

async function handleSucceededSession(session: {
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
  payment_intent: string | { id: string } | null;
  id: string;
  metadata?: Record<string, string>;
}) {
  if (!isVerifiedPaidSession(session.payment_status, session.amount_total, session.currency)) return;
  const id = requestId(session.metadata);
  if (!id) return;
  const paymentId = typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent?.id ?? session.id;
  await storeSucceededDeposit(id, paymentId);
}

async function handleWebhook(request: Request, env: StripeEnv) {
  const event = await verifyWebhook(request, env);
  const object = event.data.object;

  switch (event.type) {
    case "checkout.session.completed":
      if (object.payment_status !== "unpaid") await handleSucceededSession(object);
      break;
    case "checkout.session.async_payment_succeeded":
      await handleSucceededSession(object);
      break;
    case "checkout.session.async_payment_failed": {
      const id = requestId(object.metadata);
      if (id && object.amount_total === DEPOSIT_TOTAL_CENTS && object.currency?.toLowerCase() === "usd") {
        await storeFailedDeposit(id, typeof object.payment_intent === "string" ? object.payment_intent : object.id);
      }
      break;
    }
    case "payment_intent.payment_failed": {
      const id = requestId(object.metadata);
      if (id && object.amount === DEPOSIT_TOTAL_CENTS && object.currency?.toLowerCase() === "usd") {
        await storeFailedDeposit(id, object.id);
      }
      break;
    }
    default:
      console.log("Unhandled payment event:", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") {
          console.error("Payment webhook received with invalid or missing env query parameter:", rawEnv);
          return Response.json({ received: true, ignored: "invalid env" });
        }
        const env: StripeEnv = rawEnv;
        try {
          await handleWebhook(request, env);
          return Response.json({ received: true });
        } catch (error) {
          console.error("Payment webhook error:", error);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
