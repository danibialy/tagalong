export type RequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "waitlisted";

function departureMs(date: string, departureTime: string) {
  const utc = new Date(`${date}T${departureTime}Z`);
  const localHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(utc));
  return utc.getTime() + ((utc.getUTCHours() - localHour + 24) % 24) * 3600000;
}

export function canJoinWaitlist(isOrganizer: boolean, planStatus: string, date: string, departureTime: string, requestStatus: RequestStatus | null, now = Date.now()) {
  return !isOrganizer && planStatus === "full" && departureMs(date, departureTime) > now && (requestStatus === null || requestStatus === "declined" || requestStatus === "cancelled");
}

export function canLeaveWaitlist(status: RequestStatus | null) {
  return status === "waitlisted";
}

export function canRequestSeat(isOrganizer: boolean, planStatus: string, date: string, departureTime: string, requestStatus: RequestStatus | null, now = Date.now()) {
  // Tampa is on Eastern time; calculate the date's offset using the built-in timezone formatter.
  const utc = new Date(`${date}T${departureTime}Z`);
  const localHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(utc));
  const offset = ((utc.getUTCHours() - localHour + 24) % 24) * 3600000;
  const departure = utc.getTime() + offset;
  return !isOrganizer && planStatus === "open" && departure > now && (requestStatus === null || requestStatus === "declined" || requestStatus === "cancelled");
}

export function canLeaveRequest(status: RequestStatus | null) {
  return status === "pending" || status === "accepted";
}