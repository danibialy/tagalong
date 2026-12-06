import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createPlanSchema, languagePair } from "./plan-form";
import { canManagePlan } from "./plan-rules";

export type PlanDetails = {
  planId: string;
  title: string;
  destination: string;
  planType: "errand" | "day_trip" | "overnight";
  date: string;
  departureTime: string;
  estimatedReturn: string | null;
  capacity: number;
  seatsTaken: number;
  costPerPerson: number;
  meetingPoint: string;
  carType: "own_car" | "rental_car";
  languageExchange: string | null;
  description: string | null;
  link: string | null;
  status: "open" | "full" | "cancelled" | "removed";
  isOrganizer: boolean;
  organizer: { name: string; studentType: string | null };
};

const planIdInput = z.object({ planId: z.string().uuid() });

export const getPlanDetails = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => planIdInput.parse(input))
  .handler(async ({ data, context }): Promise<PlanDetails> => {
    const { data: plan, error } = await context.supabase
      .from("plans")
      .select("*")
      .eq("plan_id", data.planId)
      .maybeSingle();
    if (error) {
      console.error(error);
      throw new Error("Could not load this plan");
    }
    if (!plan) throw notFound();

    const [profileResult, acceptedResult] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("name, student_type")
        .eq("user_id", plan.user_id)
        .maybeSingle(),
      // Requests are private to their requester and organizer. Only the accepted count is returned.
      (await import("@/integrations/supabase/client.server")).supabaseAdmin
        .from("seat_requests")
        .select("request_id", { count: "exact", head: true })
        .eq("plan_id", plan.plan_id)
        .eq("status", "accepted"),
    ]);

    if (profileResult.error || acceptedResult.error) {
      console.error(profileResult.error ?? acceptedResult.error);
      throw new Error("Could not load this plan");
    }

    return {
      planId: plan.plan_id,
      title: plan.title,
      destination: plan.destination,
      planType: plan.plan_type,
      date: plan.date,
      departureTime: plan.departure_time,
      estimatedReturn: plan.estimated_return,
      capacity: plan.capacity,
      seatsTaken: acceptedResult.count ?? 0,
      costPerPerson: Number(plan.cost_per_person),
      meetingPoint: plan.meeting_point,
      carType: plan.car_type,
      languageExchange: plan.language_exchange?.trim() || null,
      description: plan.description,
      link: plan.accommodation_link,
      status: plan.status,
      isOrganizer: canManagePlan(plan.user_id, context.userId),
      organizer: {
        name: profileResult.data?.name || "UT student",
        studentType: profileResult.data?.student_type ?? null,
      },
    };
  });

export const updatePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ planId: z.string().uuid(), plan: createPlanSchema }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing, error: readError } = await context.supabase
      .from("plans")
      .select("user_id")
      .eq("plan_id", data.planId)
      .maybeSingle();
    if (readError || !existing || !canManagePlan(existing.user_id, context.userId)) {
      throw new Error("Only the organizer can edit this plan");
    }

    const plan = data.plan;
    const { data: updated, error } = await context.supabase
      .from("plans")
      .update({
        title: plan.destination,
        destination: plan.destination,
        plan_type: plan.planType,
        date: plan.date,
        departure_time: plan.departureTime,
        estimated_return: plan.estimatedReturn,
        capacity: plan.capacity,
        cost_per_person: plan.costPerPerson,
        meeting_point: plan.meetingPoint,
        car_type: plan.carType,
        language_exchange: languagePair(plan.languageA, plan.languageB),
        description: plan.description || null,
        accommodation_link: plan.link || null,
      })
      .eq("plan_id", data.planId)
      .eq("user_id", context.userId)
      .select("plan_id")
      .maybeSingle();
    if (error || !updated) {
      console.error(error);
      throw new Error("Could not save your plan");
    }
    return { planId: updated.plan_id };
  });

export const cancelPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => planIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing, error: readError } = await context.supabase
      .from("plans")
      .select("user_id")
      .eq("plan_id", data.planId)
      .maybeSingle();
    if (readError || !existing || !canManagePlan(existing.user_id, context.userId)) {
      throw new Error("Only the organizer can cancel this plan");
    }

    const { data: cancelled, error } = await context.supabase
      .from("plans")
      .update({ status: "cancelled" })
      .eq("plan_id", data.planId)
      .eq("user_id", context.userId)
      .select("plan_id")
      .maybeSingle();
    if (error || !cancelled) {
      console.error(error);
      throw new Error("Could not cancel your plan");
    }
    return { planId: cancelled.plan_id };
  });
