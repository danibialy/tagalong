import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { AlertTriangle, Calendar, Check, Clock, MapPin, X } from "lucide-react";

import { getDepositConfirmation, type DepositConfirmation } from "@/lib/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { formatPlanDate } from "@/lib/plan-format";

const confirmationQuery = (sessionId: string) => queryOptions({
  queryKey: ["deposit-confirmation", sessionId],
  queryFn: async (): Promise<Exclude<DepositConfirmation, { error: string }>> => {
    const result = await getDepositConfirmation({ data: { sessionId, environment: getStripeEnvironment() } });
    if ("error" in result) throw new Error(result.error);
    return result;
  },
  refetchInterval: 3000,
});

export const Route = createFileRoute("/_authenticated/payment-confirmation")({
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    ...(typeof search["session_id"] === "string" ? { session_id: search["session_id"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Payment confirmation — Tagalong" },
      { name: "description", content: "Your Tagalong seat deposit confirmation." },
      { property: "og:title", content: "Payment confirmation — Tagalong" },
      { property: "og:description", content: "Your Tagalong seat deposit confirmation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loaderDeps: ({ search }) => ({ sessionId: search.session_id }),
  loader: ({ context, deps }) => deps.sessionId
    ? context.queryClient.ensureQueryData(confirmationQuery(deps.sessionId))
    : Promise.resolve(),
  component: PaymentConfirmationPage,
  errorComponent: () => (
    <main className="mx-auto max-w-md p-6">
      <p role="alert" className="flex items-start gap-2 rounded-2xl border border-destructive bg-card p-5 text-lg text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />We couldn't verify this payment. Return to your plan and try again.</p>
      <Link to="/" className="mt-5 flex min-h-12 items-center justify-center rounded-2xl bg-cta font-semibold text-cta-foreground">Back to Home</Link>
    </main>
  ),
});

function PaymentConfirmationPage() {
  const { session_id: sessionId } = Route.useSearch();
  if (!sessionId) {
    return (
      <main className="mx-auto max-w-md p-6">
        <p role="alert" className="flex items-start gap-2 text-lg text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />No payment session was provided.</p>
        <Link to="/" className="mt-5 flex min-h-12 items-center justify-center rounded-2xl bg-cta font-semibold text-cta-foreground">Back to Home</Link>
      </main>
    );
  }
  return <ConfirmationResult sessionId={sessionId} />;
}

function ConfirmationResult({ sessionId }: { sessionId: string }) {
  const { data: confirmation } = useSuspenseQuery(confirmationQuery(sessionId));
  const succeeded = confirmation.status === "succeeded";
  const failed = confirmation.status === "failed";

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary px-6 pb-6 pt-10 text-primary-foreground">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <Link to="/" aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-full">
            <X className="size-7" aria-hidden="true" />
          </Link>
          <h1 className="text-3xl font-bold">{succeeded ? "Seat confirmed" : failed ? "Payment failed" : "Payment processing"}</h1>
        </div>
      </header>
      <main className="mx-auto max-w-md px-6 pt-6">
        <section className="rounded-3xl border border-border bg-card p-6 text-center">
          <span className={`mx-auto grid size-16 place-items-center rounded-full ${failed ? "bg-destructive text-destructive-foreground" : "bg-highlight text-highlight-foreground"}`}>
            {succeeded ? <Check className="size-9" aria-hidden="true" /> : failed ? <AlertTriangle className="size-9" aria-hidden="true" /> : <Clock className="size-9" aria-hidden="true" />}
          </span>
          <h2 className="mt-5 text-3xl font-bold text-primary">{confirmation.destination}</h2>
          <p className="mt-3 flex items-center justify-center gap-2 text-lg text-muted-foreground">
            <Calendar className="size-5" aria-hidden="true" /> {formatPlanDate(confirmation.date)}
          </p>
          {succeeded ? (
            <>
              <p className="mt-5 text-xl">Amount paid <strong>$6.00</strong></p>
              <p className="mt-5 flex items-start justify-center gap-2 text-left text-xl font-semibold text-primary">
                <MapPin className="mt-1 size-6 shrink-0" aria-hidden="true" />
                You're in! See you at {confirmation.meetingPoint}.
              </p>
            </>
          ) : failed ? (
            <p role="alert" className="flex items-start gap-2 mt-5 text-lg text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />Payment failed. No money was charged. Try another card.</p>
          ) : (
            <p className="mt-5 text-lg text-muted-foreground">We’re waiting for payment confirmation. This page updates automatically.</p>
          )}
        </section>
        <Link
          to={failed ? "/pay-deposit/$planId" : "/plans/$planId"}
          params={{ planId: confirmation.planId }}
          className="mt-6 flex min-h-14 items-center justify-center rounded-2xl bg-cta text-xl font-semibold text-cta-foreground"
        >
          {failed ? "Try another card" : "Back to plan"}
        </Link>
      </main>
    </div>
  );
}
