import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { isUtEmail } from "@/lib/ut-email";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Sign in — Tagalong" },
      { name: "description", content: "Sign in or create your Tagalong account with your UT email." },
      { property: "og:title", content: "Sign in — Tagalong" },
      { property: "og:description", content: "Sign in or create your Tagalong account with your UT email." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const UT_EMAIL_ERROR = "Please use your UT email.";

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="mt-2 flex items-center gap-2 text-base text-destructive">
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  async function handleForgot(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!isUtEmail(email)) {
      setEmailError(UT_EMAIL_ERROR);
      return;
    }
    setEmailError(null);
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) {
      setFormError("Something went wrong. Please try again.");
      return;
    }
    setResetSent(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!isUtEmail(email)) {
      setEmailError(UT_EMAIL_ERROR);
      return;
    }
    setEmailError(null);
    if (mode === "signup" && (!firstName.trim() || !lastName.trim())) {
      setFormError("Please enter your first and last name.");
      return;
    }
    if (mode === "signup" && !agreed) {
      setFormError("Please agree to the Terms of Service to create an account.");
      return;
    }
    if (password.length < 6) {
      setFormError("Your password needs at least 6 characters.");
      return;
    }
    setBusy(true);
    const cleanEmail = email.trim().toLowerCase();
    const result =
      mode === "signup"
        ? await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              emailRedirectTo: window.location.origin,
              data: { name: `${firstName.trim()} ${lastName.trim()}` },
            },
          })
        : await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    setBusy(false);
    if (result.error) {
      const msg = result.error.message.toLowerCase();
      if (msg.includes("ut.edu") || msg.includes("database error")) setEmailError(UT_EMAIL_ERROR);
      else if (msg.includes("already registered")) setFormError("This email already has an account. Try signing in.");
      else if (msg.includes("weak") || msg.includes("password should")) setFormError("This password is too easy to guess. Please choose a stronger one.");
      else if (msg.includes("invalid login")) setFormError("Wrong email or password.");
      else setFormError("Something went wrong. Please try again.");
      return;
    }
    if (!result.data.session) {
      setFormError("Check your UT email to confirm your account, then sign in.");
      return;
    }
    navigate({ to: "/", replace: true });
  }

  const inputCls =
    "mt-2 block min-h-14 w-full rounded-2xl border border-border bg-card px-4 text-lg text-foreground outline-hidden focus:border-highlight focus:ring-2 focus:ring-highlight";

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto max-w-md">
          <p className="text-base">Tagalong</p>
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">
            {forgot ? "Reset your password" : mode === "signin" ? "Welcome back" : "Join Tagalong"}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 pb-10">
        {forgot ? (
          <form onSubmit={handleForgot} noValidate className="mt-6 space-y-5">
            {resetSent ? (
              <p role="status" className="text-lg text-foreground">Check your UT email for a link to set a new password.</p>
            ) : (
              <>
                <p className="text-base text-muted-foreground">Enter your UT email and we'll send you a link to set a new password.</p>
                <div>
                  <label className="block text-base font-semibold text-foreground">
                    UT email
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      placeholder="you@spartans.ut.edu"
                      maxLength={255}
                      aria-invalid={emailError ? true : undefined}
                      aria-describedby={emailError ? "email-error" : undefined}
                      className={`${inputCls} ${emailError ? "border-destructive" : ""}`}
                    />
                  </label>
                  {emailError && <FieldError id="email-error" message={emailError} />}
                </div>
                {formError && <p role="alert" className="text-base text-foreground">{formError}</p>}
                <button type="submit" disabled={busy} className="min-h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground disabled:bg-disabled disabled:text-disabled-foreground">
                  {busy ? "Please wait…" : "Send reset link"}
                </button>
              </>
            )}
            <button type="button" onClick={() => { setForgot(false); setResetSent(false); setFormError(null); setEmailError(null); }} className="min-h-11 text-base font-semibold text-primary underline">
              Back to sign in
            </button>
          </form>
        ) : (
        <>
        <div className="mt-6 grid grid-cols-2 gap-2" role="tablist" aria-label="Sign in or sign up">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setFormError(null);
                setEmailError(null);
              }}
              className={
                mode === m
                  ? "min-h-11 rounded-full bg-highlight text-base font-semibold text-highlight-foreground"
                  : "min-h-11 rounded-full border border-border bg-card text-base text-foreground"
              }
            >
              {m === "signin" ? "Sign in" : "Sign up"}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          {mode === "signup" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-base font-semibold text-foreground">
                First name
                <input value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" maxLength={50} className={inputCls} />
              </label>
              <label className="block text-base font-semibold text-foreground">
                Last name
                <input value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" maxLength={50} className={inputCls} />
              </label>
            </div>
          )}

          <div>
            <label className="block text-base font-semibold text-foreground">
              UT email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="you@spartans.ut.edu"
                maxLength={255}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? "email-error" : undefined}
                className={`${inputCls} ${emailError ? "border-destructive" : ""}`}
              />
            </label>
            {emailError && <FieldError id="email-error" message={emailError} />}
          </div>

          <label className="block text-base font-semibold text-foreground">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              className={inputCls}
            />
          </label>

          {mode === "signin" && (
            <button type="button" onClick={() => { setForgot(true); setFormError(null); }} className="-mt-2 min-h-11 text-base font-semibold text-primary underline">
              Forgot password?
            </button>
          )}

          {mode === "signup" && (
            <label className="flex items-start gap-3 text-base text-foreground">
              <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-primary" />
              <span>
                I agree to the{" "}
                <Link to="/terms" className="font-semibold text-primary underline">Terms of Service</Link>
              </span>
            </label>
          )}

          {formError && <p role="alert" className="text-base text-foreground">{formError}</p>}

          <button
            type="submit"
            disabled={busy || (mode === "signup" && !agreed)}
            className="min-h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground disabled:bg-disabled disabled:text-disabled-foreground"
          >
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
        </>
        )}
      </main>
    </div>
  );
}
