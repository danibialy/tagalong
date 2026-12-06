import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Calendar, ChevronDown, Clock, MapPin, Search } from "lucide-react";

import { BottomNav } from "@/components/BottomNav";
import { getHomePlans, getMyProfile, type HomePlan } from "@/lib/plans.functions";
import { PLAN_TYPE_LABEL, formatCost, formatPlanDate, formatReturn, formatTime, seatsLeft } from "@/lib/plan-format";

const homePlansQuery = queryOptions({ queryKey: ["home-plans"], queryFn: () => getHomePlans(), refetchInterval: 2000 });
const myProfileQuery = queryOptions({ queryKey: ["my-profile"], queryFn: () => getMyProfile() });

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Tagalong — Where to next?" },
      { name: "description", content: "Find a ride, fill a seat and split the cost with other UT students." },
      { property: "og:title", content: "Tagalong — Where to next?" },
      { property: "og:description", content: "Find a ride, fill a seat and split the cost with other UT students." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(homePlansQuery),
      context.queryClient.ensureQueryData(myProfileQuery),
    ]),
  component: Home,
  errorComponent: () => (
    <p role="alert" className="p-6 text-destructive">We couldn't load plans. Please try again.</p>
  ),
  notFoundComponent: () => <p className="p-6">Page not found.</p>,
});

const chips = ["All", "Errand", "Day trip", "Overnight"];

function Home() {
  const { data: plans } = useSuspenseQuery(homePlansQuery);
  const { data: me } = useSuspenseQuery(myProfileQuery);
  const firstName = me.name.trim().split(/\s+/)[0] ?? "";

  return (
    <div className="min-h-screen bg-background pb-48">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto max-w-md">
          <p className="text-base">{firstName ? `Hi, ${firstName}` : "Hi there"}</p>
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">Where to next?</h1>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6">
        <label className="mt-6 flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4">
          <Search className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="sr-only">Search a destination</span>
          <input
            type="search"
            placeholder="Search a destination"
            className="min-w-0 flex-1 bg-transparent text-lg outline-hidden placeholder:text-muted-foreground"
          />
        </label>

        <div className="mt-4 flex gap-1.5 overflow-x-auto" role="group" aria-label="Plan type">
          {chips.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-pressed={i === 0}
              className={
                i === 0
                  ? "min-h-11 shrink-0 rounded-full bg-highlight px-3 text-base font-semibold text-highlight-foreground"
                  : "min-h-11 shrink-0 rounded-full border border-border bg-card px-3 text-base text-foreground"
              }
            >
              {c}
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          {["Any date", "Max price"].map((label) => (
            <button
              key={label}
              type="button"
              aria-haspopup="listbox"
              className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-base text-foreground"
            >
              {label}
              <ChevronDown className="size-5" aria-hidden="true" />
            </button>
          ))}
        </div>

        <h2 className="mt-8 text-3xl font-bold text-primary">Plans for you</h2>
        <p className="mt-1 text-base text-muted-foreground">Plans that match your languages and interests come first</p>

        {plans.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-lg">
            No plans yet. Be the first to post one!
          </p>
        ) : (
          <ul className="mt-6 space-y-4">
            {plans.map((p) => (
              <li key={p.planId}>
                <PlanCard plan={p} />
              </li>
            ))}
          </ul>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t border-border bg-background px-6 py-4">
        <Link
          to="/create-plan"
          className="mx-auto flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl bg-cta text-xl font-semibold text-cta-foreground"
        >
          Create a plan
        </Link>
      </div>

      <BottomNav active="Home" />
    </div>
  );
}

function PlanCard({ plan }: { plan: HomePlan }) {
  const left = seatsLeft(plan.capacity, plan.seatsTaken);
  return (
    <Link
      to="/plans/$planId"
      params={{ planId: plan.planId }}
      aria-label={`View ${plan.destination}`}
      className="block rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
    <article className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-secondary px-3 py-1 text-base font-semibold text-primary">
          {PLAN_TYPE_LABEL[plan.planType] ?? plan.planType}
        </span>
        <span className="rounded-full bg-highlight px-3 py-1 text-base font-semibold text-highlight-foreground">
          {left === 0 ? "Full" : `${left} of ${plan.capacity} seats left`}
        </span>
      </div>

      <h3 className="mt-4 text-2xl font-bold text-foreground">{plan.destination}</h3>

      <ul className="mt-3 space-y-2 text-lg text-muted-foreground">
        <li className="flex items-center gap-3">
          <Calendar className="size-5 shrink-0" aria-hidden="true" />
          {formatPlanDate(plan.date)} · Departs {formatTime(plan.departureTime)}
        </li>
        <li className="flex items-center gap-3">
          <MapPin className="size-5 shrink-0" aria-hidden="true" />
          Meet at {plan.meetingPoint}
        </li>
        {plan.estimatedReturn && (
          <li className="flex items-center gap-3">
            <Clock className="size-5 shrink-0" aria-hidden="true" />
            Back {formatReturn(plan.estimatedReturn, plan.date)}
          </li>
        )}
      </ul>

      {plan.languageExchange && (
        <p className="mt-4 inline-block rounded-full border-2 border-highlight-foreground px-3 py-1 text-base font-semibold text-highlight-foreground">
          Language exchange: {plan.languageExchange}
        </p>
      )}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border pt-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {plan.organizer.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg">{plan.organizer.name}</p>
            {plan.organizer.studentType && (
              <p className="text-base capitalize text-muted-foreground">{plan.organizer.studentType} student</p>
            )}
          </div>
        </div>
        <p className="text-right">
          <span className="block text-3xl font-bold text-highlight-foreground">~{formatCost(plan.costPerPerson)}</span>
          <span className="block text-base text-muted-foreground">per person (est.)</span>
        </p>
      </div>
    </article>
    </Link>
  );
}
