-- =============================================================================
-- FTSI OS Migration 0003: Row Level Security (RLS), helpers & access policies
-- Blueprint Chapter 4 & Chapter 6 (Section 6.2)
--
-- Core rules:
--  1. Every school-scoped table is CLOSED by default.
--  2. Direct INSERT/UPDATE/DELETE are revoked from anon & authenticated on
--     workflow tables; writes flow through validated SECURITY DEFINER functions.
--  3. app.has_internal_role() checks MFA assurance level (aal2) for internal roles.
--  4. Mentor access automatically starts and ends with assignment dates.
--  5. Support grants expire within 24 hours.
-- =============================================================================

-- Check whether current JWT session satisfied two-step sign-in (MFA aal2)
create or replace function app.is_mfa_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;

-- Return all school IDs where the current authenticated user has active access
-- (via active school_memberships, active mentor_assignments within date bounds,
-- or active non-expired support_grants).
create or replace function app.my_school_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.school_id
  from public.school_memberships m
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and m.starts_on <= current_date
    and (m.ends_on is null or m.ends_on >= current_date)
  union
  select a.school_id
  from public.mentor_assignments a
  where a.mentor_id = (select auth.uid())
    and a.status = 'active'
    and a.starts_on <= current_date
    and (a.ends_on is null or a.ends_on >= current_date)
    and app.is_mfa_verified()
  union
  select g.school_id
  from public.support_grants g
  where g.user_id = (select auth.uid())
    and g.expires_at > now()
    and app.is_mfa_verified();
$$;

-- Check if current user holds any active internal role AND has completed MFA.
create or replace function app.has_internal_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.internal_roles r
    where r.user_id = (select auth.uid())
      and r.role = any(p_roles)
      and r.is_active = true
      and r.starts_on <= current_date
      and (r.ends_on is null or r.ends_on >= current_date)
      and app.is_mfa_verified()
  );
$$;

-- Check if current user has a specific active school role at p_school_id
create or replace function app.has_school_role(p_school_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.school_memberships m
    where m.school_id = p_school_id
      and m.user_id = (select auth.uid())
      and m.role = any(p_roles)
      and m.status = 'active'
      and m.starts_on <= current_date
      and (m.ends_on is null or m.ends_on >= current_date)
  );
$$;

-- Check if current user is the active assigned mentor for p_school_id today
create or replace function app.is_school_mentor(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.mentor_assignments a
    where a.school_id = p_school_id
      and a.mentor_id = (select auth.uid())
      and a.status = 'active'
      and a.starts_on <= current_date
      and (a.ends_on is null or a.ends_on >= current_date)
      and app.is_mfa_verified()
  );
$$;

-- Check if current user is acting approver (principal or active delegate)
create or replace function app.can_act_as_principal(p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.has_school_role(p_school_id, array['principal'])
    or exists (
      select 1
      from public.approval_delegations d
      join public.school_memberships m
        on m.school_id = d.school_id
       and m.user_id = d.from_user_id
       and m.role = 'principal'
       and m.status = 'active'
      where d.school_id = p_school_id
        and d.to_user_id = (select auth.uid())
        and d.starts_on <= current_date
        and d.ends_on >= current_date
    );
$$;

-- Helper: enable RLS and revoke all direct privileges from anon/authenticated
do $$
declare
  t text;
begin
  foreach t in array array[
    'schools', 'profiles', 'internal_roles', 'school_memberships',
    'invitations', 'approval_delegations', 'support_grants',
    'pillars', 'audit_questions', 'pillar_level_texts', 'activity_templates',
    'capsules', 'target_templates', 'evidence_requirements',
    'academic_sessions', 'class_sections', 'mentor_assignments', 'files',
    'onboarding_items', 'pillar_leads', 'club_chapters',
    'audits', 'audit_answers', 'audit_levels', 'survey_totals',
    'blocked_dates', 'annual_plans', 'plan_targets',
    'activities', 'activity_sections', 'activity_checks', 'activity_reports',
    'evidence_items', 'lab_period_logs',
    'check_ins', 'visits', 'visit_pillar_notes', 'actions',
    'recovery_plans', 'indicator_entries', 'scorecards', 'scorecard_values',
    'notifications', 'audit_log', 'settings'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('revoke all on public.%I from anon, authenticated;', t);
    execute format('grant select on public.%I to authenticated;', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Reference data (read-only for authenticated users; admin updates via RPC)
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'pillars', 'audit_questions', 'pillar_level_texts', 'activity_templates',
    'capsules', 'target_templates', 'evidence_requirements'
  ]
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (true);',
      t || '_read', t
    );
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- profiles: own profile, fellow members of shared schools, or internal staff
-- -----------------------------------------------------------------------------
create policy profiles_read on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select app.has_internal_role(array['admin', 'programme', 'ops']))
    or exists (
      select 1 from public.school_memberships m
      where m.user_id = public.profiles.id
        and m.school_id in (select app.my_school_ids())
    )
    or exists (
      select 1 from public.mentor_assignments a
      where a.mentor_id = public.profiles.id
        and a.school_id in (select app.my_school_ids())
    )
  );

