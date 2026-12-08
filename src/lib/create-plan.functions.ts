import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createPlanSchema, languagePair } from "./plan-form";

export const createPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createPlanSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("plans")
      .insert({
        user_id: context.userId,
        title: data.destination,
        destination: data.destination,
        plan_type: data.planType,
        date: data.date,
        departure_time: data.departureTime,
        estimated_return: data.estimatedReturn ?? null,
        capacity: data.capacity,
        cost_per_person: data.costPerPerson,
        meeting_point: data.meetingPoint,
        car_type: data.carType,
        language_exchange: languagePair(data.languageA, data.languageB),
        description: data.description || null,
        accommodation_link: data.link || null,
        status: "open",
      })
      .select("plan_id")
      .single();
    if (error) {
      console.error(error);
      throw new Error("Could not publish your plan");
    }
    return { planId: row.plan_id };
  });
