export type DateFilter = "any" | "today" | "week" | "weekend" | "two_weeks" | "range";
export type SortOrder = "soonest" | "cheapest" | "newest";
export type TypeFilter = "all" | "errand" | "day_trip" | "overnight";

export type HomeFilters = {
  q: string;
  type: TypeFilter;
  when: DateFilter;
  from: string;
  to: string;
  maxPrice: string;
  sort: SortOrder;
};

export const DEFAULT_FILTERS: HomeFilters = { q: "", type: "all", when: "any", from: "", to: "", maxPrice: "", sort: "soonest" };

export type FilterablePlan = {
  destination: string;
  meetingPoint: string;
  description: string | null;
  planType: string;
  status: string;
  date: string;
  departureTime: string;
  costPerPerson: number;
  createdAt: string;
  matchesInterests: boolean;
};

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Inclusive [start, end] calendar dates for a date filter, or null for no date limit. */
export function dateWindow(f: HomeFilters, today: string): [string, string] | null {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  switch (f.when) {
    case "today":
      return [today, today];
    case "week":
      return [today, addDays(today, dow === 0 ? 0 : 7 - dow)];
    case "weekend": {
      if (dow === 0) return [today, today];
      const sat = addDays(today, 6 - dow);
      return [dow === 6 ? today : sat, addDays(sat, 1)];
    }
    case "two_weeks":
      return [today, addDays(today, 13)];
    case "range":
      if (!f.from && !f.to) return null;
      return [f.from || today, f.to || "9999-12-31"];
    default:
      return null;
  }
}

export function sanitizePrice(input: string): string {
  const cleaned = input.replace(/[^0-9.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}

export function hasActiveFilters(f: HomeFilters): boolean {
  return f.q.trim() !== "" || f.type !== "all" || dateWindowActive(f) || f.maxPrice !== "";
}

function dateWindowActive(f: HomeFilters): boolean {
  return f.when !== "any" && !(f.when === "range" && !f.from && !f.to);
}

export function filterAndSortPlans<T extends FilterablePlan>(plans: T[], f: HomeFilters, today: string): T[] {
  const q = f.q.trim().toLowerCase();
  const win = dateWindow(f, today);
  const max = f.maxPrice === "" ? null : Number(f.maxPrice);
  const result = plans.filter((p) => {
    if (p.status !== "open" && p.status !== "full") return false;
    if (p.date < today) return false;
    if (f.type !== "all" && p.planType !== f.type) return false;
    if (win && (p.date < win[0] || p.date > win[1])) return false;
    if (max !== null && !Number.isNaN(max) && p.costPerPerson > max) return false;
    if (q && ![p.destination, p.meetingPoint, p.description ?? ""].some((s) => s.toLowerCase().includes(q))) return false;
    return true;
  });
  const soonest = (a: T, b: T) => (a.date + a.departureTime).localeCompare(b.date + b.departureTime);
  const order = (a: T, b: T): number => {
    if (f.sort === "cheapest") return a.costPerPerson - b.costPerPerson || soonest(a, b);
    if (f.sort === "newest") return b.createdAt.localeCompare(a.createdAt);
    return soonest(a, b);
  };
  return result.sort((a, b) => Number(b.matchesInterests) - Number(a.matchesInterests) || order(a, b));
}

/** True when the plan's language pair names a language the student wants to practise, or its description mentions one of their interests. */
export function planMatchesInterests(
  plan: { languageExchange: string | null; description: string | null },
  practiceLanguages: string[],
  interests: string[],
): boolean {
  const lang = (plan.languageExchange ?? "").toLowerCase();
  const desc = (plan.description ?? "").toLowerCase();
  const words = (s: string) => s.toLowerCase().trim();
  return (
    practiceLanguages.some((l) => words(l) !== "" && lang.includes(words(l))) ||
    interests.some((i) => words(i) !== "" && desc.includes(words(i)))
  );
}

/** Today's calendar date on campus (Tampa). */
export function campusToday(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

export const TYPES: TypeFilter[] = ["all", "errand", "day_trip", "overnight"];
export const WHENS: DateFilter[] = ["any", "today", "week", "weekend", "two_weeks", "range"];
export const SORTS: SortOrder[] = ["soonest", "cheapest", "newest"];
export const pick = <T extends string>(list: T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const isDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

/** Reads Home filters from the URL, keeping only non-default values. */
export function parseHomeSearch(search: Record<string, unknown>): Partial<HomeFilters> {
  const out: Partial<HomeFilters> = {};
  const q = str(search["q"]);
  if (q) out.q = q;
  const type = pick(TYPES, search["type"], "all");
  if (type !== "all") out.type = type;
  const when = pick(WHENS, search["when"], "any");
  if (when !== "any") out.when = when;
  const from = isDate(str(search["from"]));
  if (from) out.from = from;
  const to = isDate(str(search["to"]));
  if (to) out.to = to;
  const maxPrice = sanitizePrice(str(search["maxPrice"]));
  if (maxPrice) out.maxPrice = maxPrice;
  const sort = pick(SORTS, search["sort"], "soonest");
  if (sort !== "soonest") out.sort = sort;
  return out;
}
