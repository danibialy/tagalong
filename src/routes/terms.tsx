import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Tagalong" },
      { name: "description", content: "The rules every Tagalong student agrees to." },
      { property: "og:title", content: "Terms of Service — Tagalong" },
      { property: "og:description", content: "The rules every Tagalong student agrees to." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Terms,
});

const RULES = [
  "Tagalong is a coordination tool between students, not a transportation provider.",
  "Costs are shared, the driver never makes a profit, and the $5 deposit counts toward your own share.",
  "The $1 service fee is not refundable.",
  "No discrimination: nobody can be excluded because of their nationality.",
  "Be respectful in chats and only share personal contact details if you choose to.",
];

function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary px-6 pb-5 pt-8 text-primary-foreground">
        <div className="mx-auto max-w-md">
          <button type="button" onClick={() => history.back()} aria-label="Go back" className="-ml-2 mb-2 grid size-11 place-items-center rounded-full">
            <ArrowLeft className="size-6" aria-hidden="true" />
          </button>
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">Terms of Service</h1>
        </div>
      </header>
      <main className="mx-auto max-w-md px-6 pb-10">
        <ol className="mt-6 space-y-4 rounded-3xl border border-border bg-card p-6">
          {RULES.map((r, i) => (
            <li key={i} className="flex gap-3 text-lg text-foreground">
              <span className="font-bold text-primary">{i + 1}.</span>
              <span>{r}</span>
            </li>
          ))}
        </ol>
        <Link to="/auth" className="mt-6 inline-block text-base font-semibold text-primary underline">Back to sign in</Link>
      </main>
    </div>
  );
}
