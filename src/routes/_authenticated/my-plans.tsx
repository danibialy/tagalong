import { createFileRoute, Link } from "@tanstack/react-router";
import { RouteErrorState } from "@/components/RouteErrorState";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Calendar, MapPin } from "lucide-react";

import { BottomNav } from "@/components/BottomNav";
import { getMyPlans, type MyPlanItem } from "@/lib/my-plans.functions";
import { joinedStatusLabel, splitUpcomingAndPast } from "@/lib/my-plans-rules";
import { campusToday } from "@/lib/home-filters";
import { PLAN_TYPE_LABEL, formatPlanDate, formatTime } from "@/lib/plan-format";

const myPlansQuery = queryOptions({ queryKey: ["my-plans"], queryFn: () => getMyPlans(), refetchInterval: 5000 });
type Tab = "organizing" | "joined" | "saved";
const TABS: { id: Tab; label: string }[] = [
  { id: "organizing", label: "Organizing" },
  { id: "joined", label: "Joined" },
  { id: "saved", label: "Saved" },
];

export const Route = createFileRoute("/_authenticated/my-plans")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } => {
    const t = search["tab"];
    return t === "joined" || t === "saved" ? { tab: t } : {};
  },
  head: () => ({
    meta: [
      { title: "My Plans — Tagalong" },
      { name: "description", content: "Plans you organize and plans you've joined." },
      { property: "og:title", content: "My Plans — Tagalong" },
      { property: "og:description", content: "Plans you organize and plans you've joined." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myPlansQuery),
  component: MyPlans,
  errorComponent: RouteErrorState,
  notFoundComponent: () => <p className="p-6">Page not found.</p>,
});

function MyPlans() {
  const { data } = useSuspenseQuery(myPlansQuery);
  const { tab = "organizing" } = Route.useSearch();
  const today = campusToday();

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <h1 className="mx-auto max-w-md text-[1.75rem] font-bold leading-tight tracking-tight">My Plans</h1>
      </header>
      <main className="mx-auto max-w-md px-6">
        <div role="tablist" aria-label="My plans" className="mt-6 grid grid-cols-3 gap-1 rounded-2xl border border-border bg-card p-1">
          {TABS.map((t) => (
            <Link
              key={t.id}
              to="/my-plans"
              search={t.id === "organizing" ? {} : { tab: t.id }}
              replace
              role="tab"
              aria-selected={tab === t.id}
              className={`flex min-h-11 items-center justify-center rounded-xl text-base ${tab === t.id ? "bg-highlight font-semibold text-highlight-foreground" : "text-foreground"}`}
            >
              {t.label}
            </Link>
          ))}
        </div>

        <div role="tabpanel" className="mt-6">
          {tab === "saved" ? (
            <PlanGroups items={data.saved} today={today} showRequest={false} saved empty="No saved plans yet. Tap the heart on a plan to save it." />
          ) : (
            <PlanGroups
              items={tab === "organizing" ? data.organizing : data.joined}
              today={today}
              showRequest={tab === "joined"}
              empty={tab === "organizing" ? "You aren't organizing any plans yet. Create one from Home." : "You haven't joined any plans yet. Find one on Home."}
            />
          )}
        </div>
      </main>
      <BottomNav active="My Plans" />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-border bg-card p-6 text-center text-lg">{text}</p>;
}

function PlanGroups({ items, today, showRequest, empty, saved = false }: { items: MyPlanItem[]; today: string; showRequest: boolean; empty: string; saved?: boolean }) {
  if (items.length === 0) return <Empty text={empty} />;
  const { upcoming, past } = splitUpcomingAndPast(items, today);
  return (
    <>
      {upcoming.length > 0 && (
        <ul className="space-y-4">
          {upcoming.map((p) => <li key={p.planId}><MyPlanCard plan={p} showRequest={showRequest} saved={saved} today={today} /></li>)}
        </ul>
      )}
      {past.length > 0 && (
        <section className={upcoming.length ? "mt-8" : ""}>
          <h2 className="text-2xl font-bold text-primary">Past</h2>
          <ul className="mt-4 space-y-4">
            {past.map((p) => <li key={p.planId}><MyPlanCard plan={p} showRequest={showRequest} saved={saved} today={today} /></li>)}
          </ul>
        </section>
      )}
    </>
  );
}

function MyPlanCard({ plan, showRequest, saved, today }: { plan: MyPlanItem; showRequest: boolean; saved: boolean; today: string }) {
  const unavailable = saved && (plan.status === "cancelled" || plan.status === "removed" || plan.date < today);
  const cancelled = plan.status === "cancelled" || unavailable;
  const label = unavailable ? "No longer available" : cancelled ? "Cancelled" : showRequest && plan.requestStatus ? joinedStatusLabel(plan.requestStatus, plan.depositStatus) : plan.status === "full" ? "Full" : "Open";
  return (
    <Link
      to="/plans/$planId"
      params={{ planId: plan.planId }}
      aria-label={`View ${plan.destination}`}
      className="block rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <article className={`rounded-3xl border border-border bg-card p-5 ${cancelled ? "opacity-60 grayscale" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-secondary px-3 py-1 text-base font-semibold text-primary">
            {PLAN_TYPE_LABEL[plan.planType] ?? plan.planType}
          </span>
          <span className={`rounded-full px-3 py-1 text-base font-semibold ${cancelled ? "bg-muted text-muted-foreground" : "bg-highlight text-highlight-foreground"}`}>
            {label}
          </span>
        </div>
        <h3 className={`mt-4 text-2xl font-bold text-foreground ${cancelled ? "line-through" : ""}`}>{plan.destination}</h3>
        <ul className="mt-3 space-y-2 text-lg text-muted-foreground">
          <li className="flex items-center gap-3">
            <Calendar className="size-5 shrink-0" aria-hidden="true" />
            {formatPlanDate(plan.date)} · Departs {formatTime(plan.departureTime)}
          </li>
          <li className="flex items-center gap-3">
            <MapPin className="size-5 shrink-0" aria-hidden="true" />
            Meet at {plan.meetingPoint}
          </li>
        </ul>
      </article>
    </Link>
  );
}
