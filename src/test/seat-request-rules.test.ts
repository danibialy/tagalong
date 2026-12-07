import { describe, expect, it } from "vitest";
import { canJoinWaitlist, canLeaveRequest, canLeaveWaitlist, canRequestSeat } from "@/lib/seat-request-rules";
import { seatsLeft } from "@/lib/plan-format";

const now = Date.parse("2026-12-06T12:00:00Z");
const request = (owner = false, status = "open", date = "2026-12-07", current: Parameters<typeof canRequestSeat>[4] = null) => canRequestSeat(owner, status, date, "09:00:00", current, now);
describe("seat request rules", () => {
  it("allows a student to request another student's open future plan", () => expect(request()).toBe(true));
  it("blocks own-plan requests", () => expect(request(true)).toBe(false));
  it("blocks cancelled plans", () => expect(request(false, "cancelled")).toBe(false));
  it("blocks full plans", () => expect(request(false, "full")).toBe(false));
  it("blocks past plans", () => expect(request(false, "open", "2026-12-05")).toBe(false));
  it("blocks duplicate pending and accepted requests", () => {
    expect(request(false, "open", "2026-12-07", "pending")).toBe(false);
    expect(request(false, "open", "2026-12-07", "accepted")).toBe(false);
  });
  it("allows requesting again after cancellation or decline", () => {
    expect(request(false, "open", "2026-12-07", "cancelled")).toBe(true);
    expect(request(false, "open", "2026-12-07", "declined")).toBe(true);
  });
  it("allows leaving pending and accepted requests only", () => {
    expect(canLeaveRequest("pending")).toBe(true);
    expect(canLeaveRequest("accepted")).toBe(true);
    expect(canLeaveRequest("declined")).toBe(false);
    expect(canLeaveRequest("cancelled")).toBe(false);
  });
  it("subtracts accepted requests from capacity", () => {
    expect(seatsLeft(4, 2)).toBe(2);
    expect(seatsLeft(4, 4)).toBe(0);
    expect(seatsLeft(4, 3)).toBe(1);
  });
  it("allows joining the waitlist only on another student's full future plan, once", () => {
    const w = (owner: boolean, status: string, current: Parameters<typeof canJoinWaitlist>[4] = null, date = "2026-12-07") => canJoinWaitlist(owner, status, date, "09:00:00", current, now);
    expect(w(false, "full")).toBe(true);
    expect(w(true, "full")).toBe(false);
    expect(w(false, "open")).toBe(false);
    expect(w(false, "full", "waitlisted")).toBe(false);
    expect(w(false, "full", "accepted")).toBe(false);
    expect(w(false, "full", null, "2026-12-05")).toBe(false);
    expect(canLeaveWaitlist("waitlisted")).toBe(true);
    expect(canLeaveWaitlist("pending")).toBe(false);
  });
});
