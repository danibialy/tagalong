import { ArrowLeft, AlertTriangle } from "lucide-react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { RouteErrorState } from "@/components/RouteErrorState";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, LogOut, Pencil, Plus, X } from "lucide-react";
import { useState } from "react";

import { BottomNav } from "@/components/BottomNav";
import { supabase } from "@/integrations/supabase/client";
import { getFullProfile, updateProfile, type FullProfile, type ProfileLanguage } from "@/lib/profile.functions";
import { CAR_STATUS_LABEL, LEVEL_LABEL, STUDENT_TYPE_LABEL } from "@/lib/my-plans-rules";

const fullProfileQuery = queryOptions({ queryKey: ["full-profile"], queryFn: () => getFullProfile() });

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
  loader: ({ context }) => context.queryClient.ensureQueryData(fullProfileQuery),
  component: Profile,
  errorComponent: RouteErrorState,
  notFoundComponent: () => <p className="p-6">Page not found.</p>,
});

const card = "mt-4 rounded-3xl border border-border bg-card p-6";
const chip = "rounded-full bg-secondary px-3 py-1 text-base font-semibold text-primary";

function Profile() {
  const { data: me } = useSuspenseQuery(fullProfileQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto flex max-w-md items-center gap-3">
          {editing && (
            <button type="button" onClick={() => setEditing(false)} aria-label="Back to Profile" className="grid size-11 shrink-0 place-items-center rounded-full">
              <ArrowLeft className="size-7" aria-hidden="true" />
            </button>
          )}
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">{editing ? "Edit profile" : "Profile"}</h1>
        </div>
      </header>
      <main className="mx-auto max-w-md px-6 pt-2">
        {editing ? (
          <EditProfile me={me} onDone={() => setEditing(false)} />
        ) : (
          <>
            <section className={card}>
              <div className="flex items-center gap-4">
                <Avatar url={me.photoUrl} name={me.name} />
                <div className="min-w-0">
                  <p className="truncate text-2xl font-bold text-foreground">{me.name || "UT student"}</p>
                  <p className="truncate text-base text-muted-foreground">{me.email}</p>
                  <p className="text-base text-muted-foreground">Only you can see your email</p>
                </div>
              </div>
            </section>

            <section className={card}>
              <Row label="Student type" value={me.studentType ? STUDENT_TYPE_LABEL[me.studentType] : null} />
              <Row label="Car" value={me.carStatus ? CAR_STATUS_LABEL[me.carStatus] : null} />
            </section>

            <section className={card}>
              <LangList title="Languages I speak" items={me.speaks} />
              <div className="mt-5"><LangList title="Languages I want to practise" items={me.practises} /></div>
            </section>

            <section className={card}>
              <h2 className="text-lg font-semibold">My interests</h2>
              {me.interestIds.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {me.allInterests.filter((i) => me.interestIds.includes(i.id)).map((i) => <li key={i.id} className={chip}>{i.name}</li>)}
                </ul>
              ) : <p className="mt-2 text-base text-muted-foreground">Not added yet</p>}
            </section>

            <button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-cta text-xl font-semibold text-cta-foreground"
            >
              <Pencil className="size-5" aria-hidden="true" />
              Edit profile
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card text-xl font-semibold text-primary"
            >
              <LogOut className="size-5" aria-hidden="true" />
              Sign out
            </button>
            <Link to="/terms" className="mt-6 block text-center text-base font-semibold text-primary underline">Terms of Service</Link>
          </>
        )}
      </main>
      <BottomNav active="Profile" />
    </div>
  );
}

function Avatar({ url, name }: { url: string | null; name: string }) {
  return url ? (
    <img src={url} alt="Your profile photo" className="size-16 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-foreground">
      {(name.charAt(0) || "?").toUpperCase()}
    </span>
  );
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-base text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold">{value ?? "Not added yet"}</span>
    </div>
  );
}

function LangList({ title, items }: { title: string; items: ProfileLanguage[] }) {
  return (
    <>
      <h2 className="text-lg font-semibold">{title}</h2>
      {items.length ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map((l) => <li key={l.language} className={chip}>{l.language} · {LEVEL_LABEL[l.level]}</li>)}
        </ul>
      ) : <p className="mt-2 text-base text-muted-foreground">Not added yet</p>}
    </>
  );
}

const field = "mt-1 block min-h-12 w-full rounded-xl border border-border bg-card px-3 text-lg";

