import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createPlanSchema, languagePair } from "./plan-form";
import { canManagePlan } from "./plan-rules";
import type { DepositStatus } from "./deposit-rules";
import type { RequestStatus } from "./seat-request-rules";

export type SeatRequestDetails = {
  requestId: string;
  status: RequestStatus;
  waitlistPosition: number | null;
  promotedFromWaitlist: boolean;
  isConfirmed: boolean;
  name: string;
  photoUrl: string | null;
  studentType: string | null;
  carStatus: string | null;
  spoken: string[];
  practice: string[];
  interests: string[];
};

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
  myRequestStatus: RequestStatus | null;
  myWaitlistPosition: number | null;
  myPromotedFromWaitlist: boolean;
  myDepositStatus: DepositStatus | null;
  requests: SeatRequestDetails[];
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

    const [profileResult, acceptedResult, requestsResult] = await Promise.all([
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
      context.supabase.from("seat_requests").select("request_id, user_id, status, created_at, waitlist_position, promoted_from_waitlist").eq("plan_id", plan.plan_id).order("created_at", { ascending: true }),
    ]);

    if (profileResult.error || acceptedResult.error || requestsResult.error) {
      console.error(profileResult.error ?? acceptedResult.error);
      throw new Error("Could not load this plan");
    }

    const isOrganizer = canManagePlan(plan.user_id, context.userId);
    const visibleRequests = requestsResult.data ?? [];
    const depositStatuses = new Map<string, DepositStatus>();
    const requestIds = visibleRequests.map((request) => request.request_id);
    if (requestIds.length) {
      const { data: deposits, error: depositsError } = await context.supabase
        .from("deposits")
        .select("request_id,status")
        .in("request_id", requestIds);
      if (depositsError) {
        console.error(depositsError);
        throw new Error("Could not load this plan");
      }
      for (const deposit of deposits ?? []) depositStatuses.set(deposit.request_id, deposit.status);
    }
    const requests: SeatRequestDetails[] = [];
    if (isOrganizer && visibleRequests.length) {
      const ids = visibleRequests.map((r) => r.user_id);
      const [profiles, languages, interests] = await Promise.all([
        context.supabase.from("profiles").select("user_id,name,photo_url,student_type,car_status").in("user_id", ids),
        context.supabase.from("user_languages").select("user_id,language,type").in("user_id", ids),
        context.supabase.from("user_interests").select("user_id, interests(name)").in("user_id", ids),
      ]);
      if (profiles.error || languages.error || interests.error) throw new Error("Could not load seat requests");
      await Promise.all(visibleRequests.map(async (r) => {
        const profile = profiles.data?.find((p) => p.user_id === r.user_id);
        let photoUrl: string | null = null;
        // Stored avatar paths must stay inside the student's private folder.
        if (profile?.photo_url?.startsWith(`${r.user_id}/`)) {
          const signed = await context.supabase.storage.from("avatars").createSignedUrl(profile.photo_url, 600);
          photoUrl = signed.data?.signedUrl ?? null;
        }
        return { requestId: r.request_id, status: r.status, waitlistPosition: r.waitlist_position, promotedFromWaitlist: r.promoted_from_waitlist, isConfirmed: depositStatuses.get(r.request_id) === "succeeded", name: profile?.name || "UT student", photoUrl,
          studentType: profile?.student_type ?? null, carStatus: profile?.car_status ?? null,
          spoken: languages.data?.filter((l) => l.user_id === r.user_id && l.type === "speaks").map((l) => l.language) ?? [],
          practice: languages.data?.filter((l) => l.user_id === r.user_id && l.type === "wants_to_practice").map((l) => l.language) ?? [],
          interests: interests.data?.filter((i) => i.user_id === r.user_id).flatMap((i) => i.interests ? [i.interests.name] : []) ?? [],
        };
      })).then((rows) => requests.push(...rows));
    }

    const myRequest = visibleRequests.find((request) => request.user_id === context.userId);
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
      isOrganizer,
      myRequestStatus: myRequest?.status ?? null,
      myWaitlistPosition: myRequest?.status === "waitlisted" ? myRequest.waitlist_position : null,
      myPromotedFromWaitlist: (myRequest?.status === "accepted" || myRequest?.status === "pending") && myRequest.promoted_from_waitlist,
      myDepositStatus: myRequest ? depositStatuses.get(myRequest.request_id) ?? null : null,
      requests,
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
        estimated_return: plan.estimatedReturn ?? null,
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
