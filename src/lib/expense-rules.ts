import { DEPOSIT_AMOUNT } from "./deposit-rules";

export const EXPENSE_CATEGORIES = ["gas", "tolls", "parking", "rental", "accommodation", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  gas: "Fuel", tolls: "Tolls", parking: "Parking", rental: "Car rental", accommodation: "Accommodation", other: "Other",
};

const cents = (n: number) => Math.round(n * 100);

/** Digits and one decimal point with up to 2 decimals. */
export function sanitizeAmount(v: string): string {
  const cleaned = v.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
}
export const isValidAmount = (v: string) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0;

export type Member = { userId: string; isOrganizer: boolean };
export type Transfer = { from: string; to: string; amount: number };

/**
 * Equal split among organizer + confirmed participants. Each participant's $5 deposit,
 * already received by the organizer, counts as paid to the organizer.
 */
export function settleExpenses(members: Member[], expenses: { userId: string; amount: number }[]) {
  const totalC = expenses.reduce((s, e) => s + cents(e.amount), 0);
  const shareC = members.length ? Math.round(totalC / members.length) : 0;
  const organizer = members.find((m) => m.isOrganizer)?.userId;
  const net = new Map<string, number>(members.map((m) => [m.userId, -shareC]));
  for (const e of expenses) if (net.has(e.userId)) net.set(e.userId, net.get(e.userId)! + cents(e.amount));
  if (organizer) for (const m of members) if (!m.isOrganizer) {
    net.set(m.userId, net.get(m.userId)! + DEPOSIT_AMOUNT * 100);
    net.set(organizer, net.get(organizer)! - DEPOSIT_AMOUNT * 100);
  }
  const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  // Organizer first among creditors so deposits settle against what students owe them.
  const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, v })).sort((a, b) => Number(b.id === organizer) - Number(a.id === organizer));
  const transfers: Transfer[] = [];
  for (const d of debtors) for (const c of creditors) {
    const x = Math.min(d.v, c.v);
    if (x <= 0) continue;
    transfers.push({ from: d.id, to: c.id, amount: x / 100 });
    d.v -= x; c.v -= x;
  }
  return { total: totalC / 100, share: shareC / 100, transfers: transfers.filter((t) => t.amount >= 0.01) };
}
