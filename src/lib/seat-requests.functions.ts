import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const manageSeatRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    planId: z.string().uuid(),
    action: z.enum(["request", "leave", "accept", "decline", "waitlist", "leave_waitlist"]),
    requestId: z.string().uuid().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: requestId, error } = await context.supabase.rpc("manage_seat_request", {
      _plan_id: data.planId,
      _action: data.action,
      ...(data.requestId ? { _request_id: data.requestId } : {}),
    });
    if (error) {
      const safeMessages = ["No seats left", "This plan is not open", "This plan has already departed", "You already have a request for this plan", "This plan is no longer available", "This request is no longer available", "Only full plans have a waitlist", "You cannot join the waitlist of your own plan"];
      throw new Error(safeMessages.includes(error.message) ? error.message : "Could not update this request. Please try again.");
    }
    return { requestId };
  });