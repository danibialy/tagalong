import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, MessageSquare } from "lucide-react";

import { BottomNav } from "@/components/BottomNav";
import { supabase } from "@/integrations/supabase/client";
import { formatChatListTime } from "@/lib/chat-format";
import { getMyChats } from "@/lib/chats.functions";
import { formatPlanDate } from "@/lib/plan-format";

const chatsQuery = queryOptions({ queryKey: ["chats"], queryFn: () => getMyChats() });

export const Route = createFileRoute("/_authenticated/chats/")({
  head: () => ({
    meta: [
      { title: "Chats — Tagalong" },
      { name: "description", content: "Group chats for your Tagalong plans." },
      { property: "og:title", content: "Chats — Tagalong" },
      { property: "og:description", content: "Group chats for your Tagalong plans." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(chatsQuery),
  component: ChatsPage,
  errorComponent: () => <p role="alert" className="p-6 text-destructive">We couldn't load your chats. Please try again.</p>,
});

function ChatsPage() {
  const { data: chats } = useSuspenseQuery(chatsQuery);
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel(`chat-list-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        queryClient.invalidateQueries({ queryKey: ["chats"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <h1 className="mx-auto max-w-md text-[1.75rem] font-bold leading-tight tracking-tight">Chats</h1>
      </header>
      <main className="mx-auto max-w-md px-6 pt-6">
        {chats.length === 0 ? (
          <section className="rounded-3xl border border-border bg-card px-6 py-10 text-center">
            <MessageSquare className="mx-auto size-10 text-highlight-foreground" aria-hidden="true" />
            <p className="mt-4 text-lg">No chats yet. Join a plan to start chatting.</p>
          </section>
        ) : (
          <ul className="space-y-3">
            {chats.map((chat) => (
              <li key={chat.planId}>
                <Link
                  to="/chats/$planId"
                  params={{ planId: chat.planId }}
                  className="flex min-h-24 items-center gap-3 rounded-2xl border border-border bg-card p-4"
                  aria-label={`Open chat for ${chat.destination}`}
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-highlight text-highlight-foreground">
                    <MessageSquare className="size-6" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-xl font-bold">{chat.destination}</span>
                      <span className="shrink-0 text-base text-muted-foreground">{formatChatListTime(chat.activityAt)}</span>
                    </span>
                    <span className="mt-0.5 block text-base text-muted-foreground">{formatPlanDate(chat.date)}</span>
                    <span className="mt-1 block truncate text-base text-foreground">
                      {chat.lastMessage?.body ?? "No messages yet"}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <BottomNav active="Chats" />
    </div>
  );
}
