import { createServerFn } from "@tanstack/react-start";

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
  languageExchange: { speaks: string; practices: string } | null;
  organizer: { name: string; studentType: string | null };
};

// Temporary: sign-in isn't built yet, so this reads open plans with the server client and
// returns only card fields (no emails or ids of people). Move behind sign-in once auth exists.
export const getHomePlans = createServerFn({ method: "GET" }).handler(async (): Promise<HomePlan[]> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const today = new Date().toISOString().slice(0, 10);

  const { data: plans, error } = await supabaseAdmin
    .from("plans")
    .select("*")
    .in("status", ["open", "full"])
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

  const [requests, profiles, languages] = await Promise.all([
    supabaseAdmin.from("seat_requests").select("plan_id").in("plan_id", planIds).eq("status", "accepted"),
    supabaseAdmin.from("profiles").select("user_id, name, student_type").in("user_id", organizerIds),
    supabaseAdmin.from("user_languages").select("user_id, language, type, level").in("user_id", organizerIds),
  ]);

  const taken = new Map<string, number>();
  for (const r of requests.data ?? []) taken.set(r.plan_id, (taken.get(r.plan_id) ?? 0) + 1);

  return plans.map((p) => {
    const prof = profiles.data?.find((x) => x.user_id === p.user_id);
    const langs = (languages.data ?? []).filter((l) => l.user_id === p.user_id);
    const speaks = langs.find((l) => l.type === "speaks" && l.level === "native") ?? langs.find((l) => l.type === "speaks");
    const practices = langs.find((l) => l.type === "wants_to_practice");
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
      languageExchange:
        p.language_exchange && speaks && practices ? { speaks: speaks.language, practices: practices.language } : null,
      organizer: { name: prof?.name || "UT student", studentType: prof?.student_type ?? null },
    };
  });
});
