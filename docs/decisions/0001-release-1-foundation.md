# ADR 0001: Release 1 Foundation Decisions

- **Status**: Accepted (Phase 1 baseline)
- **Date**: 2026-12-28
- **Source**: FTSI OS Software Development Blueprint (Chapters 2–17)

## Context
Release 1 must take a participating school from registration through onboarding, readiness audit, annual planning, activity management, reporting, evidence verification, mentor reviews and signed quarterly scorecards without paper, while guaranteeing strict cross-school isolation and counts-only student privacy.

## Decisions
1. **Stack**: Next.js 16 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4, Radix UI primitives, React Hook Form, Zod, Supabase PostgreSQL/Auth/RLS, Vitest.
2. **45-Table Schema**: All 45 tables from Blueprint Chapter 5 are implemented with composite `(school_id, parent_id)` foreign keys, CHECK constraints (e.g., `respondents >= 5`, `used <= timetabled`, `due_on <= starts_on + 30`, `https://` URLs, BR-10 media rule), generated `total_attendance` column, max-two-pillar-leads trigger, and immutable `audit_log`.
3. **RLS + Private Helper Schema + Public RPC Wrappers**: Security-definer RLS helper functions (`my_school_ids`, `has_internal_role`, `is_mfa_verified`, `has_school_role`, `is_school_mentor`, `can_act_as_principal`) live in private schema `app`. Workflow mutations execute in `app.*` and are exposed via thin `security invoker` `public.rpc_*` wrappers so fresh Supabase cloud projects work without dashboard PostgREST schema overrides.
4. **No Fake Data**: When Supabase environment variables are absent, screens display an explicit configuration banner and honest empty states rather than mock arrays or `localStorage` substitutes.
5. **Open Decisions Pending Confirmation**: Multi-pillar activity join table vs single `pillar_id`, verbatim Toolkit wording (T9–T26), and Blueprint D1–D10 decisions.
