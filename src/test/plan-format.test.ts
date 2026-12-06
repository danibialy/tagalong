import { describe, expect, it } from "vitest";
import { formatPlanDate, formatTime, seatsLeft } from "@/lib/plan-format";

describe("plan card formatting", () => {
  it("shows seats left as capacity minus taken seats, never below zero", () => {
    expect(seatsLeft(4, 1)).toBe(3);
    expect(seatsLeft(4, 5)).toBe(0);
  });
  it("formats the departure time", () => {
    expect(formatTime("16:00:00")).toBe("4:00 PM");
    expect(formatTime("00:30:00")).toBe("12:30 AM");
  });
  it("formats the plan date", () => {
    expect(formatPlanDate("2026-11-13")).toBe("Fri 13 Nov");
  });
});
