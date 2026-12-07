import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, filterAndSortPlans, hasActiveFilters, planMatchesInterests, sanitizePrice, type FilterablePlan } from "@/lib/home-filters";

const base: FilterablePlan = { destination: "Clearwater Beach", meetingPoint: "Vaughn Center", description: "Sunset swim", planType: "day_trip", status: "open", date: "2026-12-10", departureTime: "09:00:00", costPerPerson: 12, createdAt: "2026-12-01", matchesInterests: false };
const p = (o: Partial<FilterablePlan>) => ({ ...base, ...o });
const today = "2026-12-07"; // Monday

describe("home filters", () => {
  it("hides cancelled, removed and past plans but keeps full ones", () => {
    const r = filterAndSortPlans([p({ status: "cancelled" }), p({ status: "removed" }), p({ date: "2026-12-06" }), p({ status: "full", destination: "Full one" })], DEFAULT_FILTERS, today);
    expect(r.map((x) => x.destination)).toEqual(["Full one"]);
  });
  it("searches destination, meeting point and description", () => {
    const plans = [p({ destination: "Ikea" }), p({ meetingPoint: "Library", destination: "A" }), p({ description: "bring snacks", destination: "B" })];
    expect(filterAndSortPlans(plans, { ...DEFAULT_FILTERS, q: "ikea" }, today)).toHaveLength(1);
    expect(filterAndSortPlans(plans, { ...DEFAULT_FILTERS, q: "library" }, today)[0]?.destination).toBe("A");
    expect(filterAndSortPlans(plans, { ...DEFAULT_FILTERS, q: "snacks" }, today)[0]?.destination).toBe("B");
  });
  it("combines type, max price and this weekend", () => {
    const plans = [p({ date: "2026-12-12", costPerPerson: 10 }), p({ date: "2026-12-12", costPerPerson: 30 }), p({ date: "2026-12-09" }), p({ date: "2026-12-13", planType: "errand" })];
    const r = filterAndSortPlans(plans, { ...DEFAULT_FILTERS, type: "day_trip", when: "weekend", maxPrice: "20" }, today);
    expect(r).toHaveLength(1);
    expect(r[0]?.costPerPerson).toBe(10);
  });
  it("puts interest matches first without hiding others, then sorts", () => {
    const r = filterAndSortPlans([p({ destination: "Cheap", costPerPerson: 2 }), p({ destination: "Match", costPerPerson: 50, matchesInterests: true })], { ...DEFAULT_FILTERS, sort: "cheapest" }, today);
    expect(r.map((x) => x.destination)).toEqual(["Match", "Cheap"]);
  });
  it("detects active filters and keeps price numeric", () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, sort: "newest" })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, maxPrice: "5" })).toBe(true);
    expect(sanitizePrice("$1a2.345")).toBe("12.34");
  });
  it("matches practise languages and interests", () => {
    expect(planMatchesInterests({ languageExchange: "Spanish ↔ English", description: null }, ["Spanish"], [])).toBe(true);
    expect(planMatchesInterests({ languageExchange: null, description: "Beach volleyball" }, [], ["Volleyball"])).toBe(true);
    expect(planMatchesInterests({ languageExchange: "French ↔ English", description: "museum" }, ["Spanish"], ["Hiking"])).toBe(false);
  });
});
