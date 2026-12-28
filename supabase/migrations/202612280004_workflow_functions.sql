-- =============================================================================
-- FTSI OS Migration 0004: Protected workflow functions, audit log helper,
-- and working-day calculation (Blueprint Sections 2.2, 6.4, 7.1-7.7, 9.2)
--
-- All state transitions execute atomically inside SECURITY DEFINER functions
-- that validate session, role, school scope, current status, and business rules.
-- =============================================================================

-- Append an immutable audit log entry
create or replace function app.write_audit_log(
  p_school_id uuid,
  p_action text,
  p_entity text,
  p_entity_id uuid,
  p_before jsonb default null,
  p_after jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (actor_id, school_id, action, entity, entity_id, before, after)
  values ((select auth.uid()), p_school_id, p_action, p_entity, p_entity_id, p_before, p_after);
end;
$$;

-- Section 7.4: Working-day calculation (Monday to Saturday, excluding school holidays)
-- Example: Thu 15 Apr 2027 + 3 working days = Fri (1), Sat (2), Sun skipped, Mon 19 Apr (3).
create or replace function app.add_working_days(
  p_school_id uuid,
  p_start_date date,
  p_days int
)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_date date := p_start_date;
  v_counted int := 0;
  v_is_holiday boolean;
begin
  if p_days <= 0 then
    return p_start_date;
  end if;

  while v_counted < p_days loop
    v_date := v_date + 1;
    -- Postgres DOW: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
    if extract(dow from v_date) <> 0 then
      select exists (
        select 1
        from public.blocked_dates bd
        where bd.school_id = p_school_id
          and bd.kind = 'holiday'
          and v_date between bd.starts_on and bd.ends_on
      ) into v_is_holiday;

      if not v_is_holiday then
        v_counted := v_counted + 1;
      end if;
    end if;
  end loop;

  return v_date;
end;
$$;

-- BR-01: Activate a school only after every mandatory onboarding item is complete
create or replace function app.activate_school(p_school_id uuid)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school public.schools;
  v_missing int;
  v_before jsonb;
begin
  if not app.has_internal_role(array['ops']) then
    raise exception 'FORBIDDEN: Only Programme Operations may activate a school'
      using errcode = '42501';
  end if;

  select * into v_school from public.schools where id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;

  if v_school.status not in ('onboarding', 'paused') then
    raise exception 'RULE_BLOCKED: School must be in onboarding or paused state to activate'
      using errcode = '23514';
  end if;

  if v_school.status = 'onboarding' then
    select count(*) into v_missing
    from public.onboarding_items
    where school_id = p_school_id
      and is_mandatory = true
      and status <> 'completed';

    if v_missing > 0 then
      raise exception 'RULE_BLOCKED: % mandatory onboarding item(s) remain incomplete (BR-01)', v_missing
        using errcode = '23514';
    end if;
  end if;

  v_before := to_jsonb(v_school);

  update public.schools
  set status = 'active'
  where id = p_school_id
  returning * into v_school;

  perform app.write_audit_log(p_school_id, 'school.activated', 'schools', p_school_id, v_before, to_jsonb(v_school));
  return v_school;
end;
$$;

-- E2-01: Create a school and automatically seed its mandatory onboarding checklist
create or replace function app.create_school(
  p_id uuid,
  p_name text,
  p_board text,
  p_city text,
  p_state text,
  p_address text default null,
  p_udise_code text default null,
  p_registered_on date default current_date
)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school public.schools;
begin
  if not app.has_internal_role(array['ops', 'admin']) then
    raise exception 'FORBIDDEN: Only Operations or Admin may create schools'
      using errcode = '42501';
  end if;

  -- Idempotent create support (Section 9.1)
  select * into v_school from public.schools where id = p_id;
  if found then
    return v_school;
  end if;

  insert into public.schools (
    id, name, board, city, state, address, udise_code, status, registered_on, created_by
  )
  values (
    p_id, trim(p_name), trim(p_board), trim(p_city), trim(p_state),
    nullif(trim(coalesce(p_address, '')), ''),
    nullif(trim(coalesce(p_udise_code, '')), ''),
    'onboarding',
    coalesce(p_registered_on, current_date),
    (select auth.uid())
  )
  returning * into v_school;

  -- Standard mandatory onboarding items referenced in BR-01
  insert into public.onboarding_items (school_id, key, label, is_mandatory, created_by)
  values
    (v_school.id, 'agreement_signed', 'Signed school programme agreement on file', true, (select auth.uid())),
    (v_school.id, 'principal_assigned', 'Principal invited and active', true, (select auth.uid())),
    (v_school.id, 'coordinator_assigned', 'FTSI Coordinator appointed and active', true, (select auth.uid())),
    (v_school.id, 'session_opened', 'Active academic session configured with aggregate counts', true, (select auth.uid())),
    (v_school.id, 'classes_added', 'Class sections entered (aggregate boys/girls counts)', true, (select auth.uid())),
    (v_school.id, 'mentor_assigned', 'FTSI Mentor assignment approved by Programme Director', true, (select auth.uid())),
    (v_school.id, 'launch_date_set', 'Programme launch date agreed with school leadership', true, (select auth.uid())),
    (v_school.id, 'policy_acknowledged', 'Counts-and-links student privacy policy acknowledged', false, (select auth.uid()));

  perform app.write_audit_log(v_school.id, 'school.created', 'schools', v_school.id, null, to_jsonb(v_school));
  return v_school;
end;
$$;

-- E1-03: Update current user's own safe profile fields (name, phone, digest preference)
create or replace function app.update_my_profile(
  p_full_name text,
  p_phone text default null,
  p_digest_enabled boolean default true
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_before jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED: Sign in required' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles where id = (select auth.uid()) for update;
  if not found then
    raise exception 'NOT_FOUND: Profile not found' using errcode = 'P0002';
  end if;

  v_before := jsonb_build_object(
    'full_name', v_profile.full_name,
    'phone', v_profile.phone,
    'digest_enabled', v_profile.digest_enabled
  );

  update public.profiles
  set full_name = trim(p_full_name),
      phone = nullif(trim(coalesce(p_phone, '')), ''),
      digest_enabled = coalesce(p_digest_enabled, true),
      last_seen_at = now()
  where id = (select auth.uid())
  returning * into v_profile;

  perform app.write_audit_log(
    null,
    'profile.updated',
    'profiles',
    v_profile.id,
    v_before,
    jsonb_build_object(
      'full_name', v_profile.full_name,
      'phone', v_profile.phone,
      'digest_enabled', v_profile.digest_enabled
    )
  );
  return v_profile;
end;
$$;

-- E9-01: Mark a single notification as read (owner only)
create or replace function app.mark_notification_read(p_notification_id uuid)
returns public.notifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n public.notifications;
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED: Sign in required' using errcode = '28000';
  end if;

  update public.notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id
    and user_id = (select auth.uid())
  returning * into v_n;

  if not found then
    raise exception 'NOT_FOUND: Notification not found' using errcode = 'P0002';
  end if;

  return v_n;
end;
$$;

-- E1-04: End a school membership immediately and log the change
create or replace function app.end_school_membership(
  p_membership_id uuid,
  p_ends_on date default current_date
)
returns public.school_memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.school_memberships;
  v_before jsonb;
begin
  select * into v_m from public.school_memberships where id = p_membership_id for update;
  if not found then
    raise exception 'NOT_FOUND: Membership not found' using errcode = 'P0002';
  end if;

  if not (
    app.has_internal_role(array['admin', 'ops'])
    or app.has_school_role(v_m.school_id, array['coordinator', 'principal'])
  ) then
    raise exception 'FORBIDDEN: Not permitted to end this membership' using errcode = '42501';
  end if;

  v_before := to_jsonb(v_m);

  update public.school_memberships
  set status = 'ended',
      ends_on = greatest(v_m.starts_on, coalesce(p_ends_on, current_date))
  where id = p_membership_id
  returning * into v_m;

  perform app.write_audit_log(
    v_m.school_id,
    'membership.ended',
    'school_memberships',
    v_m.id,
    v_before,
    to_jsonb(v_m)
  );
  return v_m;
end;
$$;

-- E1-04: Grant time-boxed support access (max 24h, reason required)
create or replace function app.grant_support_access(
  p_school_id uuid,
  p_user_id uuid,
  p_reason text,
  p_hours int default 4
)
returns public.support_grants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_grant public.support_grants;
begin
  if not app.has_internal_role(array['admin']) then
    raise exception 'FORBIDDEN: Only Admin may create support grants' using errcode = '42501';
  end if;

  if p_hours < 1 or p_hours > 24 then
    raise exception 'VALIDATION: Support grant duration must be between 1 and 24 hours'
      using errcode = '22023';
  end if;

  insert into public.support_grants (school_id, user_id, reason, expires_at, created_by)
  values (p_school_id, p_user_id, trim(p_reason), now() + make_interval(hours => p_hours), (select auth.uid()))
  returning * into v_grant;

  perform app.write_audit_log(
    p_school_id,
    'support_grant.created',
    'support_grants',
    v_grant.id,
    null,
    jsonb_build_object('user_id', v_grant.user_id, 'reason', v_grant.reason, 'expires_at', v_grant.expires_at)
  );
  return v_grant;
end;
$$;

-- Grants for workflow functions
revoke execute on all functions in schema app from public;
grant execute on function app.is_mfa_verified() to authenticated, service_role;
grant execute on function app.my_school_ids() to authenticated, service_role;
grant execute on function app.has_internal_role(text[]) to authenticated, service_role;
grant execute on function app.has_school_role(uuid, text[]) to authenticated, service_role;
grant execute on function app.is_school_mentor(uuid) to authenticated, service_role;
grant execute on function app.can_act_as_principal(uuid) to authenticated, service_role;
grant execute on function app.add_working_days(uuid, date, int) to authenticated, service_role;
grant execute on function app.activate_school(uuid) to authenticated, service_role;
grant execute on function app.create_school(uuid, text, text, text, text, text, text, date) to authenticated, service_role;
grant execute on function app.update_my_profile(text, text, boolean) to authenticated, service_role;
grant execute on function app.mark_notification_read(uuid) to authenticated, service_role;
grant execute on function app.end_school_membership(uuid, date) to authenticated, service_role;
grant execute on function app.grant_support_access(uuid, uuid, text, int) to authenticated, service_role;
