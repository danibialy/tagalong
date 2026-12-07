import { AlertTriangle } from "lucide-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Set a new password — Tagalong" },
      { name: "description", content: "Choose a new password for your Tagalong account." },
      { property: "og:title", content: "Set a new password — Tagalong" },
      { property: "og:description", content: "Choose a new password for your Tagalong account." },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data: s }) => { if (s.session) setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) return setError("Your password needs at least 6 characters.");
    if (password !== confirm) return setError("The passwords don't match.");
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      const m = err.message.toLowerCase();
      return setError(m.includes("weak") || m.includes("password should") ? "This password is too easy to guess. Please choose a stronger one." : "We couldn't change your password. Please request a new link.");
    }
    navigate({ to: "/", replace: true });
  }

  const inputCls = "mt-2 block min-h-14 w-full rounded-2xl border border-border bg-card px-4 text-lg text-foreground outline-hidden focus:border-highlight focus:ring-2 focus:ring-highlight";

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto max-w-md">
          <p className="text-base">Tagalong</p>
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">Set a new password</h1>
        </div>
      </header>
      <main className="mx-auto max-w-md px-6 pb-10">
        {!ready ? (
          <p className="mt-6 text-lg text-foreground">Open this page from the reset link in your UT email.</p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
            <label className="block text-base font-semibold text-foreground">
              New password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className={inputCls} />
            </label>
            <label className="block text-base font-semibold text-foreground">
              Confirm new password
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className={inputCls} />
            </label>
            {error && <p role="alert" className="flex items-start gap-2 text-base text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{error}</p>}
            <button type="submit" disabled={busy} className="min-h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground disabled:bg-disabled disabled:text-disabled-foreground">
              {busy ? "Please wait…" : "Save new password"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
