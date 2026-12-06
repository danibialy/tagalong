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
- Home plan list is read by `getHomePlans` (server client, card fields only) until sign-in exists; then switch to the signed-in user's client — why: plans RLS is authenticated-only and no auth UI exists yet.
- plans.language_exchange_pair (text, e.g. "Spanish ↔ English") is the plan's language exchange; the boolean language_exchange is deprecated — why: column type change was blocked as breaking, so it was done additively.
- Brand colors are tokens in src/styles.css: primary=maroon, cta=navy (one main button per screen), highlight=blue with navy text, destructive=error only — why: user's design rules.
