import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Calendar, MapPin } from "lucide-react";

import { DepositEmbeddedCheckout } from "@/components/DepositEmbeddedCheckout";
import { canPayDeposit } from "@/lib/deposit-rules";
import { getPlanDetails } from "@/lib/plan-details.functions";
import { syncDepositCheckout } from "@/lib/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { formatPlanDate } from "@/lib/plan-format";

const planQuery = (planId: string) =>
  queryOptions({
    queryKey: ["plan", planId],
    queryFn: async () => {
      const sync = await syncDepositCheckout({ data: { planId, environment: getStripeEnvironment() } });
      if ("error" in sync) throw new Error(sync.error);
      return getPlanDetails({ data: { planId } });
    },
    refetchInterval: 2000,
  });

export const Route = createFileRoute("/_authenticated/pay-deposit/$planId")({
  head: () => ({
    meta: [
      { title: "Pay deposit — Tagalong" },
      { name: "description", content: "Confirm your accepted Tagalong seat with the $5 deposit and $1 service fee." },
      { property: "og:title", content: "Pay deposit — Tagalong" },
      { property: "og:description", content: "Confirm your accepted Tagalong seat with the $5 deposit and $1 service fee." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    const plan = await context.queryClient.ensureQueryData(planQuery(params.planId));
    if (!canPayDeposit(plan.isOrganizer, plan.myRequestStatus, plan.myDepositStatus, plan.status)) {
      throw redirect({ to: "/plans/$planId", params: { planId: params.planId } });
    }
  },
  component: PayDepositPage,
  errorComponent: () => <p role="alert" className="p-6 text-destructive">We couldn't open checkout. Please go back and try again.</p>,
});

function PayDepositPage() {
  const { planId } = Route.useParams();
  const { data: plan } = useSuspenseQuery(planQuery(planId));
  const returnUrl = `${window.location.origin}/payment-confirmation?session_id={CHECKOUT_SESSION_ID}`;

  return (
    <div className="min-h-screen bg-background pb-12">
      <header className="bg-primary px-4 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <Link
            to="/plans/$planId"
            params={{ planId }}
            search={{ payment: "cancelled" }}
            aria-label="Cancel payment and return to plan"
            className="grid size-11 place-items-center rounded-full"
          >
            <ArrowLeft className="size-7" aria-hidden="true" />
          </Link>
          <h1 className="text-2xl font-semibold">Pay deposit</h1>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 pt-5">
        <section className="rounded-3xl border border-border bg-card p-5" aria-label="Deposit summary">
          <h2 className="text-2xl font-bold text-primary">{plan.destination}</h2>
          <p className="mt-2 flex items-center gap-2 text-base text-muted-foreground">
            <Calendar className="size-5" aria-hidden="true" /> {formatPlanDate(plan.date)}
          </p>
          <p className="mt-2 flex items-center gap-2 text-base text-muted-foreground">
            <MapPin className="size-5" aria-hidden="true" /> {plan.meetingPoint}
          </p>
          <div className="mt-4 border-t border-border pt-4 text-lg">
            <p className="flex justify-between"><span>Seat deposit</span><span>$5.00</span></p>
            <p className="mt-2 flex justify-between"><span>Service fee</span><span>$1.00</span></p>
            <p className="mt-3 flex justify-between border-t border-border pt-3 text-xl font-bold"><span>Total</span><span>$6.00</span></p>
          </div>
          <p className="mt-3 text-base text-muted-foreground">The $5 counts toward your share of the trip.</p>
        </section>

        {plan.myDepositStatus === "failed" && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-2xl border border-destructive bg-card p-4 text-base text-destructive">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            Payment failed. No money was charged. Try another card.
          </p>
        )}

        <div className="mt-5">
          <DepositEmbeddedCheckout planId={planId} returnUrl={returnUrl} />
        </div>
        <Link
          to="/plans/$planId"
          params={{ planId }}
          search={{ payment: "cancelled" }}
          className="mt-5 flex min-h-12 items-center justify-center text-lg font-semibold text-primary"
        >
          Cancel payment
        </Link>
      </main>
    </div>
  );
}
