import { describe, expect, it } from "vitest";
import { createPlanSchema, isFutureDate, languagePair } from "@/lib/plan-form";

const now = new Date(2026, 11, 6, 10, 0);
const base = {
  destination: "Clearwater Beach", planType: "day_trip", date: "2026-12-12", departureTime: "09:00",
  estimatedReturn: "2026-12-12T18:00:00.000Z", capacity: 3, costPerPerson: 0, meetingPoint: "Vaughn Center",
  carType: "rental_car", languageA: "Spanish", languageB: "English",
};

describe("create plan rules", () => {
  it("date must be in the future", () => {
    expect(isFutureDate("2026-12-06", now)).toBe(false);
    expect(isFutureDate("2026-11-01", now)).toBe(false);
    expect(isFutureDate("2026-12-07", now)).toBe(true);
  });
  it("capacity is a whole number from 1 to 7", () => {
    expect(createPlanSchema.safeParse({ ...base, capacity: 0 }).success).toBe(false);
    expect(createPlanSchema.safeParse({ ...base, capacity: 8 }).success).toBe(false);
    expect(createPlanSchema.safeParse({ ...base, capacity: 2.5 }).success).toBe(false);
    expect(createPlanSchema.safeParse({ ...base, capacity: 7 }).success).toBe(true);
  });
  it("cost is $0 or more", () => {
    expect(createPlanSchema.safeParse({ ...base, costPerPerson: -1 }).success).toBe(false);
    expect(createPlanSchema.safeParse({ ...base, costPerPerson: 0 }).success).toBe(true);
  });
  it("estimated return is optional", () => {
    const { estimatedReturn: _drop, ...withoutReturn } = base;
    expect(createPlanSchema.safeParse(withoutReturn).success).toBe(true);
    expect(createPlanSchema.safeParse({ ...base, estimatedReturn: "" }).success).toBe(false);
  });
  it("language pair is saved as 'A ↔ B'", () => {
    expect(languagePair("Spanish", "English")).toBe("Spanish ↔ English");
  });
});
