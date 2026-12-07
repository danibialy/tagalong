import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canSendChatMessage, compareChatActivity } from "./chat-rules";

const planIdInput = z.object({ planId: z.string().uuid() });
const chatPlanFields = "plan_id,destination,date,created_at,user_id";

export type ChatMessage = {
  messageId: string;
  body: string;
  createdAt: string;
  senderName: string;
  isMine: boolean;
};

export type PlanChat = {
  planId: string;
  destination: string;
  date: string;
  messages: ChatMessage[];
};

export type ChatListItem = {
  planId: string;
  destination: string;
  date: string;
  activityAt: string;
  lastMessage: { body: string; createdAt: string } | null;
};

function firstName(name: string | undefined): string {
  return name?.trim().split(/\s+/)[0] || "UT student";
}

export const getPlanChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => planIdInput.parse(input))
  .handler(async ({ data, context }): Promise<PlanChat> => {
    const [planResult, accessResult] = await Promise.all([
      context.supabase.from("plans").select("plan_id,destination,date").eq("plan_id", data.planId).maybeSingle(),
      context.supabase.rpc("is_chat_member", { _plan_id: data.planId, _user_id: context.userId }),
    ]);
    if (planResult.error || accessResult.error) {
      console.error(planResult.error ?? accessResult.error);
      throw new Error("Could not load this chat");
    }
    if (!planResult.data) throw notFound();
    if (!accessResult.data) throw new Error("You need an accepted seat to open this chat");

    const { data: messages, error: messagesError } = await context.supabase
      .from("messages")
      .select("message_id,user_id,body,created_at")
      .eq("plan_id", data.planId)
      .order("created_at", { ascending: true });
    if (messagesError) {
      console.error(messagesError);
      throw new Error("Could not load this chat");
    }

    const senderIds = [...new Set((messages ?? []).map((message) => message.user_id))];
    let profiles: { user_id: string; name: string }[] = [];
    if (senderIds.length) {
      const { data: profileRows, error: profilesError } = await context.supabase
        .from("profiles")
        .select("user_id,name")
        .in("user_id", senderIds);
      if (profilesError) {
        console.error(profilesError);
        throw new Error("Could not load this chat");
      }
      profiles = profileRows ?? [];
    }
    const names = new Map(profiles.map((profile) => [profile.user_id, firstName(profile.name)]));

    return {
      planId: planResult.data.plan_id,
      destination: planResult.data.destination,
      date: planResult.data.date,
      messages: (messages ?? []).map((message) => ({
        messageId: message.message_id,
        body: message.body,
        createdAt: message.created_at,
        senderName: names.get(message.user_id) ?? "UT student",
        isMine: message.user_id === context.userId,
      })),
    };
  });

export const sendPlanMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ planId: z.string().uuid(), body: z.string().max(2000) }).parse(input))
  .handler(async ({ data, context }) => {
    const body = data.body.trim();
    if (!canSendChatMessage(body)) throw new Error("Write a message first");

    const { data: canAccess, error: accessError } = await context.supabase.rpc("is_chat_member", {
      _plan_id: data.planId,
      _user_id: context.userId,
    });
    if (accessError) {
      console.error(accessError);
      throw new Error("Could not send your message");
    }
    if (!canAccess) throw new Error("You need an accepted seat to send messages");

    const { data: message, error } = await context.supabase
      .from("messages")
      .insert({ plan_id: data.planId, user_id: context.userId, body })
      .select("message_id")
      .single();
    if (error) {
      console.error(error);
      throw new Error("Could not send your message");
    }
    return { messageId: message.message_id };
  });

export const getMyChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ChatListItem[]> => {
    const [ownedResult, acceptedResult] = await Promise.all([
      context.supabase.from("plans").select(chatPlanFields).eq("user_id", context.userId),
      context.supabase.from("seat_requests").select("plan_id").eq("user_id", context.userId).eq("status", "accepted"),
    ]);
    if (ownedResult.error || acceptedResult.error) {
      console.error(ownedResult.error ?? acceptedResult.error);
      throw new Error("Could not load your chats");
    }

    const ownedPlans = ownedResult.data ?? [];
    const acceptedIds = [...new Set((acceptedResult.data ?? []).map((request) => request.plan_id))];
    let acceptedPlans: typeof ownedPlans = [];
    if (acceptedIds.length) {
      const { data, error } = await context.supabase.from("plans").select(chatPlanFields).in("plan_id", acceptedIds);
      if (error) {
        console.error(error);
        throw new Error("Could not load your chats");
      }
      acceptedPlans = data ?? [];
    }

    const plans = [...ownedPlans, ...acceptedPlans].filter(
      (plan, index, all) => all.findIndex((candidate) => candidate.plan_id === plan.plan_id) === index,
    );
    if (!plans.length) return [];

    const planIds = plans.map((plan) => plan.plan_id);
    const { data: messages, error: messagesError } = await context.supabase
      .from("messages")
      .select("plan_id,body,created_at")
      .in("plan_id", planIds)
      .order("created_at", { ascending: false });
    if (messagesError) {
      console.error(messagesError);
      throw new Error("Could not load your chats");
    }

    const latest = new Map<string, { body: string; createdAt: string }>();
    for (const message of messages ?? []) {
      if (!latest.has(message.plan_id)) {
        latest.set(message.plan_id, { body: message.body, createdAt: message.created_at });
      }
    }

    return plans
      .map((plan) => {
        const lastMessage = latest.get(plan.plan_id) ?? null;
        return {
          planId: plan.plan_id,
          destination: plan.destination,
          date: plan.date,
          lastMessage,
          activityAt: lastMessage?.createdAt ?? plan.created_at,
        };
      })
      .sort((a, b) => compareChatActivity(a.activityAt, b.activityAt));
  });
