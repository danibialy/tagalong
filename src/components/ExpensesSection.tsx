import { useState } from "react";
import { AlertTriangle, ArrowRight, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { addExpense, deleteExpense, getPlanExpenses, updateExpense } from "@/lib/expenses.functions";
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABEL, isValidAmount, sanitizeAmount, type ExpenseCategory } from "@/lib/expense-rules";
import { formatCost } from "@/lib/plan-format";

const money = (n: number) => `$${n.toFixed(2)}`;
const expensesQuery = (planId: string) =>
  queryOptions({ queryKey: ["plan-expenses", planId], queryFn: () => getPlanExpenses({ data: { planId } }), refetchInterval: 5000 });

type Draft = { category: ExpenseCategory; amount: string; description: string };
const blank: Draft = { category: "gas", amount: "", description: "" };

export function ExpensesSection({ planId }: { planId: string }) {
  const qc = useQueryClient();
  const { data } = useQuery(expensesQuery(planId));
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>(blank);
  const [error, setError] = useState("");
  const add = useServerFn(addExpense);
  const update = useServerFn(updateExpense);
  const remove = useServerFn(deleteExpense);
  const refresh = () => qc.invalidateQueries({ queryKey: ["plan-expenses", planId] });
  const save = useMutation({
    mutationFn: () => {
      const body = { category: draft.category, amount: Number(draft.amount), description: draft.description.trim() || undefined };
      return editing === "new" ? add({ data: { planId, ...body } }) : update({ data: { expenseId: editing!, ...body } });
    },
    onSuccess: async () => { setEditing(null); setDraft(blank); setError(""); await refresh(); },
    onError: () => setError("Could not save this expense. Check your connection and try again."),
  });
  const del = useMutation({
    mutationFn: (expenseId: string) => remove({ data: { expenseId } }),
    onSuccess: refresh,
    onError: () => setError("Could not delete this expense. Check your connection and try again."),
  });

  if (!data?.canView) return null;
  const nameOf = (id: string) => { const m = data.members.find((x) => x.userId === id); return m?.isMe ? "You" : m?.name ?? "UT student"; };

  const form = (
    <form
      onSubmit={(e) => { e.preventDefault(); if (isValidAmount(draft.amount)) save.mutate(); }}
      className="mt-4 space-y-3 rounded-2xl border border-border bg-background p-4"
    >
      <label className="block text-base font-semibold">Category
        <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ExpenseCategory })} className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-card px-3 text-base font-normal">
          {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{EXPENSE_CATEGORY_LABEL[c]}</option>)}
        </select>
      </label>
      <label className="block text-base font-semibold">Amount
        <span className="mt-1 flex min-h-11 items-center gap-1 rounded-xl border border-border bg-card px-3 font-normal">
          <span className="text-muted-foreground">$</span>
          <input inputMode="decimal" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: sanitizeAmount(e.target.value) })} placeholder="e.g. 24.50" className="min-w-0 flex-1 bg-transparent text-base outline-hidden" />
        </span>
      </label>
      <label className="block text-base font-semibold">Description (optional)
        <input value={draft.description} maxLength={200} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="e.g. Gas on I-4" className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-card px-3 text-base font-normal" />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={!isValidAmount(draft.amount) || save.isPending} className="min-h-11 flex-1 rounded-xl bg-primary px-4 text-base font-semibold text-primary-foreground disabled:bg-disabled disabled:text-disabled-foreground">
          {save.isPending ? "Saving…" : editing === "new" ? "Add expense" : "Save expense"}
        </button>
        <button type="button" onClick={() => { setEditing(null); setDraft(blank); setError(""); }} className="min-h-11 rounded-xl border border-border px-4 text-base font-semibold">Cancel</button>
      </div>
    </form>
  );

  return (
    <section className="mt-5 rounded-3xl border border-border bg-card p-5" aria-labelledby="expenses-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="expenses-title" className="flex items-center gap-2 text-2xl font-bold text-primary">
          <Receipt className="size-6 text-highlight" aria-hidden="true" />Expenses
        </h2>
        {editing === null && (
          <button type="button" onClick={() => { setDraft(blank); setEditing("new"); }} className="flex min-h-11 items-center gap-1 rounded-xl border-2 border-primary px-3 text-base font-semibold text-primary">
            <Plus className="size-5" aria-hidden="true" />Add expense
          </button>
        )}
      </div>
      {editing === "new" && form}
      {error && <p role="alert" className="mt-3 flex items-center gap-2 text-base text-destructive"><AlertTriangle className="size-5 shrink-0" aria-hidden="true" />{error}</p>}

      {data.expenses.length === 0 ? (
        <p className="mt-4 text-base text-muted-foreground">No expenses yet. Add fuel, tolls or parking after the trip.</p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-border">
            {data.expenses.map((e) => (
              <li key={e.expenseId} className="py-3">
                {editing === e.expenseId ? form : (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold">{EXPENSE_CATEGORY_LABEL[e.category]} · {money(e.amount)}</p>
                      {e.description && <p className="break-words text-base text-muted-foreground">{e.description}</p>}
                      <p className="text-base text-muted-foreground">Paid by {e.paidBy}</p>
                    </div>
                    {e.isMine && editing === null && (
                      <div className="flex">
                        <button type="button" aria-label={`Edit ${EXPENSE_CATEGORY_LABEL[e.category]} expense`} onClick={() => { setDraft({ category: e.category, amount: String(e.amount), description: e.description ?? "" }); setEditing(e.expenseId); }} className="grid size-11 place-items-center rounded-full text-primary"><Pencil className="size-5" aria-hidden="true" /></button>
                        <button type="button" aria-label={`Delete ${EXPENSE_CATEGORY_LABEL[e.category]} expense`} disabled={del.isPending} onClick={() => del.mutate(e.expenseId)} className="grid size-11 place-items-center rounded-full text-primary"><Trash2 className="size-5" aria-hidden="true" /></button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-2 space-y-1 border-t border-border pt-3 text-lg">
            <p className="flex justify-between"><span>Total</span><span className="font-bold">{money(data.total)}</span></p>
            <p className="flex justify-between"><span>Each person's share ({data.members.length})</span><span className="font-bold">{money(data.share)}</span></p>
          </div>
          <h3 className="mt-5 text-xl font-bold text-primary">Who owes whom</h3>
          <p className="text-base text-muted-foreground">Each participant's {formatCost(5)} deposit already went to the organizer and is counted here. Settle up between yourselves; Tagalong doesn't move this money.</p>
          {data.transfers.length === 0 ? (
            <p className="mt-2 text-base">Everyone is even.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {data.transfers.map((t) => (
                <li key={t.from + t.to} className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-base">
                  <span className="font-semibold">{nameOf(t.from)}</span>
                  <ArrowRight className="size-4 shrink-0 text-highlight" aria-label="pays" />
                  <span className="font-semibold">{nameOf(t.to)}</span>
                  <span className="ml-auto font-bold">{money(t.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