-- Allow users to update ONLY safe fields of their own profile via grant or RPC.
-- Keeping writes through RPC guarantees no privilege escalation.

-- -----------------------------------------------------------------------------
-- internal_roles: own roles, or admin/programme/ops
-- -----------------------------------------------------------------------------
create policy internal_roles_read on public.internal_roles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select app.has_internal_role(array['admin', 'programme', 'ops']))
  );

-- -----------------------------------------------------------------------------
-- schools: active school members, assigned mentor, or internal oversight
-- -----------------------------------------------------------------------------
create policy schools_read on public.schools
  for select to authenticated
  using (
    id in (select app.my_school_ids())
    or (select app.has_internal_role(array['admin', 'programme', 'ops']))
  );

-- -----------------------------------------------------------------------------
-- Standard school-scoped read policies (internal oversight + active school access)
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'school_memberships', 'approval_delegations', 'support_grants',
    'academic_sessions', 'class_sections', 'mentor_assignments', 'files',
    'onboarding_items', 'pillar_leads', 'club_chapters',
    'audits', 'audit_answers', 'audit_levels', 'survey_totals',
    'blocked_dates', 'annual_plans', 'plan_targets',
    'activities', 'activity_sections', 'activity_checks', 'activity_reports',
    'evidence_items', 'lab_period_logs',
    'actions', 'recovery_plans', 'indicator_entries',
    'scorecards', 'scorecard_values'
  ]
  loop
    execute format(
      $p$
      create policy %I on public.%I
        for select to authenticated
        using (
          school_id in (select app.my_school_ids())
          or (select app.has_internal_role(array['admin', 'programme', 'ops']))
        );
      $p$,
      t || '_read', t
    );
  end loop;
end $$;

-- Check-ins, visits, visit_pillar_notes: restricted per permission matrix
-- (mentor, principal, coordinator, and internal oversight; not pillar_lead/teacher)
do $$
declare
  t text;
begin
  foreach t in array array['check_ins', 'visits', 'visit_pillar_notes']
  loop
    execute format(
      $p$
      create policy %I on public.%I
        for select to authenticated
        using (
          (select app.has_internal_role(array['admin', 'programme', 'ops']))
          or (select app.is_school_mentor(school_id))
          or (select app.has_school_role(school_id, array['principal', 'coordinator']))
        );
      $p$,
      t || '_read', t
    );
  end loop;
end $$;

-- invitations: admin/ops/programme see all; coordinators/principals see own school
create policy invitations_read on public.invitations
  for select to authenticated
  using (
    (select app.has_internal_role(array['admin', 'programme', 'ops']))
    or (
      school_id is not null
      and (select app.has_school_role(school_id, array['principal', 'coordinator']))
    )
  );

-- notifications: strictly own notifications
create policy notifications_read on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

-- audit_log: strictly admin and programme (per Section 4.1 permission matrix)
create policy audit_log_read on public.audit_log
  for select to authenticated
  using ((select app.has_internal_role(array['admin', 'programme'])));

-- settings: strictly admin
create policy settings_read on public.settings
  for select to authenticated
  using ((select app.has_internal_role(array['admin'])));

-- Re-affirm function execute permissions
revoke execute on all functions in schema app from public;
grant execute on function app.is_mfa_verified() to authenticated, service_role;
grant execute on function app.my_school_ids() to authenticated, service_role;
grant execute on function app.has_internal_role(text[]) to authenticated, service_role;
grant execute on function app.has_school_role(uuid, text[]) to authenticated, service_role;
grant execute on function app.is_school_mentor(uuid) to authenticated, service_role;
grant execute on function app.can_act_as_principal(uuid) to authenticated, service_role;
