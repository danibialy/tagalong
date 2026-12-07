import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canPayDeposit, DEPOSIT_TOTAL_CENTS, isVerifiedPaidSession, type DepositStatus } from "./deposit-rules";
import { storeFailedDeposit, storePendingDeposit, storeSucceededDeposit } from "./deposit-store";
import { createStripeClient, getStripeErrorMessage, type StripeEnv } from "./stripe.server";

const environmentSchema = z.enum(["sandbox", "live"]);

type CheckoutSessionResult = { clientSecret: string } | { error: string };

// Look up an existing Customer by userId metadata (then by email), or
// create one. Putting userId on the Customer object is what makes later
// reads (portal, dashboards, subscriptions.search) resolvable without
// depending on Session metadata, which is NOT searchable.
async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  options: { email?: string; userId?: string },
): Promise<string> {
  // userId is interpolated into a Stripe Search query string below;
  // reject anything that could break out of the quoted value.
  if (options.userId && !/^[a-zA-Z0-9_-]+$/.test(options.userId)) {
    throw new Error("Invalid userId");
  }
  if (options.userId) {
    const found = await stripe.customers.search({
      query: `metadata['userId']:'${options.userId}'`,
      limit: 1,
    });
    const customer = found.data[0];
    if (customer) return customer.id;
  }
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    const customer = existing.data[0];
    if (customer) {
      if (options.userId && customer.metadata?.["userId"] !== options.userId) {
        await stripe.customers.update(customer.id, {
          metadata: { ...customer.metadata, userId: options.userId },
        });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    ...(options.userId && { metadata: { userId: options.userId } }),
  });
  return created.id;
}

export const createDepositCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    planId: z.string().uuid(),
    returnUrl: z.string().max(2000),
    environment: environmentSchema,
  }).parse(input))
  .handler(async ({ data, context }): Promise<CheckoutSessionResult> => {
    let newSessionId: string | null = null;
    let stripe: ReturnType<typeof createStripeClient> | null = null;
    try {
      const returnUrl = new URL(data.returnUrl);
      if (returnUrl.origin !== new URL(getRequest().url).origin || !returnUrl.searchParams.get("session_id")) {
        return { error: "Invalid checkout return URL" };
      }

      const { data: request, error: requestError } = await context.supabase
        .from("seat_requests")
        .select("request_id,plan_id,status")
        .eq("plan_id", data.planId)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (requestError) throw requestError;
      if (!request || request.status !== "accepted") {
        return { error: "Only the student with an accepted request can pay this deposit" };
      }

      const { data: plan, error: planError } = await context.supabase
        .from("plans")
        .select("plan_id,user_id,destination,status")
        .eq("plan_id", request.plan_id)
        .maybeSingle();
      if (planError) throw planError;
      if (!plan || !canPayDeposit(plan.user_id === context.userId, request.status, null, plan.status)) {
        return { error: "This deposit is no longer available" };
      }

      const { data: existingDeposit, error: depositError } = await context.supabase
        .from("deposits")
        .select("status,stripe_payment_id")
        .eq("request_id", request.request_id)
        .maybeSingle();
      if (depositError) throw depositError;
      if (existingDeposit?.status === "succeeded" || existingDeposit?.status === "refunded") {
        return { error: "Your seat is already confirmed" };
      }

      stripe = createStripeClient(data.environment);
      if (existingDeposit?.status === "pending" && existingDeposit.stripe_payment_id?.startsWith("cs_")) {
        const previous = await stripe.checkout.sessions.retrieve(existingDeposit.stripe_payment_id);
        if (isVerifiedPaidSession(previous.payment_status, previous.amount_total, previous.currency)) {
          const paymentId = typeof previous.payment_intent === "string"
            ? previous.payment_intent
            : previous.payment_intent?.id ?? previous.id;
          await storeSucceededDeposit(request.request_id, paymentId);
          return { error: "Your seat is already confirmed" };
        }
        if (previous.status === "open") await stripe.checkout.sessions.expire(previous.id);
      }

      const { data: authData } = await context.supabase.auth.getUser();
      const customerId = await resolveOrCreateCustomer(stripe, {
        ...(authData.user?.email ? { email: authData.user.email } : {}),
        userId: context.userId,
      });
      const description = `Tagalong deposit — ${plan.destination}`;
      const session = await stripe.checkout.sessions.create({
        line_items: [{
          price_data: {
            currency: "usd",
            product_data: {
              name: "Tagalong seat deposit and service fee",
              tax_code: "txcd_20030000",
            },
            tax_behavior: "inclusive",
            unit_amount: DEPOSIT_TOTAL_CENTS,
          },
          quantity: 1,
        }],
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        client_reference_id: request.request_id,
        billing_address_collection: "required",
        // Unclaimed test accounts cannot configure a tax origin. Live checkout calculates tax;
        // test checkout stays at the exact requested $6 total.
        ...(data.environment === "live" ? { automatic_tax: { enabled: true } } : {}),
        payment_intent_data: {
          description,
          metadata: {
            request_id: request.request_id,
            plan_id: plan.plan_id,
            userId: context.userId,
          },
        },
        metadata: {
          request_id: request.request_id,
          plan_id: plan.plan_id,
          userId: context.userId,
          managed_payments: "false",
        },
      });
      newSessionId = session.id;

      const stored = await storePendingDeposit(request.request_id, session.id);
      if (!stored) {
        await stripe.checkout.sessions.expire(session.id);
        return { error: "Your seat is already confirmed" };
      }
      if (!session.client_secret) throw new Error("Stripe did not return a client secret");
      return { clientSecret: session.client_secret };
    } catch (error) {
      if (newSessionId && stripe) {
        try {
          await stripe.checkout.sessions.expire(newSessionId);
        } catch (expireError) {
          console.error("Could not expire incomplete checkout", expireError);
        }
      }
      return { error: getStripeErrorMessage(error) };
    }
  });

