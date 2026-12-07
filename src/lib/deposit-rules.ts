export const DEPOSIT_AMOUNT = 5;
export const SERVICE_FEE = 1;
export const DEPOSIT_TOTAL_CENTS = 600;

export type DepositStatus = "pending" | "succeeded" | "failed" | "refunded";

export function canPayDeposit(
  isOrganizer: boolean,
  requestStatus: string | null,
  depositStatus: DepositStatus | null,
  planStatus: string,
): boolean {
  return !isOrganizer
    && requestStatus === "accepted"
    && depositStatus !== "succeeded"
    && depositStatus !== "refunded"
    && planStatus !== "cancelled"
    && planStatus !== "removed";
}

export function isVerifiedPaidSession(paymentStatus: string | null, amountTotal: number | null, currency: string | null): boolean {
  return (paymentStatus === "paid" || paymentStatus === "no_payment_required")
    && amountTotal === DEPOSIT_TOTAL_CENTS
    && currency?.toLowerCase() === "usd";
}
