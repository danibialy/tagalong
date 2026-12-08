import { useState, type ReactNode } from "react";
import { RouteErrorState } from "@/components/RouteErrorState";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CarFront,
  CircleCheck,
  Clock,
  ExternalLink,
  FileText,
  Languages,
  MapPin,
  MessageSquare,
  Pencil,
  Trash2,
  UserRound,
} from "lucide-react";

import { BottomNav } from "@/components/BottomNav";
import { ExpensesSection } from "@/components/ExpensesSection";
import { SaveHeart } from "@/components/SaveHeart";
import { Button } from "@/components/ui/button";
import { manageSeatRequest } from "@/lib/seat-requests.functions";
import { canAccessChat } from "@/lib/chat-rules";
import { canPayDeposit } from "@/lib/deposit-rules";
import { canJoinWaitlist, canLeaveRequest, canLeaveWaitlist, canRequestSeat } from "@/lib/seat-request-rules";
import { cancelPlan, getPlanDetails } from "@/lib/plan-details.functions";
import { PLAN_TYPE_LABEL, formatCost, formatPlanDate, formatReturnDateTime, formatTime, seatsLeft } from "@/lib/plan-format";

const planQuery = (planId: string) =>
  queryOptions({ queryKey: ["plan", planId], queryFn: () => getPlanDetails({ data: { planId } }), refetchInterval: 2000 });

