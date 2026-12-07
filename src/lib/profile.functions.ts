import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ProfileLanguage = { language: string; level: "beginner" | "intermediate" | "advanced" | "native" };
export type FullProfile = {
  userId: string;
  name: string;
  email: string;
  photoPath: string | null;
  photoUrl: string | null;
  studentType: "international" | "local" | null;
  carStatus: "own_car" | "can_rent" | "no_car" | null;
  speaks: ProfileLanguage[];
  practises: ProfileLanguage[];
  interestIds: string[];
  allInterests: { id: string; name: string }[];
};

// Own profile only: every read is scoped to the signed-in user, so the email shown is always theirs.
export const getFullProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FullProfile> => {
    const { supabase, userId } = context;
    const [profile, languages, mine, all] = await Promise.all([
      supabase.from("profiles").select("name,email,photo_url,student_type,car_status").eq("user_id", userId).maybeSingle(),
      supabase.from("user_languages").select("language,level,type").eq("user_id", userId),
      supabase.from("user_interests").select("interest_id").eq("user_id", userId),
      supabase.from("interests").select("interest_id,name").order("name"),
    ]);
    if (profile.error || languages.error || mine.error || all.error) {
      console.error(profile.error ?? languages.error ?? mine.error ?? all.error);
      throw new Error("Could not load your profile");
    }
    const path = profile.data?.photo_url ?? null;
    let photoUrl: string | null = null;
    if (path?.startsWith(`${userId}/`)) {
      const signed = await supabase.storage.from("avatars").createSignedUrl(path, 3600);
      photoUrl = signed.data?.signedUrl ?? null;
    }
    const langs = languages.data ?? [];
    return {
      userId,
      name: profile.data?.name ?? "",
      email: profile.data?.email ?? "",
      photoPath: path,
      photoUrl,
      studentType: profile.data?.student_type ?? null,
      carStatus: profile.data?.car_status ?? null,
      speaks: langs.filter((l) => l.type === "speaks").map(({ language, level }) => ({ language, level })),
      practises: langs.filter((l) => l.type === "wants_to_practice").map(({ language, level }) => ({ language, level })),
      interestIds: (mine.data ?? []).map((i) => i.interest_id),
      allInterests: (all.data ?? []).map((i) => ({ id: i.interest_id, name: i.name })),
    };
  });

const level = z.enum(["beginner", "intermediate", "advanced", "native"]);
const lang = z.object({ language: z.string().trim().min(1).max(40), level });
const updateSchema = z.object({
  name: z.string().trim().min(1, "Please add your name").max(80),
  studentType: z.enum(["international", "local"]).nullable(),
  carStatus: z.enum(["own_car", "can_rent", "no_car"]).nullable(),
  photoPath: z.string().max(300).nullable(),
  speaks: z.array(lang).max(10),
  practises: z.array(lang).max(10),
  interestIds: z.array(z.string().uuid()).max(30),
});
export type ProfileUpdate = z.infer<typeof updateSchema>;

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.photoPath && !data.photoPath.startsWith(`${userId}/`)) throw new Error("Invalid photo");
    const fail = (e: unknown) => { console.error(e); throw new Error("Could not save your profile"); };

    const p = await supabase.from("profiles").update({
      name: data.name, student_type: data.studentType, car_status: data.carStatus, photo_url: data.photoPath,
    }).eq("user_id", userId);
    if (p.error) fail(p.error);

    const del = await supabase.from("user_languages").delete().eq("user_id", userId);
    if (del.error) fail(del.error);
    const dedupe = (list: { language: string; level: ProfileLanguage["level"] }[]) =>
      [...new Map(list.map((l) => [l.language.toLowerCase(), l])).values()];
    const rows = [
      ...dedupe(data.speaks).map((l) => ({ user_id: userId, language: l.language, level: l.level, type: "speaks" as const })),
      ...dedupe(data.practises).map((l) => ({ user_id: userId, language: l.language, level: l.level, type: "wants_to_practice" as const })),
    ];
    if (rows.length) {
      const ins = await supabase.from("user_languages").insert(rows);
      if (ins.error) fail(ins.error);
    }

    const delI = await supabase.from("user_interests").delete().eq("user_id", userId);
    if (delI.error) fail(delI.error);
    const ids = [...new Set(data.interestIds)];
    if (ids.length) {
      const insI = await supabase.from("user_interests").insert(ids.map((interest_id) => ({ user_id: userId, interest_id })));
      if (insI.error) fail(insI.error);
    }
    return { ok: true };
  });
