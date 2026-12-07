import { describe, expect, it } from "vitest";
import { joinedStatusLabel, splitUpcomingAndPast } from "@/lib/my-plans-rules";

describe("my plans", () => {
  it("shows Seat confirmed only after a succeeded deposit", () => {
    expect(joinedStatusLabel("accepted", "succeeded")).toBe("Seat confirmed");
    expect(joinedStatusLabel("accepted", "failed")).toBe("Accepted");
    expect(joinedStatusLabel("accepted", null)).toBe("Accepted");
    expect(joinedStatusLabel("pending", null)).toBe("Pending");
    expect(joinedStatusLabel("waitlisted", null)).toBe("Waitlisted");
    expect(joinedStatusLabel("declined", null)).toBe("Declined");
  });
  it("puts past plans in their own group", () => {
    const r = splitUpcomingAndPast([{ date: "2026-12-01", departureTime: "09:00" }, { date: "2026-12-07", departureTime: "09:00" }], "2026-12-07");
    expect(r.upcoming).toHaveLength(1);
    expect(r.past[0]?.date).toBe("2026-12-01");
  });
});