function EditProfile({ me, onDone }: { me: FullProfile; onDone: () => void }) {
  const queryClient = useQueryClient();
  const save = useServerFn(updateProfile);
  const [name, setName] = useState(me.name);
  const [studentType, setStudentType] = useState(me.studentType);
  const [carStatus, setCarStatus] = useState(me.carStatus);
  const [speaks, setSpeaks] = useState<ProfileLanguage[]>(me.speaks);
  const [practises, setPractises] = useState<ProfileLanguage[]>(me.practises);
  const [interestIds, setInterestIds] = useState<string[]>(me.interestIds);
  const [photoPath, setPhotoPath] = useState(me.photoPath);
  const [preview, setPreview] = useState(me.photoUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["full-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["my-profile"] }),
        queryClient.invalidateQueries({ queryKey: ["home-plans"] }),
      ]);
      onDone();
    },
    onError: () => setError("We couldn't save your profile. Please try again."),
  });

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file.");
    if (file.size > 5 * 1024 * 1024) return setError("Please choose a photo under 5 MB.");
    setError(null);
    setUploading(true);
    const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `${me.userId}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (upErr) return setError("We couldn't upload that photo. Please try again.");
    setPhotoPath(path);
    setPreview(URL.createObjectURL(file));
  }

  const clean = (l: ProfileLanguage[]) => l.filter((x) => x.language.trim() !== "");

  return (
    <form
      className="pb-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError("Please add your name.");
        setError(null);
        mutation.mutate({ data: { name: name.trim(), studentType, carStatus, photoPath, speaks: clean(speaks), practises: clean(practises), interestIds } });
      }}
    >
      <section className={card}>
        <div className="flex items-center gap-4">
          <Avatar url={preview} name={name} />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border px-4 text-base font-semibold text-primary">
            <Camera className="size-5" aria-hidden="true" />
            {uploading ? "Uploading…" : "Upload photo"}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
        </div>
        <label className="mt-5 block text-base font-semibold">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={field} />
        </label>
        <p className="mt-3 text-base text-muted-foreground">Email: {me.email} (only you can see it)</p>
      </section>

      <section className={card}>
        <Choice legend="Student type" value={studentType} onChange={setStudentType} options={[["international", "International"], ["local", "Local"]]} />
        <div className="mt-5">
          <Choice legend="Car" value={carStatus} onChange={setCarStatus} options={[["own_car", "Have a car"], ["can_rent", "Can rent one"], ["no_car", "No car"]]} />
        </div>
      </section>

      <section className={card}>
        <LangEditor title="Languages I speak" items={speaks} onChange={setSpeaks} />
        <div className="mt-6"><LangEditor title="Languages I want to practise" items={practises} onChange={setPractises} /></div>
      </section>

      <section className={card}>
        <fieldset>
          <legend className="text-lg font-semibold">My interests</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {me.allInterests.map((i) => {
              const on = interestIds.includes(i.id);
              return (
                <button
                  key={i.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setInterestIds(on ? interestIds.filter((x) => x !== i.id) : [...interestIds, i.id])}
                  className={`min-h-11 rounded-full px-4 text-base ${on ? "bg-highlight font-semibold text-highlight-foreground" : "border border-border bg-card"}`}
                >
                  {i.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      </section>

      {error && <p role="alert" className="flex items-start gap-2 mt-4 text-base text-destructive"><AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{error}</p>}
      <button type="submit" disabled={mutation.isPending || uploading} className="mt-6 min-h-14 w-full rounded-2xl bg-cta text-xl font-semibold text-cta-foreground disabled:opacity-60">
        {mutation.isPending ? "Saving…" : "Save profile"}
      </button>
      <button type="button" onClick={onDone} className="mt-3 min-h-14 w-full rounded-2xl border border-border bg-card text-xl font-semibold text-primary">
        Cancel
      </button>
    </form>
  );
}

function Choice<T extends string>({ legend, value, onChange, options }: { legend: string; value: T | null; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <fieldset>
      <legend className="text-lg font-semibold">{legend}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
            className={`min-h-11 rounded-full px-4 text-base ${value === v ? "bg-highlight font-semibold text-highlight-foreground" : "border border-border bg-card"}`}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function LangEditor({ title, items, onChange }: { title: string; items: ProfileLanguage[]; onChange: (l: ProfileLanguage[]) => void }) {
  const set = (i: number, patch: Partial<ProfileLanguage>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <fieldset>
      <legend className="text-lg font-semibold">{title}</legend>
      <ul className="mt-3 space-y-2">
        {items.map((l, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
            <input aria-label={`${title}: language ${i + 1}`} value={l.language} placeholder="e.g. Spanish" maxLength={40}
              onChange={(e) => set(i, { language: e.target.value })} className="min-h-12 min-w-0 rounded-xl border border-border bg-card px-3 text-lg" />
            <select aria-label={`${title}: level ${i + 1}`} value={l.level} onChange={(e) => set(i, { level: e.target.value as ProfileLanguage["level"] })}
              className="min-h-12 rounded-xl border border-border bg-card px-2 text-base">
              {Object.entries(LEVEL_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <button type="button" aria-label={`Remove ${l.language || "language"}`} onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="grid size-11 place-items-center rounded-full text-muted-foreground">
              <X className="size-5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...items, { language: "", level: "beginner" }])}
        className="mt-3 flex min-h-11 items-center gap-2 text-base font-semibold text-primary">
        <Plus className="size-5" aria-hidden="true" /> Add language
      </button>
    </fieldset>
  );
}
