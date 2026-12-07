import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// RLS limits reads/writes to the caller's own saves and blocks saving one's own plan.
export const getMySavedPlanIds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<string[]> => {
    const { data, error } = await context.supabase.from("saved_plans").select("plan_id").eq("user_id", context.userId);
    if (error) { console.error(error); throw new Error("Could not load saved plans"); }
    return (data ?? []).map((r) => r.plan_id);
  });

export const toggleSavedPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { planId: string; save: boolean }) => {
    if (typeof d?.planId !== "string" || !/^[0-9a-f-]{36}$/i.test(d.planId) || typeof d.save !== "boolean") throw new Error("Invalid input");
    return d;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const res = data.save
      ? await supabase.from("saved_plans").upsert({ user_id: userId, plan_id: data.planId }, { onConflict: "user_id,plan_id", ignoreDuplicates: true })
      : await supabase.from("saved_plans").delete().eq("user_id", userId).eq("plan_id", data.planId);
    if (res.error) { console.error(res.error); throw new Error("Could not update saved plan"); }
    return { saved: data.save };
  });
