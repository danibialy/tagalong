export const PLAN_TYPE_LABEL: Record<string, string> = {
  errand: "Errand",
  day_trip: "Day trip",
  overnight: "Overnight trip",
};

/** "2026-11-14" -> "Fri 14 Nov" (calendar date, no time zone shift). */
export function formatPlanDate(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  const weekday = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const month = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  return `${weekday} ${d.getUTCDate()} ${month}`;
}

/** "16:00:00" -> "4:00 PM" */
export function formatTime(time: string): string {
  const [hStr = "0", mStr = "00"] = time.split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

const TZ = "America/New_York";

/** Return: "~6:00 PM" when back the same day, otherwise the return day ("Sun 16 Nov"). */
export function formatReturn(estimatedReturn: string, planDate: string): string {
  const d = new Date(estimatedReturn);
  const localDate = d.toLocaleDateString("en-CA", { timeZone: TZ });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });
  return localDate === planDate ? `~${time}` : formatPlanDate(localDate);
}

export function formatReturnDateTime(estimatedReturn: string, planDate: string): string {
  const d = new Date(estimatedReturn);
  const localDate = d.toLocaleDateString("en-CA", { timeZone: TZ });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });
  return localDate === planDate ? `~${time}` : `${formatPlanDate(localDate)} · ~${time}`;
}

export function seatsLeft(capacity: number, taken: number): number {
  return Math.max(0, capacity - taken);
}

export function formatCost(cost: number): string {
  return Number.isInteger(cost) ? `$${cost}` : `$${cost.toFixed(2)}`;
}
