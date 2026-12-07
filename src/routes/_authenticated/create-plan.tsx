import { useState } from "react";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Calendar, Clock, Info, MapPin, Minus, Plus, X } from "lucide-react";

import { createPlan } from "@/lib/create-plan.functions";
import { getPlanDetails, updatePlan, type PlanDetails } from "@/lib/plan-details.functions";
import { LANGUAGES, isFutureDate, type CreatePlanInput } from "@/lib/plan-form";

const editPlanQuery = (planId?: string) =>
  queryOptions({
    queryKey: ["plan", planId ?? "new"],
    queryFn: () => (planId ? getPlanDetails({ data: { planId } }) : Promise.resolve(null)),
  });

export const Route = createFileRoute("/_authenticated/create-plan")({
  validateSearch: (search: Record<string, unknown>): { planId?: string } =>
    typeof search["planId"] === "string" ? { planId: search["planId"] } : {},
  head: () => ({
    meta: [
      { title: "Create a plan — Tagalong" },
      { name: "description", content: "Post a plan and fill your seats." },
      { property: "og:title", content: "Create a plan — Tagalong" },
      { property: "og:description", content: "Post a plan and fill your seats." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loaderDeps: ({ search }) => ({ planId: search.planId }),
  loader: async ({ context, deps }) => {
    const plan = await context.queryClient.ensureQueryData(editPlanQuery(deps.planId));
    if (plan && deps.planId && !plan.isOrganizer) {
      throw redirect({ to: "/plans/$planId", params: { planId: deps.planId } });
    }
  },
  component: CreatePlan,
});

const field = "flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card px-4 text-lg";
const inputCls = "min-w-0 flex-1 bg-transparent outline-hidden placeholder:text-muted-foreground";
const choice = (on: boolean) =>
  `min-h-12 flex-1 rounded-2xl border text-lg ${on ? "border-highlight bg-highlight font-semibold text-highlight-foreground" : "border-border bg-card text-foreground"}`;

function Label({ htmlFor, children, required }: { htmlFor?: string; children: string; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-lg font-semibold text-foreground">
      {children}
      {required && <span className="text-primary"> *</span>}
    </label>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-2 flex items-center gap-2 text-base text-destructive">
      <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

function toDateTimeInput(value: string): string {
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function CreatePlan() {
  const { planId } = Route.useSearch();
  const { data: initial } = useSuspenseQuery(editPlanQuery(planId));
  return <PlanForm key={initial?.planId ?? "new"} initial={initial} />;
}

function PlanForm({ initial }: { initial: PlanDetails | null }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const saveNewPlan = useServerFn(createPlan);
  const saveExistingPlan = useServerFn(updatePlan);
  const initialLanguages = initial?.languageExchange?.split("↔").map((language) => language.trim()) ?? [];

  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [planType, setPlanType] = useState<PlanDetails["planType"] | "">(initial?.planType ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [time, setTime] = useState(initial?.departureTime.slice(0, 5) ?? "");
  const [ret, setRet] = useState(initial?.estimatedReturn ? toDateTimeInput(initial.estimatedReturn) : "");
  const [capacity, setCapacity] = useState<number | null>(initial?.capacity ?? null);
  const [cost, setCost] = useState(initial ? String(initial.costPerPerson) : "");
  const [meeting, setMeeting] = useState(initial?.meetingPoint ?? "");
  const [car, setCar] = useState<PlanDetails["carType"] | "">(initial?.carType ?? "");
  const [langA, setLangA] = useState(initialLanguages[0] ?? "");
  const [langB, setLangB] = useState(initialLanguages[1] ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [link, setLink] = useState(initial?.link ?? "");

  const dateError = date !== "" && !isFutureDate(date);
  const retDate = ret ? new Date(ret) : null;
  const depart = date && time ? new Date(`${date}T${time}`) : null;
  const retError = !!retDate && !!depart && retDate <= depart;
  const costNum = cost.trim() === "" ? NaN : Number(cost);
  const costError = cost.trim() !== "" && (!Number.isFinite(costNum) || costNum < 0);
  const langError = langA !== "" && langA === langB;
  const linkError = link.trim() !== "" && !/^https?:\/\/\S+\.\S+/.test(link.trim());

  const done = [
    destination.trim() !== "",
    planType !== "",
    date !== "" && !dateError,
    time !== "",
    ret !== "" && !retError,
    capacity !== null,
    cost.trim() !== "" && !costError,
    meeting.trim() !== "",
    car !== "",
    langA !== "" && langB !== "" && !langError,
  ];
  const doneCount = done.filter(Boolean).length;
  const ready = doneCount === done.length && !linkError;

  const mutation = useMutation({
    mutationFn: (input: CreatePlanInput) =>
      initial
        ? saveExistingPlan({ data: { planId: initial.planId, plan: input } })
        : saveNewPlan({ data: input }),
    onSuccess: async ({ planId }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["home-plans"] }),
        qc.invalidateQueries({ queryKey: ["plan", planId] }),
        qc.invalidateQueries({ queryKey: ["chat", planId] }),
        qc.invalidateQueries({ queryKey: ["chats"] }),
      ]);
      navigate({ to: "/plans/$planId", params: { planId } });
    },
  });

  const publish = () => {
    if (!ready || !retDate || capacity === null || !planType || !car) return;
    mutation.mutate({
      destination: destination.trim(),
      planType,
      date,
      departureTime: time,
      estimatedReturn: retDate.toISOString(),
      capacity,
      costPerPerson: costNum,
      meetingPoint: meeting.trim(),
      carType: car,
      languageA: langA,
      languageB: langB,
      description: description.trim() || undefined,
      link: link.trim() || undefined,
    });
  };

  const hasErrors = dateError || retError || costError || langError;
  const closeIcon = <X className="size-7" aria-hidden="true" />;

  return (
    <div className="min-h-screen bg-background pb-44">
      <header className="bg-primary px-4 pb-4 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-md items-center gap-3">
          {initial ? (
            <Link to="/plans/$planId" params={{ planId: initial.planId }} aria-label="Close" className="grid size-11 place-items-center rounded-full">
              {closeIcon}
            </Link>
          ) : (
            <Link to="/" aria-label="Close" className="grid size-11 place-items-center rounded-full">
              {closeIcon}
            </Link>
          )}
          <h1 className="text-2xl font-semibold">{initial ? "Edit plan" : "Create a plan"}</h1>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-5 px-6 pt-5">
        <p className="text-base text-muted-foreground">Fields marked * are required. You drive: the organizer is always the driver.</p>

        <div>
          <Label htmlFor="destination" required>Destination</Label>
          <div className={`${field} border-border`}>
            <input id="destination" value={destination} maxLength={120} onChange={(e) => setDestination(e.target.value)} placeholder="Where are you going?" className={inputCls} />
            <MapPin className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </div>

        <div role="group" aria-label="Plan type">
          <Label required>Plan type</Label>
          <div className="flex gap-2">
            {([["errand", "Errand"], ["day_trip", "Day trip"], ["overnight", "Overnight"]] as const).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={planType === v} onClick={() => setPlanType(v)} className={choice(planType === v)}>{l}</button>
            ))}
          </div>
        </div>

        <div>
          <Label htmlFor="date" required>Date</Label>
          <div className={`${field} ${dateError ? "border-2 border-destructive" : "border-border"}`}>
            <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={dateError} aria-describedby={dateError ? "date-error" : undefined} className={inputCls} />
            <Calendar className={`size-6 shrink-0 ${dateError ? "text-destructive" : "text-muted-foreground"}`} aria-hidden="true" />
          </div>
          {dateError && <FieldError id="date-error">Choose a date in the future</FieldError>}
        </div>

        <div>
          <Label htmlFor="time" required>Departure time</Label>
          <div className={`${field} border-border`}>
            <input id="time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
            <Clock className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </div>

        <div>
          <Label htmlFor="return" required>Estimated return</Label>
          <div className={`${field} ${retError ? "border-2 border-destructive" : "border-border"}`}>
            <input id="return" type="datetime-local" value={ret} onChange={(e) => setRet(e.target.value)} aria-invalid={retError} className={inputCls} />
            <Clock className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
          {retError && <FieldError id="return-error">Return must be after departure</FieldError>}
        </div>

        <div>
          <Label required>Capacity</Label>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Fewer seats" disabled={capacity === null || capacity <= 1} onClick={() => setCapacity((c) => Math.max(1, (c ?? 1) - 1))} className="grid size-12 place-items-center rounded-xl border border-border bg-card disabled:opacity-50">
              <Minus className="size-6" aria-hidden="true" />
            </button>
            <span aria-live="polite" className="w-6 text-center text-xl font-semibold">{capacity ?? "–"}</span>
            <button type="button" aria-label="More seats" disabled={capacity !== null && capacity >= 7} onClick={() => setCapacity((c) => (c === null ? 1 : Math.min(7, c + 1)))} className="grid size-12 place-items-center rounded-xl border border-border bg-card disabled:opacity-50">
              <Plus className="size-6" aria-hidden="true" />
            </button>
            <span className="text-base text-muted-foreground">seats for other students</span>
          </div>
        </div>

        <div>
          <Label htmlFor="cost" required>Estimated cost per person</Label>
          <div className={`${field} ${costError ? "border-2 border-destructive" : "border-border"}`}>
            <span aria-hidden="true">$</span>
            <input id="cost" inputMode="decimal" value={cost} placeholder="0" onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))} aria-invalid={costError} className={inputCls} />
          </div>
          {costError && <FieldError id="cost-error">Enter a number, $0 or more</FieldError>}
        </div>

        <div>
          <Label htmlFor="meeting" required>Meeting point</Label>
          <div className={`${field} border-border`}>
            <input id="meeting" value={meeting} maxLength={120} onChange={(e) => setMeeting(e.target.value)} placeholder="e.g. Vaughn Center" className={inputCls} />
            <MapPin className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </div>

        <div role="group" aria-label="Car">
          <Label required>Car</Label>
          <div className="flex gap-2">
            {([["own_car", "Own car"], ["rental_car", "Rental car"]] as const).map(([v, l]) => (
              <button key={v} type="button" aria-pressed={car === v} onClick={() => setCar(v)} className={choice(car === v)}>{l}</button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Language exchange">
          <Label required>Language exchange</Label>
          <div className="flex items-center gap-2">
            <select aria-label="First language" value={langA} onChange={(e) => setLangA(e.target.value)} className={`${field} border-border`}>
              <option value="">e.g. English</option>
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </select>
            <span aria-hidden="true" className="text-xl">↔</span>
            <select aria-label="Second language" value={langB} onChange={(e) => setLangB(e.target.value)} aria-invalid={langError} className={`${field} ${langError ? "border-2 border-destructive" : "border-border"}`}>
              <option value="">e.g. Spanish</option>
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          {langError && <FieldError id="lang-error">Choose two different languages</FieldError>}
        </div>

        <hr className="border-border" />
        <h2 className="text-2xl font-bold text-primary">Optional</h2>
        <p className="text-base text-muted-foreground">Overnight trips also ask for an accommodation or rental link.</p>

        <div>
          <Label htmlFor="description">Description</Label>
          <textarea id="description" value={description} maxLength={1000} rows={2} onChange={(e) => setDescription(e.target.value)} placeholder="What is the plan about?" className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-lg outline-hidden placeholder:text-muted-foreground" />
        </div>

        <div>
          <Label htmlFor="link">Link (rental or booking)</Label>
          <div className={`${field} ${linkError ? "border-2 border-destructive" : "border-border"}`}>
            <input id="link" type="url" value={link} maxLength={500} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-invalid={linkError} className={inputCls} />
          </div>
          {linkError && <FieldError id="link-error">Enter a full link, starting with https://</FieldError>}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-md">
          {!ready && (
            <p className="mb-3 flex gap-2 text-base text-muted-foreground">
              <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {doneCount} of 10 required fields done. {hasErrors ? "Fix the errors and complete the rest to save." : `${initial ? "Save changes" : "Publish plan"} unlocks when all are complete.`}
            </p>
          )}
          {mutation.isError && <FieldError id="publish-error">We couldn't save your plan. Please try again.</FieldError>}
          <button type="button" disabled={!ready || mutation.isPending} onClick={publish} className="min-h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground disabled:bg-disabled disabled:text-disabled-foreground">
            {mutation.isPending ? "Saving…" : initial ? "Save changes" : "Publish plan"}
          </button>
        </div>
      </div>
    </div>
  );
}
