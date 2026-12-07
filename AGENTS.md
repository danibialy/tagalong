<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Database (Tagalong)
- Schema mirrors ERD v3 in snake_case (profiles=User, user_roles=Role); keep names/PKs aligned with the ERD — why: user's coursework ERD is the source of truth.
- Seat confirmation is derived from deposits.status = 'succeeded'; never add a confirmed status to seat_requests — why: single source of truth.
- Chat/expense access goes through public.is_chat_member (organizer or accepted request) — why: one rule reused by all policies.
- UT email domain check lives in public.handle_new_user trigger — why: enforced server-side regardless of client.
- Profile photos: private `avatars` bucket, path `<user_id>/...`, shown via signed URLs — why: workspace blocks public buckets.
- Signed-in pages live under src/routes/_authenticated (ssr:false gate → /auth); server fns use requireSupabaseAuth; getHomePlans uses the server client only for accepted-seat counts — why: seat_requests RLS hides others' requests.
- plans.language_exchange is text holding the plan's language pair (e.g. "Spanish ↔ English"), null = none — why: matches the ERD; pair is chosen per plan, not from profiles.
- Brand colors are tokens in src/styles.css: primary=maroon, cta=navy (one main button per screen), highlight=blue with navy text, destructive=error only — why: user's design rules.
- Seat actions use the authenticated manage_seat_request RPC with plan-row locking and lifecycle triggers; UI refreshes plan queries every two seconds — why: database-enforced transitions prevent overbooking and show organizer decisions without reloading.
- Deposit checkout uses built-in Stripe embedded checkout with dynamic price_data; verified webhooks plus session reconciliation update deposits, and card data never touches Tagalong — why: seats confirm only from provider-verified payment and card data stays hosted.
- Home search/filters/sort live in the URL (parseHomeSearch in src/lib/home-filters.ts) and filter client-side over getHomePlans; interest matches only reorder — why: shareable state, one tested rule set.
- Profile edits go through updateProfile (replaces own user_languages/user_interests rows under RLS); My Plans reads only own plans, own requests and own deposits via getMyPlans — why: no other students' contact details ever leave the server.

- Installable web app is manifest-only (public/manifest.webmanifest + icons, no service worker) — why: home-screen install without stale-cache risk in previews.
- Expense access uses public.is_expense_member (organizer or accepted request with succeeded deposit); split/settle math lives in src/lib/expense-rules.ts — why: one tested rule set, DB-enforced access.
- Waitlist: joins/leaves go through manage_seat_request (waitlist, leave_waitlist); trigger handle_waitlist_changes shifts positions and makes the first waitlisted student pending (promoted_from_waitlist) when an accepted seat frees or a promoted request is declined; chat notice posts on accept — why: rules hold whatever path changes a request.