export const Route = createFileRoute("/_authenticated/plans/$planId")({
  validateSearch: (search: Record<string, unknown>): { payment?: "cancelled" | "failed" } => ({
    ...(search["payment"] === "cancelled" || search["payment"] === "failed" ? { payment: search["payment"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Plan details — Tagalong" },
      { name: "description", content: "See the plan, seats, shared cost and organizer." },
      { property: "og:title", content: "Plan details — Tagalong" },
      { property: "og:description", content: "See the plan, seats, shared cost and organizer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(planQuery(params.planId)),
  component: PlanPage,
  errorComponent: RouteErrorState,
  notFoundComponent: () => (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-primary">Plan not found</h1>
      <Link to="/" className="mt-5 flex min-h-12 items-center justify-center rounded-2xl bg-cta font-semibold text-cta-foreground">Back to Home</Link>
    </main>
  ),
});

function DetailRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-lg">
      <span className="mt-0.5 shrink-0 text-muted-foreground">{icon}</span>
      <div className="min-w-0">{children}</div>
    </li>
  );
}

function PlanPage() {
  const { planId } = Route.useParams();
  const { payment } = Route.useSearch();
  const { data: plan } = useSuspenseQuery(planQuery(planId));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cancel = useServerFn(cancelPlan);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const manageRequest = useServerFn(manageSeatRequest);
  const seatMutation = useMutation({
    mutationFn: manageRequest,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["plan", planId] }),
        queryClient.invalidateQueries({ queryKey: ["home-plans"] }),
      ]);
    },
  });
  const canRequest = canRequestSeat(plan.isOrganizer, plan.status, plan.date, plan.departureTime, plan.myRequestStatus);
  const canLeave = canLeaveRequest(plan.myRequestStatus);
  const canWaitlist = canJoinWaitlist(plan.isOrganizer, plan.status, plan.date, plan.departureTime, plan.myRequestStatus);
  const onWaitlist = canLeaveWaitlist(plan.myRequestStatus);
  const seatRequests = plan.requests.filter((r) => r.status !== "waitlisted").sort((a, b) => Number(b.status === "pending" && b.promotedFromWaitlist) - Number(a.status === "pending" && a.promotedFromWaitlist));
  const waitlist = plan.requests.filter((r) => r.status === "waitlisted").sort((a, b) => (a.waitlistPosition ?? 0) - (b.waitlistPosition ?? 0));
  const canChat = canAccessChat(plan.isOrganizer, plan.myRequestStatus);
  const canPay = canPayDeposit(plan.isOrganizer, plan.myRequestStatus, plan.myDepositStatus, plan.status);
  const confirmed = plan.myDepositStatus === "succeeded";
  const left = seatsLeft(plan.capacity, plan.seatsTaken);

  const cancelMutation = useMutation({
    mutationFn: cancel,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["home-plans"] }),
        queryClient.invalidateQueries({ queryKey: ["plan", plan.planId] }),
      ]);
      navigate({ to: "/" });
    },
  });

  return (
    <div className={`min-h-screen bg-background ${plan.isOrganizer ? "pb-28" : "pb-56"}`}>
      <header className="bg-primary px-4 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <Link to="/" aria-label="Back to Home" className="grid size-11 place-items-center rounded-full">
            <ArrowLeft className="size-7" aria-hidden="true" />
          </Link>
          <h1 className="text-2xl font-semibold">{plan.isOrganizer ? "Your plan" : "Plan details"}</h1>
          {(plan.status === "open" || plan.status === "full" || plan.status === "cancelled") && (
            <span className={`ml-auto rounded-full px-3 py-1 text-base font-semibold ${plan.status === "cancelled" ? "bg-primary-foreground text-primary" : "bg-highlight text-highlight-foreground"}`}>
              {plan.status === "open" ? "Open" : plan.status === "full" ? "Full" : "Cancelled"}
            </span>
          )}
          {!plan.isOrganizer && (
            <div className={plan.status === "open" || plan.status === "full" || plan.status === "cancelled" ? "" : "ml-auto"}>
              <SaveHeart planId={plan.planId} destination={plan.destination} outlineClass="text-primary-foreground" />
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 pt-6">
        {!plan.isOrganizer && plan.myRequestStatus && (
          <div aria-live="polite" className="mb-5 rounded-2xl bg-highlight p-5 text-highlight-foreground">
            <p className="flex items-center gap-2 text-xl font-bold">{confirmed ? <CircleCheck className="size-6 shrink-0" aria-hidden="true" /> : <Clock className="size-6 shrink-0" aria-hidden="true" />}
              {confirmed ? "Seat confirmed" : plan.myRequestStatus === "pending" ? "Request sent" : onWaitlist ? `You're #${plan.myWaitlistPosition ?? ""} on the waitlist` : `Request ${plan.myRequestStatus}`}
            </p>
            <p className="mt-2 text-base">{plan.myRequestStatus === "pending" && plan.myPromotedFromWaitlist ? "A seat opened up! The organizer will review your request." : plan.myRequestStatus === "pending" ? "Pending – the organizer will review your request" : onWaitlist ? "We'll give you a seat automatically if one opens up" : plan.myRequestStatus === "accepted" && plan.myPromotedFromWaitlist && !confirmed ? "A seat opened up! Pay the deposit to confirm it." : plan.myRequestStatus === "accepted" ? "Accepted – you're on the plan" : plan.myRequestStatus === "declined" ? "Declined – the organizer declined your request" : "Cancelled – you left this plan"}</p>
          </div>
        )}
        {plan.status === "cancelled" && (
          <p className="mb-4 rounded-2xl border border-border bg-card p-4 text-base font-semibold text-primary">This plan is cancelled.</p>
        )}
        {(payment === "failed" || plan.myDepositStatus === "failed") && (
          <p role="alert" className="mb-4 flex items-start gap-2 rounded-2xl border border-destructive bg-card p-4 text-base text-destructive">
            <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            Payment failed. No money was charged. Try another card.
          </p>
        )}
        {payment === "cancelled" && plan.myDepositStatus !== "failed" && !confirmed && (
          <p role="status" className="mb-4 rounded-2xl border border-border bg-card p-4 text-base font-semibold text-primary">
            Payment cancelled. Your seat is not confirmed yet.
          </p>
        )}

        <section className="rounded-3xl border border-border bg-card p-5" aria-labelledby="plan-destination">
          <span className="inline-block rounded-full bg-secondary px-3 py-1 text-base font-semibold text-primary">
            {PLAN_TYPE_LABEL[plan.planType]}
          </span>
          <h2 id="plan-destination" className="mt-3 text-3xl font-bold text-foreground">{plan.destination}</h2>
          <p className="mt-2 flex items-center gap-3 text-xl text-muted-foreground">
            <Calendar className="size-5 shrink-0" aria-hidden="true" />
            {formatPlanDate(plan.date)}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <span className="rounded-full bg-highlight px-3 py-2 text-base font-semibold text-highlight-foreground">
              {left === 0 ? "No seats left" : `${left} of ${plan.capacity} seats left`}
            </span>
            <p className="text-right">
              <span className="block text-3xl font-bold text-highlight-foreground">~{formatCost(plan.costPerPerson)}</span>
              <span className="block text-base text-muted-foreground">/ person (est.)</span>
            </p>
          </div>
          <p className="mt-3 text-base text-muted-foreground">Estimated by the organizer. The real cost is split after the trip.</p>
        </section>

        <section className="mt-5 rounded-3xl border border-border bg-card p-5" aria-label="Trip details">
          <ul className="space-y-4">
            <DetailRow icon={<Clock className="size-6" aria-hidden="true" />}>
              <span className="font-semibold">Departure</span><br />{formatTime(plan.departureTime)}
            </DetailRow>
            {plan.estimatedReturn && (
              <DetailRow icon={<Clock className="size-6" aria-hidden="true" />}>
                <span className="font-semibold">Estimated return</span><br />
                {formatReturnDateTime(plan.estimatedReturn, plan.date)}
              </DetailRow>
            )}
            <DetailRow icon={<MapPin className="size-6" aria-hidden="true" />}>
              <span className="font-semibold">Meeting point</span><br />{plan.meetingPoint}
            </DetailRow>
            <DetailRow icon={<CarFront className="size-6" aria-hidden="true" />}>
              <span className="font-semibold">Car</span><br />{plan.carType === "own_car" ? "Own car" : "Rental car"}
            </DetailRow>
            {plan.languageExchange && (
              <DetailRow icon={<Languages className="size-6" aria-hidden="true" />}>
                <span className="font-semibold">Language exchange</span><br />{plan.languageExchange}
              </DetailRow>
            )}
            <DetailRow icon={<FileText className="size-6" aria-hidden="true" />}>
              <span className="font-semibold">Description</span><br />
              <span className="whitespace-pre-wrap break-words">{plan.description || "No description added."}</span>
            </DetailRow>
            <DetailRow icon={<ExternalLink className="size-6" aria-hidden="true" />}>
              <span className="font-semibold">Link</span><br />
              {plan.link ? (
                <a href={plan.link} target="_blank" rel="noreferrer" className="break-all font-semibold text-highlight-foreground underline underline-offset-4">
                  Open rental or booking link
                </a>
              ) : "No link added."}
            </DetailRow>
          </ul>
        </section>

        <section className="mt-5 rounded-3xl border border-border bg-card p-5" aria-label="Organizer and driver">
          <div className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">
              {plan.organizer.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xl font-bold">{plan.organizer.name}</p>
              <p className="text-base font-semibold text-primary">Organizer and driver</p>
              {plan.organizer.studentType && <p className="text-base capitalize text-muted-foreground">{plan.organizer.studentType} student</p>}
            </div>
            <UserRound className="ml-auto size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </section>

        {canChat && (
          <Link
            to="/chats/$planId"
            params={{ planId: plan.planId }}
            className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-cta text-xl font-semibold text-cta"
          >
            <MessageSquare className="size-5" aria-hidden="true" />
            Open group chat
          </Link>
        )}

        {(plan.isOrganizer || confirmed) && <ExpensesSection planId={plan.planId} />}

        {plan.isOrganizer ? (
          <>
            <Link
              to="/create-plan"
              search={{ planId: plan.planId }}
              className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-cta text-xl font-semibold text-cta"
            >
              <Pencil className="size-5" aria-hidden="true" />
              Edit plan
            </Link>
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-lg font-semibold text-primary"
            >
              <Trash2 className="size-5" aria-hidden="true" />
              Cancel plan
            </button>

            {confirmCancel && (
              <section role="alertdialog" aria-labelledby="cancel-title" className="mt-3 rounded-3xl border-2 border-primary bg-card p-5">
                <h2 id="cancel-title" className="text-xl font-bold text-primary">Cancel this plan?</h2>
                <p className="mt-2 text-base text-muted-foreground">The plan stays saved as cancelled and disappears from Home.</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setConfirmCancel(false)} className="min-h-12 rounded-2xl border-2 border-cta font-semibold text-cta">Keep plan</button>
                  <button
                    type="button"
                    disabled={cancelMutation.isPending}
                    onClick={() => cancelMutation.mutate({ data: { planId: plan.planId } })}
                    className="min-h-12 rounded-2xl bg-cta font-semibold text-cta-foreground disabled:bg-disabled disabled:text-disabled-foreground"
                  >
                    {cancelMutation.isPending ? "Cancelling…" : "Yes, cancel"}
                  </button>
                </div>
                {cancelMutation.isError && (
                  <p role="alert" className="mt-3 flex items-center gap-2 text-base text-destructive">
                    <AlertTriangle className="size-5" aria-hidden="true" /> We couldn't cancel your plan. Please try again.
                  </p>
                )}
              </section>
            )}

            <section className="mt-7" aria-labelledby="requests-title">
              <h2 id="requests-title" className="text-2xl font-bold text-primary">Seat requests</h2>
              <p className="mt-1 text-base text-muted-foreground">{plan.requests.filter((r) => r.status === "pending").length} pending · {plan.seatsTaken} accepted · {left} of {plan.capacity} seats left</p>
              {seatRequests.length === 0 ? <p className="mt-3 rounded-2xl border border-border bg-card p-5 text-lg text-muted-foreground">No requests yet</p> : (
                <ul className="mt-4 space-y-4">
                  {seatRequests.map((request) => (
                    <li key={request.requestId} className="rounded-2xl border border-border bg-card p-5" aria-label={`Seat request from ${request.name}`}>
                      <div className="flex items-center gap-3">
                        {request.photoUrl ? <img src={request.photoUrl} alt={request.name} className="size-14 shrink-0 rounded-full object-cover" /> : <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-xl font-bold text-primary-foreground">{request.name.charAt(0).toUpperCase()}</span>}
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-xl font-bold">{request.name}</h3>
                          {request.status === "pending" && request.promotedFromWaitlist && <span className="mt-1 inline-block rounded-full bg-highlight px-3 py-1 text-base font-semibold text-highlight-foreground">From waitlist</span>}
                          <p className="text-base text-muted-foreground">{request.studentType ? `${request.studentType === "local" ? "Local" : "International"} student · ` : ""}{request.carStatus === "own_car" ? "Own car" : request.carStatus === "can_rent" ? "Can rent a car" : request.carStatus === "no_car" ? "No car" : "Car status not added"}</p>
                        </div>
                        {(request.status !== "pending" || request.isConfirmed) && <span className="rounded-full bg-highlight px-3 py-1 text-base font-semibold capitalize text-highlight-foreground">{request.isConfirmed ? "Confirmed" : request.status}</span>}
                      </div>
                      <p className="mt-4 text-base">Speaks {request.spoken.join(", ") || "not added"} · Wants to practise {request.practice.join(", ") || "not added"}</p>
                      <p className="mt-3 text-base text-muted-foreground">Interests: {request.interests.join(", ") || "not added"}</p>
                      {request.status === "pending" && plan.status !== "cancelled" && (
                        <div className="mt-4 grid grid-cols-2 gap-3">
                          <Button variant="outline" disabled={seatMutation.isPending} onClick={() => seatMutation.mutate({ data: { planId, requestId: request.requestId, action: "decline" } })} className="h-14 rounded-2xl border-2 border-cta bg-card text-lg font-semibold text-cta">Decline</Button>
                          <Button disabled={seatMutation.isPending || left === 0} onClick={() => seatMutation.mutate({ data: { planId, requestId: request.requestId, action: "accept" } })} className="h-14 rounded-2xl bg-cta text-lg font-semibold text-cta-foreground hover:bg-cta/90 disabled:bg-disabled disabled:text-disabled-foreground">Accept</Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {waitlist.length > 0 && (
                <section className="mt-7" aria-labelledby="waitlist-title">
                  <h2 id="waitlist-title" className="text-2xl font-bold text-primary">Waitlist</h2>
                  <ol className="mt-4 space-y-3">
                    {waitlist.map((request) => (
                      <li key={request.requestId} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-highlight text-lg font-bold text-highlight-foreground">#{request.waitlistPosition}</span>
                        <span className="min-w-0 break-words text-lg font-semibold">{request.name}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {seatMutation.isError && <p role="alert" className="mt-3 flex items-center gap-2 text-base text-destructive"><AlertTriangle className="size-5 shrink-0" aria-hidden="true" />{seatMutation.error.message}</p>}
            </section>
          </>
        ) : (
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t border-border bg-background px-6 py-3">
            <div className="mx-auto max-w-md">
              {canRequest && <Button disabled={seatMutation.isPending} onClick={() => seatMutation.mutate({ data: { planId, action: "request" } })} className="h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground hover:bg-cta/90 disabled:bg-disabled disabled:text-disabled-foreground">{seatMutation.isPending ? "Sending…" : "Request to join"}</Button>}
              {canWaitlist && <Button disabled={seatMutation.isPending} onClick={() => seatMutation.mutate({ data: { planId, action: "waitlist" } })} className="h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground hover:bg-cta/90 disabled:bg-disabled disabled:text-disabled-foreground">{seatMutation.isPending ? "Joining…" : "Join waitlist"}</Button>}
              {onWaitlist && <Button variant="outline" disabled={seatMutation.isPending} onClick={() => seatMutation.mutate({ data: { planId, action: "leave_waitlist" } })} className="h-14 w-full rounded-2xl border-2 border-cta text-lg font-semibold text-cta">Leave waitlist</Button>}
              {plan.myRequestStatus === "pending" && <Button disabled variant="outline" className="h-14 w-full rounded-2xl border-2 border-cta text-xl font-semibold text-cta disabled:opacity-100">Request sent</Button>}
              {canPay && <Button onClick={() => navigate({ to: "/pay-deposit/$planId", params: { planId } })} className="h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground hover:bg-cta/90">Pay deposit to confirm your seat</Button>}
              {confirmed && <p className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-highlight text-xl font-bold text-highlight-foreground"><CircleCheck className="size-6" aria-hidden="true" />Seat confirmed</p>}
              {canLeave && <Button variant="outline" disabled={seatMutation.isPending} onClick={() => seatMutation.mutate({ data: { planId, action: "leave" } })} className="mt-2 h-12 w-full rounded-2xl border-2 border-cta text-lg font-semibold text-cta">Leave plan</Button>}
              {!canRequest && !canWaitlist && !onWaitlist && !canLeave && !canPay && !confirmed && <p className="text-center text-lg font-semibold text-primary">{plan.status === "cancelled" ? "Plan cancelled" : plan.status === "full" ? "Plan full" : "This plan is no longer available"}</p>}
              {seatMutation.isError && <p role="alert" className="mt-2 flex items-center gap-2 text-base text-destructive"><AlertTriangle className="size-5 shrink-0" aria-hidden="true" />{seatMutation.error.message}</p>}
              <p aria-live="polite" className="mt-2 text-center text-base text-muted-foreground">
                {canPay ? "$5 deposit + $1 service fee. The $5 counts toward your share of the trip." : confirmed ? "$5 deposit + $1 service fee paid." : "$5 deposit + $1 service fee, charged only if you're accepted"}
              </p>
            </div>
          </div>
        )}
      </main>

      <BottomNav active={plan.isOrganizer ? "My Plans" : "Home"} />
    </div>
  );
}
