# ADR 0002: One screen for Demo Mode and live data

- **Status**: Accepted
- **Date**: 2026-12-30
- **First modules**: Schools, Mentor assignment, Team and classes, Registrations

## Pattern
Each module lives in `src/features/<module>/`:

| File | Holds |
| --- | --- |
| `types.ts` | The plain data a screen shows and the actions it can call |
| `schema.ts` | Zod checks for each form |
| `queries.ts` | Server-only reads through `createServerSupabaseClient()`, under RLS |
| `actions.ts` | Server actions. Each calls `save()` in `src/lib/database/save.ts` |
| `components/` | The screens. They receive data and actions as props |

- **Demo**: `src/components/demo/*` builds the props from the sample data and `run(...)`.
- **Live**: the page in `src/app` builds the same props from `queries.ts` and `actions.ts`.
- ESLint stops `src/features` from importing demo code.
- `save()` validates, checks the role, calls one `rpc_*` function and refreshes the pages. A form accepts an answer now (demo) or later (live).

## Database
- Every write is one `app.*` function with a `public.rpc_*` wrapper. It checks role and school before it looks at the record, applies the rules in `src/lib/demo/engine.ts`, and writes the audit log.
- Error text that starts with `RULE_BLOCKED:`, `VALIDATION:` or `CONFLICT:` is shown to people. Anything else is replaced with a plain message.
- Triggers keep the setup items the system can verify correct, whichever function changed the record.
- A school has one mentor on any day. A change can be approved for a later date.
- `rpc_get_shared_settings()` returns only the settings named in it. The `settings` table stays with Admin.
- When a rule changes, change the engine, the function and `supabase/tests/rls_isolation_test.sql` together.

## Open to visitors
- Only `rpc_submit_registration` and `rpc_public_video_url` can be called without signing in. The first validates, limits repeats and returns a reference. Nobody outside Admin and Operations can read `registration_requests`.
- The home page shows a video link when the `settings` table has `public_site` with `{"demo_video_url": "https://..."}`.
- Approving a registration prepares two invitations. They cannot be used until `sent_at` is set by the invitation work.

## Adding a module
1. Write the migration and its tests, then run `npx supabase db reset` and `npx supabase test db`.
2. Add the module files and move the demo screen's markup into `components/`.
3. Replace `PhaseModulePage` in the route, then add the function types to `database.types.ts`.

## Testing with real sign-in
`npx supabase start`, put the printed URL and keys in `.env.local`, then `npm run db:seed-test`. For a hosted test project, set `FTSI_TEST_PROJECT` to its reference. The script stops on any project that holds other schools or people.

## Not live yet
Progress scores, invitations and the other pages. Until invitations arrive, only the test script or an administrator adds people to a school.
