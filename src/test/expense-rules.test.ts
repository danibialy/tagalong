import { describe, expect, it } from "vitest";
import { isValidAmount, sanitizeAmount, settleExpenses } from "@/lib/expense-rules";

const members = [{ userId: "org", isOrganizer: true }, { userId: "a", isOrganizer: false }, { userId: "b", isOrganizer: false }];

describe("settleExpenses", () => {
  it("splits the total equally among organizer and confirmed participants", () => {
    const r = settleExpenses(members, [{ userId: "org", amount: 60 }]);
    expect(r.total).toBe(60);
    expect(r.share).toBe(20);
  });
  it("subtracts each $5 deposit from what participants owe the organizer", () => {
    const r = settleExpenses(members, [{ userId: "org", amount: 60 }]);
    expect(r.transfers).toEqual([{ from: "a", to: "org", amount: 15 }, { from: "b", to: "org", amount: 15 }]);
  });
  it("lets the organizer owe a participant who paid more", () => {
    const r = settleExpenses(members, [{ userId: "a", amount: 30 }]);
    // share 10: a +20 +5 = 25 owed to a; b owes 10-5 = 5; organizer owes 10+10 = 20
    expect(r.transfers).toEqual([{ from: "org", to: "a", amount: 20 }, { from: "b", to: "a", amount: 5 }]);
  });
});

describe("amount input", () => {
  it("keeps numbers only and requires more than $0", () => {
    expect(sanitizeAmount("a1b2.345")).toBe("12.34");
    expect(isValidAmount("0")).toBe(false);
    expect(isValidAmount("0.50")).toBe(true);
  });
});