export const syncDepositCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ planId: z.string().uuid(), environment: environmentSchema }).parse(input))
  .handler(async ({ data, context }): Promise<{ status: DepositStatus | null } | { error: string }> => {
    try {
      const { data: request, error: requestError } = await context.supabase
        .from("seat_requests")
        .select("request_id")
        .eq("plan_id", data.planId)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (requestError) throw requestError;
      if (!request) return { error: "You cannot view this payment" };

      const { data: deposit, error: depositError } = await context.supabase
        .from("deposits")
        .select("status,stripe_payment_id")
        .eq("request_id", request.request_id)
        .maybeSingle();
      if (depositError) throw depositError;
      if (!deposit) return { status: null };
      if (deposit.status !== "pending" || !deposit.stripe_payment_id?.startsWith("cs_")) {
        return { status: deposit.status };
      }

      const stripe = createStripeClient(data.environment);
      const session = await stripe.checkout.sessions.retrieve(deposit.stripe_payment_id, { expand: ["payment_intent"] });
      if (isVerifiedPaidSession(session.payment_status, session.amount_total, session.currency)) {
        const paymentId = typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? session.id;
        await storeSucceededDeposit(request.request_id, paymentId);
        return { status: "succeeded" };
      }

      const paymentIntent = typeof session.payment_intent === "object" ? session.payment_intent : null;
      if (paymentIntent?.status === "requires_payment_method" && paymentIntent.last_payment_error) {
        await storeFailedDeposit(request.request_id, paymentIntent.id);
        return { status: "failed" };
      }
      return { status: "pending" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });

export type DepositConfirmation =
  | {
      status: "succeeded" | "pending" | "failed";
      planId: string;
      destination: string;
      date: string;
      meetingPoint: string;
      amountPaid: number | null;
    }
  | { error: string };

export const getDepositConfirmation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    sessionId: z.string().min(1).max(255),
    environment: environmentSchema,
  }).parse(input))
  .handler(async ({ data, context }): Promise<DepositConfirmation> => {
    try {
      if ((data.environment === "sandbox" && !data.sessionId.startsWith("cs_test_"))
        || (data.environment === "live" && !data.sessionId.startsWith("cs_live_"))) {
        return { error: "This checkout does not match the payment environment" };
      }
      const stripe = createStripeClient(data.environment);
      const session = await stripe.checkout.sessions.retrieve(data.sessionId);
      const requestId = session.metadata?.["request_id"];
      const planId = session.metadata?.["plan_id"];
      if (!requestId || !planId || session.client_reference_id !== requestId) {
        return { error: "This checkout is not linked to a seat request" };
      }

      const { data: request, error: requestError } = await context.supabase
        .from("seat_requests")
        .select("request_id,plan_id,status")
        .eq("request_id", requestId)
        .eq("plan_id", planId)
        .eq("user_id", context.userId)
        .maybeSingle();
      if (requestError) throw requestError;
      if (!request) return { error: "You cannot view this payment" };

      const { data: plan, error: planError } = await context.supabase
        .from("plans")
        .select("plan_id,destination,date,meeting_point")
        .eq("plan_id", planId)
        .maybeSingle();
      if (planError) throw planError;
      if (!plan) return { error: "This plan is no longer available" };

      const paid = isVerifiedPaidSession(session.payment_status, session.amount_total, session.currency);
      if (paid) {
        const paymentId = typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? session.id;
        await storeSucceededDeposit(request.request_id, paymentId);
      }

      const { data: deposit, error: depositError } = await context.supabase
        .from("deposits")
        .select("status")
        .eq("request_id", request.request_id)
        .maybeSingle();
      if (depositError) throw depositError;
      const depositStatus: DepositStatus | null = deposit?.status ?? null;

      return {
        status: paid ? "succeeded" : depositStatus === "failed" ? "failed" : "pending",
        planId: plan.plan_id,
        destination: plan.destination,
        date: plan.date,
        meetingPoint: plan.meeting_point,
        amountPaid: paid ? DEPOSIT_TOTAL_CENTS / 100 : null,
      };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
