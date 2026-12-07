export type JoinedRequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "waitlisted";

/** Label shown on a joined plan; a seat is confirmed only by a succeeded deposit. */
export function joinedStatusLabel(status: JoinedRequestStatus, depositStatus: string | null): string {
  if (status === "accepted" && depositStatus === "succeeded") return "Seat confirmed";
  const labels: Record<JoinedRequestStatus, string> = {
    pending: "Pending", accepted: "Accepted", declined: "Declined", cancelled: "Cancelled", waitlisted: "Waitlisted",
  };
  return labels[status];
}

export function splitUpcomingAndPast<T extends { date: string; departureTime: string }>(items: T[], today: string) {
  const byTime = (a: T, b: T) => (a.date + a.departureTime).localeCompare(b.date + b.departureTime);
  return {
    upcoming: items.filter((i) => i.date >= today).sort(byTime),
    past: items.filter((i) => i.date < today).sort((a, b) => byTime(b, a)),
  };
}

export const STUDENT_TYPE_LABEL: Record<string, string> = { international: "International", local: "Local" };
export const CAR_STATUS_LABEL: Record<string, string> = { own_car: "Have a car", can_rent: "Can rent one", no_car: "No car" };
export const LEVEL_LABEL: Record<string, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", native: "Native" };
