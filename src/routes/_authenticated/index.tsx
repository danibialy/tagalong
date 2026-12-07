import { createFileRoute, Link } from "@tanstack/react-router";
import { RouteErrorState } from "@/components/RouteErrorState";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpDown, Calendar, ChevronDown, Clock, MapPin, Search, Sparkles } from "lucide-react";
import { useState } from "react";

import { BottomNav } from "@/components/BottomNav";
import { SaveHeart } from "@/components/SaveHeart";
import { getHomePlans, getMyProfile, type HomePlan } from "@/lib/plans.functions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  DEFAULT_FILTERS, SORTS, TYPES, WHENS, campusToday, parseHomeSearch, pick, filterAndSortPlans, hasActiveFilters, sanitizePrice,
  type DateFilter, type HomeFilters, type SortOrder, type TypeFilter,
} from "@/lib/home-filters";
import { PLAN_TYPE_LABEL, formatCost, formatPlanDate, formatReturn, formatTime, seatsLeft } from "@/lib/plan-format";

const homePlansQuery = queryOptions({ queryKey: ["home-plans"], queryFn: () => getHomePlans(), refetchInterval: 2000 });
const myProfileQuery = queryOptions({ queryKey: ["my-profile"], queryFn: () => getMyProfile() });


export const Route = createFileRoute("/_authenticated/")({
  validateSearch: parseHomeSearch,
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
  errorComponent: RouteErrorState,
  notFoundComponent: () => <p className="p-6">Page not found.</p>,
});

const TYPE_CHIP: Record<TypeFilter, string> = { all: "All", errand: "Errand", day_trip: "Day trip", overnight: "Overnight" };
const WHEN_LABEL: Record<DateFilter, string> = { any: "Any date", today: "Today", week: "This week", weekend: "This weekend", two_weeks: "Next 2 weeks", range: "Date range" };
const SORT_LABEL: Record<SortOrder, string> = { soonest: "Soonest first", cheapest: "Cheapest first", newest: "Newest" };
const pill = "flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-base";
const pillOn = "border-highlight bg-highlight font-semibold text-highlight-foreground";
const pillOff = "border-border bg-card text-foreground";

