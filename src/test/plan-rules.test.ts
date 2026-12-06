import { describe, expect, it } from "vitest";

import { canManagePlan, isHomePlanStatus } from "@/lib/plan-rules";

describe("plan permissions and visibility", () => {
  it("only the organizer can edit or cancel a plan", () => {
    expect(canManagePlan("organizer-id", "organizer-id")).toBe(true);
    expect(canManagePlan("organizer-id", "another-student-id")).toBe(false);
  });

  it("cancelled plans never appear on Home", () => {
    expect(isHomePlanStatus("cancelled")).toBe(false);
    expect(isHomePlanStatus("removed")).toBe(false);
    expect(isHomePlanStatus("open")).toBe(true);
    expect(isHomePlanStatus("full")).toBe(true);
  });
});
