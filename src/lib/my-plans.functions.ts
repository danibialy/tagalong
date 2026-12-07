import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { JoinedRequestStatus } from "./my-plans-rules";

export type MyPlanItem = {
  planId: string;
  destination: string;
  planType: string;
  date: string;
  departureTime: string;
  meetingPoint: string;
  status: string;
  requestStatus: JoinedRequestStatus | null;
  depositStatus: string | null;
};

// Only plan fields and the student's own request/deposit are returned; no other students' details.
export const getMyPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ organizing: MyPlanItem[]; joined: MyPlanItem[]; saved: MyPlanItem[] }> => {
    const { supabase, userId } = context;
    const cols = "plan_id,destination,plan_type,date,departure_time,meeting_point,status";
    const [own, reqs, saves] = await Promise.all([
      supabase.from("plans").select(cols).eq("user_id", userId).neq("status", "removed"),
      supabase.from("seat_requests").select("request_id,plan_id,status").eq("user_id", userId).neq("status", "cancelled"),
      supabase.from("saved_plans").select("plan_id").eq("user_id", userId),
    ]);
    if (own.error || reqs.error || saves.error) {
      console.error(own.error ?? reqs.error ?? saves.error);
      throw new Error("Could not load your plans");
    }
    const requests = reqs.data ?? [];
    const planIds = requests.map((r) => r.plan_id);
    const requestIds = requests.map((r) => r.request_id);
    const savedIds = (saves.data ?? []).map((s) => s.plan_id);
    const [joinedPlans, deposits, savedPlans] = await Promise.all([
      planIds.length ? supabase.from("plans").select(cols).in("plan_id", planIds).neq("status", "removed") : Promise.resolve({ data: [], error: null }),
      requestIds.length ? supabase.from("deposits").select("request_id,status").in("request_id", requestIds) : Promise.resolve({ data: [], error: null }),
      // Server client so removed plans (hidden by RLS) still show as "No longer available"; ids come from the caller's own saves and only plan fields are returned.
      savedIds.length ? (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("plans").select(cols).in("plan_id", savedIds) : Promise.resolve({ data: [], error: null }),
    ]);
    if (joinedPlans.error || deposits.error) {
      console.error(joinedPlans.error ?? deposits.error);
      throw new Error("Could not load your plans");
    }
    type Row = { plan_id: string; destination: string; plan_type: string; date: string; departure_time: string; meeting_point: string; status: string };
    const map = (p: Row, requestStatus: JoinedRequestStatus | null, depositStatus: string | null): MyPlanItem => ({
      planId: p.plan_id, destination: p.destination, planType: p.plan_type, date: p.date,
      departureTime: p.departure_time, meetingPoint: p.meeting_point, status: p.status, requestStatus, depositStatus,
    });
    const joined = ((joinedPlans.data ?? []) as Row[]).flatMap((p) => {
      const r = requests.find((x) => x.plan_id === p.plan_id);
      if (!r) return [];
      const d = (deposits.data ?? []).find((x) => x.request_id === r.request_id);
      return [map(p, r.status, d?.status ?? null)];
    });
    const saved = ((savedPlans.data ?? []) as Row[]).map((p) => map(p, null, null));
    return { saved, organizing: ((own.data ?? []) as Row[]).map((p) => map(p, null, null)), joined };
  });