function Home() {
  const { data: plans } = useSuspenseQuery(homePlansQuery);
  const { data: me } = useSuspenseQuery(myProfileQuery);
  const firstName = me.name.trim().split(/\s+/)[0] ?? "";
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters: HomeFilters = { ...DEFAULT_FILTERS, ...search };
  const setFilters = (patch: Partial<HomeFilters>) =>
    navigate({ to: ".", search: (prev) => parseHomeSearch({ ...prev, ...patch }), replace: true });
  const clear = () => navigate({ to: ".", search: filters.sort === "soonest" ? {} : { sort: filters.sort }, replace: true });
  const visible = filterAndSortPlans(plans, filters, campusToday());
  const active = hasActiveFilters(filters);
  const [dateOpen, setDateOpen] = useState(false);
  const dateLabel = filters.when === "range" && (filters.from || filters.to)
    ? `${filters.from ? formatPlanDate(filters.from) : "Today"} – ${filters.to ? formatPlanDate(filters.to) : "later"}`
    : WHEN_LABEL[filters.when];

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
            value={filters.q}
            onChange={(e) => setFilters({ q: e.target.value })}
            placeholder="Search a destination"
            className="min-w-0 flex-1 bg-transparent text-lg outline-hidden placeholder:text-muted-foreground"
          />
        </label>

        <div className="mt-4 flex gap-1.5 overflow-x-auto" role="group" aria-label="Plan type">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={filters.type === t}
              onClick={() => setFilters({ type: t })}
              className={`min-h-11 shrink-0 rounded-full px-3 text-base ${filters.type === t ? "bg-highlight font-semibold text-highlight-foreground" : "border border-border bg-card text-foreground"}`}
            >
              {TYPE_CHIP[t]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger className={`${pill} ${filters.when !== "any" ? pillOn : pillOff}`}>
              {dateLabel}
              <ChevronDown className="size-5" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 space-y-1 p-2">
              {WHENS.filter((w) => w !== "range").map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => { setFilters({ when: w, from: "", to: "" }); setDateOpen(false); }}
                  className={`block min-h-11 w-full rounded-xl px-3 text-left text-base ${filters.when === w ? "bg-highlight font-semibold text-highlight-foreground" : "hover:bg-secondary"}`}
                >
                  {WHEN_LABEL[w]}
                </button>
              ))}
              <div className="border-t border-border px-3 pb-2 pt-3">
                <p className="text-base font-semibold">Date range</p>
                <label className="mt-2 block text-base text-muted-foreground">
                  From
                  <input type="date" min={campusToday()} value={filters.from} onChange={(e) => setFilters({ when: "range", from: e.target.value })} className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-card px-3 text-base text-foreground" />
                </label>
                <label className="mt-2 block text-base text-muted-foreground">
                  To
                  <input type="date" min={filters.from || campusToday()} value={filters.to} onChange={(e) => setFilters({ when: "range", to: e.target.value })} className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-card px-3 text-base text-foreground" />
                </label>
              </div>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger className={`${pill} ${filters.maxPrice ? pillOn : pillOff}`}>
              {filters.maxPrice ? `Max ${formatCost(Number(filters.maxPrice))}` : "Max price"}
              <ChevronDown className="size-5" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-4">
              <label className="block text-base font-semibold">
                Max cost per person
                <span className="mt-2 flex min-h-11 items-center gap-1 rounded-xl border border-border bg-card px-3 font-normal">
                  <span className="text-muted-foreground">$</span>
                  <input
                    inputMode="decimal"
                    value={filters.maxPrice}
                    onChange={(e) => setFilters({ maxPrice: sanitizePrice(e.target.value) })}
                    placeholder="e.g. 20"
                    className="min-w-0 flex-1 bg-transparent text-base outline-hidden"
                  />
                </span>
              </label>
            </PopoverContent>
          </Popover>

          <DropdownMenu>
            <DropdownMenuTrigger className={`${pill} ${pillOff}`} aria-label={`Sort: ${SORT_LABEL[filters.sort]}`}>
              <ArrowUpDown className="size-5" aria-hidden="true" />
              Sort
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup value={filters.sort} onValueChange={(v) => setFilters({ sort: pick(SORTS, v, "soonest") })}>
                {SORTS.map((o) => (
                  <DropdownMenuRadioItem key={o} value={o} className="min-h-11 text-base">{SORT_LABEL[o]}</DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h2 className="mt-8 text-3xl font-bold text-primary">Plans for you</h2>
        <p className="mt-1 text-base text-muted-foreground">Plans that match your languages and interests come first</p>

        <div className="mt-4 flex items-center justify-between gap-3" aria-live="polite">
          <p className="text-base font-semibold">{visible.length} {visible.length === 1 ? "plan" : "plans"}</p>
          {active && (
            <button type="button" onClick={clear} className="min-h-11 text-base font-semibold text-primary underline underline-offset-4">
              Clear filters
            </button>
          )}
        </div>

        {visible.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-border bg-card p-6 text-center text-lg">
            {plans.length === 0 && !active ? "No plans yet. Be the first to post one!" : "No plans match your search. Try other filters or create your own plan."}
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {visible.map((p) => (
              <li key={p.planId} className="relative">
                <PlanCard plan={p} />
                {!p.isMine && (
                  <div className="absolute right-2 top-3">
                    <SaveHeart planId={p.planId} destination={p.destination} />
                  </div>
                )}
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
      <div className={`flex items-center justify-between gap-2 ${plan.isMine ? "" : "pr-11"}`}>
        <span className="rounded-full bg-secondary px-3 py-1 text-base font-semibold text-primary">
          {PLAN_TYPE_LABEL[plan.planType] ?? plan.planType}
        </span>
        <span className="rounded-full bg-highlight px-3 py-1 text-base font-semibold text-highlight-foreground">
          {left === 0 || plan.status === "full" ? "Full" : `${left} of ${plan.capacity} seats left`}
        </span>
      </div>

      {plan.matchesInterests && (
        <p className="mt-3 flex items-center gap-1.5 text-base font-semibold text-primary">
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          Matches your interests
        </p>
      )}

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
