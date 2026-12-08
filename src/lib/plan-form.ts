import { z } from "zod";

export const LANGUAGES = ["English", "Spanish", "Portuguese", "French", "German", "Italian", "Chinese", "Japanese", "Korean", "Arabic", "Hindi", "Russian"] as const;

export function todayLocal(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** A plan date counts only when it is after today. */
export function isFutureDate(date: string, now = new Date()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date > todayLocal(now);
}

export function languagePair(a: string, b: string): string {
  return `${a} ↔ ${b}`;
}

export const createPlanSchema = z.object({
  destination: z.string().trim().min(1).max(120),
  planType: z.enum(["errand", "day_trip", "overnight"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  departureTime: z.string().regex(/^\d{2}:\d{2}$/),
  estimatedReturn: z.string().datetime({ offset: true }).optional(),
  capacity: z.number().int().min(1).max(7),
  costPerPerson: z.number().min(0).max(10000),
  meetingPoint: z.string().trim().min(1).max(120),
  carType: z.enum(["own_car", "rental_car"]),
  languageA: z.string().trim().min(1).max(40),
  languageB: z.string().trim().min(1).max(40),
  description: z.string().trim().max(1000).optional(),
  link: z.string().trim().url().max(500).optional(),
}).refine((d) => d.languageA !== d.languageB, { path: ["languageB"] });

export type CreatePlanInput = z.infer<typeof createPlanSchema>;
