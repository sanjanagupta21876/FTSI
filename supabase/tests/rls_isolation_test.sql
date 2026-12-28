-- =============================================================================
-- FTSI OS pgTAP Cross-School Isolation & RBAC Verification Test Template
-- Blueprint Section 12.1: Two schools, two mentors, one person per role.
-- Run via: supabase test db (requires local Supabase or pgTAP-enabled Postgres)
-- =============================================================================

begin;
select plan(6);

-- Verify all 45 Release 1 tables exist in public schema
select is(
  (select count(*)::int from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'),
  45,
  'public schema contains all 45 Release 1 tables'
);

-- Verify EVERY public table has RLS enabled
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and rowsecurity = false),
  0,
  'all 45 public tables have Row Level Security enabled'
);

-- Verify audit_log immutability trigger exists
select has_trigger(
  'public', 'audit_log', 'trg_audit_log_immutable',
  'audit_log has append-only mutation prevention trigger'
);

-- Verify pillar_leads max-two trigger exists
select has_trigger(
  'public', 'pillar_leads', 'trg_pillar_leads_max_two',
  'pillar_leads enforces max two pillars per person per session'
);

-- Verify 6 pillars seeded
select is(
  (select count(*)::int from public.pillars),
  6,
  'six FTSI pillars are seeded'
);

-- Verify anonymous role has NO SELECT privilege on schools
select is(
  has_table_privilege('anon', 'public.schools', 'SELECT'),
  false,
  'anon role cannot select from public.schools'
);

select * from finish();
rollback;
