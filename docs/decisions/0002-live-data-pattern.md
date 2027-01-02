# ADR 0002: One screen for Demo Mode and live data

- **Status**: Accepted
- **Date**: 2026-12-30
- **First modules**: Schools, Mentor assignment, Registrations. The school workspace uses the shared layer below.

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

## The school workspace
Screens inside a school read many linked records, so they share one layer instead of one set of files each.

| File | Holds |
| --- | --- |
| `src/lib/workspace/types.ts` | The records a screen reads (`WorkspaceState`) |
| `src/lib/workspace/selectors.ts` | Every calculation and shared rule |
| `src/components/workspace/` | The screens. They use `useWorkspace()` for records and `run(name, input)` to save |
| `src/lib/workspace/live/load.ts` | Reads the same records from the database, under RLS |
| `src/lib/workspace/live/pages.tsx` | `LiveSchool`, `LiveOffice` and `LiveMentor` check access, load and wrap a screen |

- **Demo**: `run` calls `src/lib/demo/engine.ts` in the browser.
- **Live**: `run` calls one server action, which calls `rpc_run(name, details)`. That runs `app.cmd_<name>(jsonb)`, and nothing else can be reached this way. `app.act()` checks the role the screen acts in against the records, checks the school's status and locks the school row.
- A new rule goes in the engine and in the `cmd_` function, with a test for each.
- A route is `isDemoMode() ? <Screen /> : <LiveSchool ...><Screen /></LiveSchool>`.

## Scorecards and years
- `src/features/scorecards/scorecard.ts` is the only place that works out a scorecard number. Each number carries the list of records behind it.
- Preparing a scorecard runs on the server: it loads the records as the Coordinator, calls the same calculation and stores the result with `rpc_store_scorecard`. Only the service role can call that function, so no browser can send figures. The function checks the Coordinator's role and every rule again.
- The stored `snapshot` holds the figures, the records, the starting figures, the targets and the weights. A trigger refuses any change to a released scorecard. A correction is a new version.
- A value without records is `null` and is shown as "Not enough data". 0 is shown only when it was really counted.
- The weights are in `settings.progress_weights`. They stay "Proposed" until an administrator confirms them.
- "Start next year" closes the session. A trigger then refuses changes to every record of a closed session. `ftsi_year`, a cookie, only picks which closed year is shown.

## Joining
- Invitation links hold a random token. The database keeps only its hash. A link works once and for 7 days, and sending again replaces it.
- `invitableRoles()` and `app.can_invite()` hold the same rule. Admin invites anyone. Operations invites mentors and school staff, not other office staff. A Coordinator invites teachers and pillar leads to their own school.
- `EMAIL_PROVIDER=resend` with `EMAIL_API_KEY` and `EMAIL_FROM` sends real email. Otherwise the inviter gets a link to copy, and no screen says that an email was sent.
- The service-role key is used only to create the account of a person who holds a valid link, and by scheduled jobs.
- Password reset uses Supabase's own email. Add `<app address>/auth/confirm` to the redirect addresses in the Supabase project.

## Database
- Every write is one `app.*` function with a `public.rpc_*` wrapper. It checks role and school before it looks at the record, applies the rules in `src/lib/demo/engine.ts`, and writes the audit log.
- Error text that starts with `RULE_BLOCKED:`, `VALIDATION:` or `CONFLICT:` is shown to people. Anything else is replaced with a plain message.
- Triggers keep the setup items the system can verify correct, whichever function changed the record.
- A school has one mentor on any day. A change can be approved for a later date.
- `rpc_get_shared_settings()` returns only the settings named in it. The `settings` table stays with Admin.
- When a rule changes, change the engine, the function and `supabase/tests/rls_isolation_test.sql` together.

## Open to visitors
- Only `rpc_submit_registration`, `rpc_public_video_url` and `rpc_read_invitation` can be called without signing in. The first validates, limits repeats and returns a reference. Nobody outside Admin and Operations can read `registration_requests`.
- The home page shows a video link when the `settings` table has `public_site` with `{"demo_video_url": "https://..."}`.
- Approving a registration prepares two invitations. They are sent at once when the office leaves "Invite now" ticked, or later from People and invitations.
- `rpc_registration_status` and `rpc_answer_registration` are also open to visitors. They need the reference and the Principal's or Coordinator's email address, say the same when either is wrong, and never return contact details or office notes.

## MOUs and their files
- An administrator writes and approves the wording. The first draft in migration 0015 has parts in square brackets, and it cannot be approved until Merapath has decided them. An MOU cannot be sent before that.
- The text is fixed when it is sent. A trigger refuses any change to a signed or cancelled MOU. A renewal is the next version.
- Both sides sign on paper or with their own signing tool, and upload the PDF. No e-signature service is connected.
- Signed PDFs are the only files the app stores. The browser puts them in the private bucket `mou`, at `<school>/<mou>/<random>.pdf`. The bucket's rules let only the Principal of that school and the office add or open them, and nobody can replace or delete one from the app. `fileMou` then checks that the file arrived. Downloads use a link that works for one minute.
- An MOU has commercial terms, so mentors, Coordinators and teachers see only that it is signed.

## Induction and orientation
- The seven induction parts are in `src/lib/workspace/induction.ts`. The database stores only who read which part.
- Live sessions hold a link to the office's own meeting tool. Recordings and materials are links too.
- The seven onboarding steps are worked out from the records each time. They inform and never block.

## Adding a module
1. Write the migration and its tests, then run `npx supabase db reset` and `npx supabase test db`.
2. Add the module files and move the demo screen's markup into `components/`.
3. Replace `PhaseModulePage` in the route, then add the function types to `database.types.ts`.

## Testing with real sign-in
`npx supabase start`, put the printed URL and keys in `.env.local`, then `npm run db:seed-test`. For a hosted test project, set `FTSI_TEST_PROJECT` to its reference. The script stops on any project that holds other schools or people.
