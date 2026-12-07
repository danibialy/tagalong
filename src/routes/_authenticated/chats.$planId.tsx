import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, Calendar, Send } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatMessageTime } from "@/lib/chat-format";
import { canSendChatMessage } from "@/lib/chat-rules";
import { getPlanChat, sendPlanMessage } from "@/lib/chats.functions";
import { formatPlanDate } from "@/lib/plan-format";

const chatQuery = (planId: string) =>
  queryOptions({
    queryKey: ["chat", planId],
    queryFn: () => getPlanChat({ data: { planId } }),
    refetchInterval: 5000,
  });

export const Route = createFileRoute("/_authenticated/chats/$planId")({
  head: () => ({
    meta: [
      { title: "Group chat — Tagalong" },
      { name: "description", content: "Coordinate your Tagalong plan with its organizer and accepted participants." },
      { property: "og:title", content: "Group chat — Tagalong" },
      { property: "og:description", content: "Coordinate your Tagalong plan with its organizer and accepted participants." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(chatQuery(params.planId)),
  component: ChatPage,
  errorComponent: () => (
    <main className="mx-auto max-w-md p-6">
      <p role="alert" className="flex items-start gap-2 rounded-2xl border border-destructive bg-card p-5 text-lg text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        This chat is only for the organizer and accepted participants.
      </p>
      <Link to="/chats" className="mt-5 flex min-h-12 items-center justify-center rounded-2xl bg-cta font-semibold text-cta-foreground">Back to Chats</Link>
    </main>
  ),
  notFoundComponent: () => (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold text-primary">Chat not found</h1>
      <Link to="/chats" className="mt-5 flex min-h-12 items-center justify-center rounded-2xl bg-cta font-semibold text-cta-foreground">Back to Chats</Link>
    </main>
  ),
});

function ChatPage() {
  const { planId } = Route.useParams();
  const { data: chat } = useSuspenseQuery(chatQuery(planId));
  const queryClient = useQueryClient();
  const sendMessage = useServerFn(sendPlanMessage);
  const [body, setBody] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const channel = supabase
      .channel(`plan-chat-${planId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `plan_id=eq.${planId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["chat", planId] });
          queryClient.invalidateQueries({ queryKey: ["chats"] });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") queryClient.invalidateQueries({ queryKey: ["chat", planId] });
      });
    return () => {
      supabase.removeChannel(channel);
    };
  }, [planId, queryClient]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [chat.messages.length]);

  const mutation = useMutation({
    mutationFn: sendMessage,
    onSuccess: async () => {
      setBody("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["chat", planId] }),
        queryClient.invalidateQueries({ queryKey: ["chats"] }),
      ]);
    },
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSendChatMessage(body) || mutation.isPending) return;
    mutation.mutate({ data: { planId, body } });
  };

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="bg-primary px-4 pb-4 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <Link to="/chats" aria-label="Back to Chats" className="grid size-11 place-items-center rounded-full">
            <ArrowLeft className="size-7" aria-hidden="true" />
          </Link>
          <h1 className="text-2xl font-semibold">Group chat</h1>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 pt-4">
        <Link
          to="/plans/$planId"
          params={{ planId }}
          className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3"
        >
          <Calendar className="size-6 shrink-0 text-highlight-foreground" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block truncate text-xl font-bold text-primary">{chat.destination}</span>
            <span className="block text-base text-muted-foreground">{formatPlanDate(chat.date)}</span>
          </span>
        </Link>

        {chat.messages.length === 0 ? (
          <p className="px-4 py-10 text-center text-lg text-muted-foreground">No messages yet. Say hi to your group!</p>
        ) : (
          <ul aria-label="Messages" className="mt-5 space-y-4">
            {chat.messages.map((message) => (
              <li key={message.messageId} className={`flex ${message.isMine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.isMine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-chat-bubble text-foreground"}`}>
                  <p className={`text-base font-semibold ${message.isMine ? "text-primary-foreground" : "text-primary"}`}>
                    {message.isMine ? "You" : message.senderName}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-lg">{message.body}</p>
                  <p className={`mt-1 text-right text-base ${message.isMine ? "text-primary-foreground" : "text-muted-foreground"}`}>
                    {formatMessageTime(message.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div ref={endRef} aria-hidden="true" />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <form onSubmit={submit} className="mx-auto max-w-md">
          {mutation.isError && (
            <p role="alert" className="mb-2 flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
              We couldn't send your message. Please try again.
            </p>
          )}
          <div className="flex items-center gap-2">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Message</span>
              <input
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={2000}
                placeholder="Write a message…"
                className="min-h-14 w-full rounded-2xl border border-border bg-card px-4 text-lg outline-hidden placeholder:text-muted-foreground"
              />
            </label>
            <button
              type="submit"
              disabled={!canSendChatMessage(body) || mutation.isPending}
              className="flex min-h-14 min-w-24 items-center justify-center gap-2 rounded-2xl bg-cta px-4 text-lg font-semibold text-cta-foreground disabled:bg-disabled disabled:text-disabled-foreground"
            >
              <Send className="size-5" aria-hidden="true" />
              {mutation.isPending ? "Sending" : "Send"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
