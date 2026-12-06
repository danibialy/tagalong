export const HOME_PLAN_STATUSES = ["open", "full"] as const;

export function canManagePlan(planUserId: string, signedInUserId: string): boolean {
  return planUserId === signedInUserId;
}

export function isHomePlanStatus(status: string): boolean {
  return status === "open" || status === "full";
}
