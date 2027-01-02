# FTSI OS — Architecture & Setup Guide

FTSI OS is the multi-school programme management platform for the **Future Tech School Initiative (FTSI)** operated by **Merapath Education Limited**. It is built strictly against the *FTSI OS Software Development Blueprint* (28 Dec 2026).

## Architecture Overview

Every request passes two independent security checks before reaching school data:
1. **Application layer (Next.js 16 App Router)** — verifies signed-in user session, role permissions, MFA assurance level (`aal2`) for internal roles, and validates inputs with Zod.
2. **Database layer (Supabase PostgreSQL, Mumbai region)** — enforces Row Level Security (RLS) across all 58 tables, composite `(school_id, parent_id)` foreign keys, immutable `audit_log` triggers, and protected `SECURITY DEFINER` transition functions.

### Strict Release 1 Privacy Boundary
Release 1 is strictly **counts-and-links only**. No table stores:
- Student names
- Student contact details
- Student photographs
- Student login accounts
- Cyber-incident details

Student media must remain in the school's own drive and be referenced via a verified `https://` link with consent confirmed (BR-10).

## Technology Stack
- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript (`strict: true`)
- **Styling & UI**: Tailwind CSS v4, Radix UI / shadcn-style primitives
- **Forms & Validation**: React Hook Form + Zod
- **Database & Auth**: Supabase PostgreSQL + Auth + MFA + RLS (58 tables)
- **Testing**: Vitest (rule & calculation tests), pgTAP (RLS isolation tests), Playwright (E2E journeys — Phase 6)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment configuration:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Mumbai-region Supabase project values (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and server-only keys (`SUPABASE_SERVICE_ROLE_KEY`, `CRON_JOB_SECRET`).
3. Apply migrations & reference seed data to your Supabase project (in order):
   - `supabase/migrations/202612280001_extensions_and_schemas.sql`
   - `supabase/migrations/202612280002_core_tables.sql`
   - `supabase/migrations/202612280003_rls_and_security.sql`
   - `supabase/migrations/202612280004_workflow_functions.sql`
   - `supabase/migrations/202612280005_public_rpc_api.sql`
   - `supabase/migrations/202612300006_live_schools_mentors_team.sql`
   - `supabase/migrations/202612300007_school_registration.sql`
   - `supabase/migrations/202612300008_invitations_and_setup.sql`
   - `supabase/migrations/202612300009_readiness_audit.sql`
   - `supabase/migrations/202612300010_year_plan_and_tasks.sql`
   - `supabase/migrations/202612300011_activities_and_reports.sql`
   - `supabase/migrations/202612300012_support_and_reminders.sql`
   - `supabase/migrations/202612300013_scorecards_and_year_end.sql`
   - `supabase/migrations/202701020014_registration_survey_and_review.sql`
   - `supabase/migrations/202701020015_mou.sql` (also creates the private storage bucket `mou`)
   - `supabase/migrations/202701020016_induction_and_orientation.sql`
   - `supabase/seed/001_reference_data.sql`
   - `supabase/seed/002_toolkit_2026_2.sql`
   - `supabase/seed/003_year_2026_2.sql`
4. Run verification checks:
   ```bash
   npm run check
   npm run build
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```

## Scripts
- `npm run dev` — Start local dev server
- `npm run typecheck` — Strict TypeScript check
- `npm run lint` — ESLint check
- `npm run test` — Run Vitest unit & business-rule tests
- `npm run build` — Production build verification
- `npx supabase start` — Local Supabase with the migrations and reference data (needs Docker)
- `npx supabase test db` — Cross-school isolation and workflow tests
- `npm run db:seed-test` — Two fictional schools and one person per role, for a local or test project only
- `npm run db:types` — Regenerate Supabase TypeScript schema types
