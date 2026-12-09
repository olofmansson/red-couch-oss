# Project rules

- Lists have no owner or roles; access is membership in `list_members`, checked by the `is_list_member` security-definer function — keeps sharing flat and RLS non-recursive.
- "Shared" vs "personal" is derived from member count, never stored — avoids drift.
- A DB trigger blocks removing the last signed-up member of a list; the UI mirrors it with `canRemoveMember` in `src/lib/domain.ts` — the DB is the real guard.
- New lists are created through the `create_list` RPC so the creator is added as a member atomically (otherwise RLS hides the new row).
- `list_titles` holds the one shared record per title per list (status, grade, comment); there is no per-user copy.
- The streaming service on a title is stored as text, not a foreign key, because members' service lists differ.
- Pure business rules (series status, rating staleness, member removal) live in `src/lib/domain.ts` with tests in `src/test/domain.test.ts`.
- TMDB and OMDb are called only from server functions in `src/lib/media.functions.ts`; the UI asks `getMediaStatus` and falls back to manual entry when a key is missing.
- Ratings refresh only on detail open when stale or on manual refresh — no scheduled jobs.
- Data reads/writes use the browser client with RLS and TanStack Query optimistic updates in `src/lib/data.ts`.
- Layout switches at 768px (phone cards + bottom bar) and 1024px (tablet condensed table) via `useBreakpoint`.

- Glass has four levels: `glass` for panels, `glass-bar` for persistent navigation (phone bottom bar), `glass-float` for menus/popups, solid for small readable items — keeps contrast matched to what sits behind.
- `profiles.email` mirrors the sign-in email: users cannot update it (column grants); only the `on_auth_user_email_changed` trigger syncs it after a confirmed change — sharing matches people by email.
