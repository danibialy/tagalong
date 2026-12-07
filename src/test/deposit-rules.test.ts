import { describe, expect, it } from "vitest";

import { canPayDeposit, isVerifiedPaidSession } from "@/lib/deposit-rules";

describe("seat deposit rules", () => {
  it("allows only a non-organizer with an accepted request to pay", () => {
    expect(canPayDeposit(false, "accepted", null, "full")).toBe(true);
    expect(canPayDeposit(true, "accepted", null, "full")).toBe(false);
    expect(canPayDeposit(false, "pending", null, "open")).toBe(false);
    expect(canPayDeposit(false, "cancelled", null, "open")).toBe(false);
  });

  it("allows retry after failure but never another payment after success or refund", () => {
    expect(canPayDeposit(false, "accepted", "failed", "full")).toBe(true);
    expect(canPayDeposit(false, "accepted", "pending", "full")).toBe(true);
    expect(canPayDeposit(false, "accepted", "succeeded", "full")).toBe(false);
    expect(canPayDeposit(false, "accepted", "refunded", "cancelled")).toBe(false);
  });

  it("blocks payment for cancelled or removed plans", () => {
    expect(canPayDeposit(false, "accepted", null, "cancelled")).toBe(false);
    expect(canPayDeposit(false, "accepted", null, "removed")).toBe(false);
  });

  it("accepts only Stripe-verified payment for exactly $6 USD", () => {
    expect(isVerifiedPaidSession("paid", 600, "usd")).toBe(true);
    expect(isVerifiedPaidSession("unpaid", 600, "usd")).toBe(false);
    expect(isVerifiedPaidSession("paid", 500, "usd")).toBe(false);
    expect(isVerifiedPaidSession("paid", 600, "eur")).toBe(false);
  });
});
