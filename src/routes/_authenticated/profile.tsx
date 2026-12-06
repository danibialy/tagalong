import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";

import { BottomNav } from "@/components/BottomNav";
import { supabase } from "@/integrations/supabase/client";
import { getMyProfile } from "@/lib/plans.functions";

const myProfileQuery = queryOptions({ queryKey: ["my-profile"], queryFn: () => getMyProfile() });

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Profile — Tagalong" },
      { name: "description", content: "Your Tagalong profile." },
      { property: "og:title", content: "Profile — Tagalong" },
      { property: "og:description", content: "Your Tagalong profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myProfileQuery),
  component: Profile,
  errorComponent: () => <p role="alert" className="p-6 text-destructive">We couldn't load your profile.</p>,
  notFoundComponent: () => <p className="p-6">Page not found.</p>,
});

function Profile() {
  const { data: me } = useSuspenseQuery(myProfileQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <h1 className="mx-auto max-w-md text-[1.75rem] font-bold leading-tight tracking-tight">Profile</h1>
      </header>
      <main className="mx-auto max-w-md px-6">
        <section className="mt-6 rounded-3xl border border-border bg-card p-6">
          <div className="flex items-center gap-4">
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
              {(me.name.charAt(0) || "?").toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-2xl font-bold text-foreground">{me.name || "UT student"}</p>
              <p className="truncate text-base text-muted-foreground">{me.email}</p>
            </div>
          </div>
        </section>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-cta text-xl font-semibold text-cta-foreground"
        >
          <LogOut className="size-5" aria-hidden="true" />
          Sign out
        </button>
      </main>
      <BottomNav active="Profile" />
    </div>
  );
}
