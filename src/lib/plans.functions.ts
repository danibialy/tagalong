import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HOME_PLAN_STATUSES } from "./plan-rules";

export type HomePlan = {
  planId: string;
  title: string;
  destination: string;
  planType: string;
  date: string;
  departureTime: string;
  estimatedReturn: string | null;
  capacity: number;
  seatsTaken: number;
  costPerPerson: number;
  meetingPoint: string;
  languageExchange: string | null;
  organizer: { name: string; studentType: string | null };
};

export type MyProfile = { name: string; email: string };

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyProfile> => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("name, email")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      console.error(error);
      throw new Error("Could not load your profile");
    }
    return { name: data?.name ?? "", email: data?.email ?? "" };
  });

// Signed-in only: plans and profiles are read as the student (RLS). Accepted-seat counts use the
// server client because seat requests are private to requester/organizer; only counts are returned.
export const getHomePlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HomePlan[]> => {
  const supabase = context.supabase;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const today = new Date().toISOString().slice(0, 10);

  const { data: plans, error } = await supabase
    .from("plans")
    .select("*")
    .in("status", [...HOME_PLAN_STATUSES])
    .gte("date", today)
    .order("date", { ascending: true })
    .order("departure_time", { ascending: true })
    .limit(50);
  if (error) {
    console.error(error);
    throw new Error("Could not load plans");
  }
  if (!plans || plans.length === 0) return [];

  const planIds = plans.map((p) => p.plan_id);
  const organizerIds = [...new Set(plans.map((p) => p.user_id))];

  const [requests, profiles] = await Promise.all([
    supabaseAdmin.from("seat_requests").select("plan_id").in("plan_id", planIds).eq("status", "accepted"),
    supabase.from("profiles").select("user_id, name, student_type").in("user_id", organizerIds),
  ]);

  const taken = new Map<string, number>();
  for (const r of requests.data ?? []) taken.set(r.plan_id, (taken.get(r.plan_id) ?? 0) + 1);

  return plans.map((p) => {
    const prof = profiles.data?.find((x) => x.user_id === p.user_id);
    return {
      planId: p.plan_id,
      title: p.title,
      destination: p.destination,
      planType: p.plan_type,
      date: p.date,
      departureTime: p.departure_time,
      estimatedReturn: p.estimated_return,
      capacity: p.capacity,
      seatsTaken: taken.get(p.plan_id) ?? 0,
      costPerPerson: Number(p.cost_per_person),
      meetingPoint: p.meeting_point,
      languageExchange: p.language_exchange?.trim() || null,
      organizer: { name: prof?.name || "UT student", studentType: prof?.student_type ?? null },
    };
  });
});
