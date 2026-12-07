import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EXPENSE_CATEGORIES, settleExpenses, type ExpenseCategory, type Transfer } from "./expense-rules";

export type PlanExpenses = {
  canView: boolean;
  members: { userId: string; name: string; isOrganizer: boolean; isMe: boolean }[];
  expenses: { expenseId: string; category: ExpenseCategory; amount: number; description: string | null; paidBy: string; isMine: boolean }[];
  total: number;
  share: number;
  transfers: Transfer[];
};

const firstName = (n: string | null | undefined) => (n ?? "").trim().split(/\s+/)[0] || "UT student";

// Only first names and amounts are returned; access is checked with is_expense_member before any server-client read.
export const getPlanExpenses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ planId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<PlanExpenses> => {
    const { supabase, userId } = context;
    const empty: PlanExpenses = { canView: false, members: [], expenses: [], total: 0, share: 0, transfers: [] };
    const { data: ok, error: rpcErr } = await supabase.rpc("is_expense_member", { _plan_id: data.planId, _user_id: userId });
    if (rpcErr) { console.error(rpcErr); throw new Error("Could not load expenses"); }
    if (!ok) return empty;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [plan, reqs, exps] = await Promise.all([
      supabaseAdmin.from("plans").select("user_id").eq("plan_id", data.planId).single(),
      supabaseAdmin.from("seat_requests").select("user_id, deposits(status)").eq("plan_id", data.planId).eq("status", "accepted"),
      supabase.from("expenses").select("expense_id,category,amount,description,user_id,created_at").eq("plan_id", data.planId).order("created_at"),
    ]);
    if (plan.error || reqs.error || exps.error) { console.error(plan.error ?? reqs.error ?? exps.error); throw new Error("Could not load expenses"); }
    const confirmed = (reqs.data ?? []).filter((r) => {
      const d = r.deposits as unknown;
      const list = Array.isArray(d) ? d : d ? [d] : [];
      return list.some((x: { status: string }) => x.status === "succeeded");
    }).map((r) => r.user_id);
    const ids = [plan.data.user_id, ...confirmed.filter((id) => id !== plan.data.user_id)];
    const expenseUsers = (exps.data ?? []).map((e) => e.user_id);
    const { data: profiles } = await supabase.from("profiles").select("user_id,name").in("user_id", [...new Set([...ids, ...expenseUsers])]);
    const nameOf = (id: string) => firstName(profiles?.find((p) => p.user_id === id)?.name);
    const members = ids.map((id) => ({ userId: id, name: nameOf(id), isOrganizer: id === plan.data.user_id, isMe: id === userId }));
    const expenses = (exps.data ?? []).map((e) => ({
      expenseId: e.expense_id, category: e.category, amount: Number(e.amount), description: e.description,
      paidBy: e.user_id === userId ? "You" : nameOf(e.user_id), isMine: e.user_id === userId,
      userId: e.user_id,
    }));
    const s = settleExpenses(members, expenses);
    return { canView: true, members, expenses: expenses.map(({ userId: _u, ...e }) => e), ...s };
  });

const fields = {
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.number().positive().max(100000).multipleOf(0.01),
  description: z.string().trim().max(200).optional(),
};

export const addExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ planId: z.string().uuid(), ...fields }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("expenses").insert({
      plan_id: data.planId, user_id: context.userId, category: data.category, amount: data.amount, description: data.description || null,
    });
    if (error) { console.error(error); throw new Error("Could not add this expense"); }
    return { ok: true };
  });

export const updateExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ expenseId: z.string().uuid(), ...fields }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("expenses")
      .update({ category: data.category, amount: data.amount, description: data.description || null })
      .eq("expense_id", data.expenseId).eq("user_id", context.userId).select("expense_id");
    if (error || !rows?.length) { console.error(error); throw new Error("Could not save this expense"); }
    return { ok: true };
  });

export const deleteExpense = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ expenseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("expenses").delete()
      .eq("expense_id", data.expenseId).eq("user_id", context.userId).select("expense_id");
    if (error || !rows?.length) { console.error(error); throw new Error("Could not delete this expense"); }
    return { ok: true };
  });
