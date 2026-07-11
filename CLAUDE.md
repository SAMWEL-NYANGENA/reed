# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Vite dev server
npm run build     # tsc -b (typecheck) then vite build — build fails on any TS error
npm run lint      # oxlint
npm run preview   # serve the production build
```

There is no test runner configured. Typechecking happens as part of `npm run build`; for a fast typecheck-only pass run `npx tsc -b`.

Requires a `.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` — `src/lib/supabaseClient.ts` throws on startup if either is missing.

## Architecture

Single-page React 19 app (Vite, TypeScript, Tailwind v4, react-router-dom v7) backed entirely by **Supabase** — Postgres + Auth + Storage + Edge Functions. There is no custom backend server; the frontend talks to Supabase directly and **security is enforced by Postgres Row-Level Security (RLS), not the UI.** When changing who can see or do what, the source of truth is the RLS policies in `supabase/migrations/`, not client-side checks.

- `@/` is aliased to `src/` (see `vite.config.ts` and `tsconfig`).

### Three roles, one app

Every user is a `worker`, `employer`, or `admin` (`profiles.role`). The app is one SPA with three parallel route trees under `/worker`, `/employer`, `/admin` (see `src/App.tsx`). Role gating flows through:

- `src/context/AuthContext.tsx` — holds `session` + `profile`, exposes auth actions via the `useAuth()` hook (`src/hooks/useAuth.ts`). `profile` is the user's own row with `phone` flattened in from `contact_info` (see privacy note below).
- `src/layouts/DashboardLayout.tsx` — wraps each role's routes, takes `allowedRoles`, and redirects: unauthenticated → `/login`, wrong role → that user's own dashboard.
- `src/pages/Redirecting.tsx` — post-login landing that waits for the async profile load, then sends the user to `/{role}`.

### Data layer

`src/types/index.ts` hand-mirrors the Supabase schema (`*Row` interfaces). It is **not generated** — when you change a migration, update these types by hand to match. Pages query Supabase directly with the client (`supabase.from(...)`); there is no repository/service abstraction layer. See `src/pages/employer/EmployerBrowse.tsx` for the canonical pattern (fetch in `useEffect`, local `loading`/`error` state, join via PostgREST embed like `select("*, profiles!id(full_name)")`).

### The concierge hire + payment flow (the core domain rule)

A `hires` row is both the hire request and the conversation anchor. The flow is **admin-mediated**, not self-service:

1. Employer clicks Hire → `hires` row created with `status = 'requested'` (an existing live hire for the same worker is reused rather than duplicated), then they're routed straight to `/employer/messages` with that thread open on the "Confirming availability" state (the target hire is passed via router `location.state.hireId`).
2. An admin phones the worker, then flips status to `worker_confirmed` or `worker_declined` (admin UI under `/admin/hires`; `admin_notes` logs the call).
3. Only when `worker_confirmed` can the employer pay (M-Pesa STK push).
4. On payment success the hire becomes `payment_status = 'paid'` / `active`, which **unlocks the `messages` table for that hire** — enforced by the `messages` insert RLS policy checking `payment_status = 'paid'`, not by hiding a button.

Payments are trustworthy because `payments` rows are written **only** by the `mpesa-callback` Edge Function using the service-role key; regular users have no insert/update policy on that table. The two Edge Functions live in `supabase/functions/` (Deno):

- `mpesa-stk-push` — refuses unless `hires.status = 'worker_confirmed'`, then triggers the STK push and records a `pending` payment. Returns a 501 with a helpful message if `MPESA_*` secrets aren't set.
- `mpesa-callback` — Safaricom's webhook; marks the payment `completed` and the hire paid/active.

See `supabase/functions/README.md` for M-Pesa (Daraja) setup, secrets, and deploy commands.

### Migrations & RLS conventions

`supabase/migrations/` is applied in order (`0001`, `0002`, …). Storage uses three buckets: `worker-documents` and `employer-documents` (private, admin-read-only) and `worker-photos` (public-read). Document/photo file paths are namespaced by user id (`{user_id}/...`) and storage policies enforce that a user can only write to their own folder.

**Contact privacy:** `phone` was deliberately moved out of `profiles` into a separate `contact_info` table (migration `0002`). RLS is row-level, not column-level, so keeping phone on `profiles` leaked it via the "anyone reads verified worker names" policy. Anything broadly readable belongs on `profiles`; anything sensitive needs its own table with tighter policies. Do not add sensitive columns back onto `profiles`. Read phone from `contact_info` (both `mpesa-stk-push` and `AuthContext` do).

## UI conventions

- Primitives in `src/components/ui/` (Button, Input, Select, Card, Badge, Table, Toggle, VerificationBadge). Compose these rather than hand-rolling styled elements.
- Merge Tailwind classes with `cn()` from `src/lib/utils.ts`; format currency with `formatKsh()` (e.g. `Ksh 15,000`).
- Icons come from `lucide-react`. Accent color is `emerald`; neutrals are `slate`.
- `PageHeader` is exported from `DashboardLayout.tsx` (not a `ui/` file) — use it for dashboard page titles.
