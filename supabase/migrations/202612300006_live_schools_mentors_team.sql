-- =============================================================================
-- FTSI OS Migration 0006: Live schools, mentor assignment, team and classes
--
-- Adds the protected functions the first live screens call. The rules match
-- src/lib/demo/engine.ts, so Demo Mode and the live app behave the same way.
-- Every function checks role and school scope before it looks at the record,
-- so a person outside the school cannot learn whether the record exists.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helpers (internal: never granted to authenticated)
-- -----------------------------------------------------------------------------

-- Today's date in India. current_date follows the server clock (UTC on Supabase).
create or replace function app.today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

-- Trimmed, bounded free text without personal contact details (counts and links only).
create or replace function app.clean_text(p_value text, p_label text, p_min int, p_max int)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := trim(coalesce(p_value, ''));
begin
  if char_length(v) < p_min then
    raise exception 'VALIDATION: % needs at least % characters.', p_label, p_min using errcode = '22023';
  end if;
  if char_length(v) > p_max then
    raise exception 'VALIDATION: % can have at most % characters.', p_label, p_max using errcode = '22023';
  end if;
  if v ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' or v ~ '(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)' then
    raise exception 'VALIDATION: % contains an email address or phone number. Remove personal contact details.', p_label
      using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function app.check_count(p_value int, p_label text, p_max int)
returns int
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value < 0 or p_value > p_max then
    raise exception 'VALIDATION: % must be a whole number from 0 to %.', p_label, p_max using errcode = '22023';
  end if;
  return p_value;
end;
$$;

-- In-app notification. Nobody is notified about their own action.
create or replace function app.notify(
  p_user_id uuid,
  p_school_id uuid,
  p_event text,
  p_title text,
  p_path text,
  p_priority text default 'normal'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null or p_user_id is not distinct from (select auth.uid()) then
    return;
  end if;
  insert into public.notifications (user_id, school_id, event, title, path, priority, dedupe_key, created_by)
  values (p_user_id, p_school_id, p_event, p_title, p_path, p_priority,
          p_event || ':' || gen_random_uuid(), (select auth.uid()));
end;
$$;

create or replace function app.notify_internal(p_role text, p_school_id uuid, p_event text, p_title text, p_path text)
returns void
language sql
security definer
set search_path = ''
as $$
  select app.notify(r.user_id, p_school_id, p_event, p_title, p_path)
  from public.internal_roles r
  join public.profiles p on p.id = r.user_id and p.is_active
  where r.role = p_role
    and r.is_active
    and r.starts_on <= app.today()
    and (r.ends_on is null or r.ends_on >= app.today());
$$;

create or replace function app.notify_school_role(
  p_school_id uuid, p_role text, p_event text, p_title text, p_path text, p_priority text default 'normal'
)
returns void
language sql
security definer
set search_path = ''
as $$
  select app.notify(m.user_id, p_school_id, p_event, p_title, p_path, p_priority)
  from public.school_memberships m
  where m.school_id = p_school_id and m.role = p_role and m.status = 'active';
$$;

create or replace function app.current_session(p_school_id uuid)
returns public.academic_sessions
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.academic_sessions;
begin
  select * into v from public.academic_sessions where school_id = p_school_id and status = 'active';
  if not found then
    raise exception 'RULE_BLOCKED: Set the academic session first.' using errcode = '23514';
  end if;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Setup items the system can verify for itself. Triggers keep them true whichever
-- function changed the underlying record.
-- -----------------------------------------------------------------------------
create or replace function app.sync_onboarding(p_school_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.onboarding_items i
  set status = case when f.done then 'completed' else 'pending' end,
      completed_at = case when f.done then now() end,
      completed_by = null
  from (values
    ('principal_assigned', exists (
      select 1 from public.school_memberships m
      where m.school_id = p_school_id and m.role = 'principal' and m.status = 'active')),
    ('coordinator_assigned', exists (
      select 1 from public.school_memberships m
      where m.school_id = p_school_id and m.role = 'coordinator' and m.status = 'active')),
    ('session_opened', exists (
      select 1 from public.academic_sessions s
      where s.school_id = p_school_id and s.status = 'active' and s.teacher_count > 0)),
    ('classes_added', exists (
      select 1 from public.class_sections c
      join public.academic_sessions s on s.id = c.session_id and s.status = 'active'
      where c.school_id = p_school_id)),
    ('mentor_assigned', exists (
      select 1 from public.mentor_assignments a
      where a.school_id = p_school_id and a.status = 'active'))
  ) as f(key, done)
  where i.school_id = p_school_id
    and i.key = f.key
    and f.done <> (i.status = 'completed')
    and exists (select 1 from public.schools s where s.id = p_school_id and s.status = 'onboarding');
end;
$$;

create or replace function app.sync_onboarding_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.sync_onboarding(case when tg_op = 'DELETE' then old.school_id else new.school_id end);
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['school_memberships', 'academic_sessions', 'class_sections', 'mentor_assignments']
  loop
    execute format(
      'create trigger trg_%I_sync_onboarding after insert or update or delete on public.%I for each row execute function app.sync_onboarding_trigger();',
      t, t
    );
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- One mentor on any given day. The first index allowed a single active row, which
-- also refused a change agreed for a future date. Ranges allow that and stay strict.
-- -----------------------------------------------------------------------------
create extension if not exists btree_gist;
drop index public.idx_mentor_assignments_one_active;
alter table public.mentor_assignments
  add constraint mentor_assignments_one_per_day
  exclude using gist (school_id with =, daterange(starts_on, ends_on, '[]') with &&)
  where (status = 'active');
create unique index idx_mentor_assignments_one_proposed
  on public.mentor_assignments (school_id)
  where status = 'proposed';

-- -----------------------------------------------------------------------------
-- Schools
-- -----------------------------------------------------------------------------

-- Opens or changes the April to March session. Callers check permission.
create or replace function app.write_session(p_school_id uuid, p_start_year int, p_teacher_count int)
returns public.academic_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.academic_sessions;
  v_before jsonb;
  v_this_year int := extract(year from app.today() - interval '3 months')::int;
begin
  if p_start_year is null or p_start_year not between v_this_year and v_this_year + 1 then
    raise exception 'VALIDATION: Choose the current or the next academic session.' using errcode = '22023';
  end if;

  select * into v from public.academic_sessions where school_id = p_school_id and status = 'active' for update;
  v_before := case when found then to_jsonb(v) end;

  if v.id is null then
    insert into public.academic_sessions (school_id, label, starts_on, ends_on, status, teacher_count, created_by)
    values (
      p_school_id, p_start_year || '–' || right((p_start_year + 1)::text, 2),
      make_date(p_start_year, 4, 1), make_date(p_start_year + 1, 3, 31), 'active',
      app.check_count(coalesce(p_teacher_count, 0), 'Number of teachers', 1000), (select auth.uid())
    )
    returning * into v;
  else
    update public.academic_sessions
    set label = p_start_year || '–' || right((p_start_year + 1)::text, 2),
        starts_on = make_date(p_start_year, 4, 1),
        ends_on = make_date(p_start_year + 1, 3, 31),
        teacher_count = app.check_count(coalesce(p_teacher_count, teacher_count), 'Number of teachers', 1000)
    where id = v.id
    returning * into v;
  end if;

  perform app.write_audit_log(p_school_id, 'session.updated', 'academic_sessions', v.id, v_before, to_jsonb(v));
  return v;
end;
$$;

-- Registers a school with its setup checklist and this year's session in one step.
create or replace function app.register_school(
  p_id uuid, p_name text, p_board text, p_city text, p_state text, p_udise_code text, p_teacher_count int
)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school public.schools;
  v_code text := upper(app.clean_text(p_udise_code, 'School code', 4, 20));
begin
  if not app.has_internal_role(array['ops', 'admin']) then
    raise exception 'FORBIDDEN: Only Operations or Admin may create schools' using errcode = '42501';
  end if;

  -- Sending the same form twice returns the school that was created the first time.
  select * into v_school from public.schools where id = p_id;
  if found then
    return v_school;
  end if;

  if exists (select 1 from public.schools where upper(udise_code) = v_code) then
    raise exception 'CONFLICT: A school with this code is already registered.' using errcode = '23505';
  end if;

  v_school := app.create_school(
    p_id,
    app.clean_text(p_name, 'School name', 3, 120),
    app.clean_text(p_board, 'Board', 2, 40),
    app.clean_text(p_city, 'City', 2, 60),
    app.clean_text(p_state, 'State', 2, 60),
    null, v_code, app.today()
  );
  perform app.write_session(p_id, extract(year from app.today() - interval '3 months')::int, p_teacher_count);
  perform app.notify_internal('ops', p_id, 'school_created', 'Set up ' || v_school.name, '/admin/schools/' || p_id);
  return v_school;
end;
$$;

create or replace function app.update_school(
  p_school_id uuid, p_name text, p_board text, p_city text, p_state text, p_teacher_count int
)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.schools;
  v_before jsonb;
begin
  if not app.has_internal_role(array['ops', 'admin']) then
    raise exception 'FORBIDDEN: Only Operations or Admin may edit a school' using errcode = '42501';
  end if;
  select * into v from public.schools where id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if v.status = 'closed' then
    raise exception 'RULE_BLOCKED: This school is closed. Its records are read-only.' using errcode = '23514';
  end if;

  v_before := to_jsonb(v);
  update public.schools
  set name = app.clean_text(p_name, 'School name', 3, 120),
      board = app.clean_text(p_board, 'Board', 2, 40),
      city = app.clean_text(p_city, 'City', 2, 60),
      state = app.clean_text(p_state, 'State', 2, 60)
  where id = p_school_id
  returning * into v;

  update public.academic_sessions
  set teacher_count = app.check_count(p_teacher_count, 'Number of teachers', 1000)
  where school_id = p_school_id and status = 'active';

  perform app.write_audit_log(p_school_id, 'school.updated', 'schools', p_school_id, v_before,
    to_jsonb(v) || jsonb_build_object('teacher_count', p_teacher_count));
  return v;
end;
$$;

create or replace function app.set_academic_session(p_school_id uuid, p_start_year int)
returns public.academic_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if not app.has_internal_role(array['ops']) then
    raise exception 'FORBIDDEN: Only Programme Operations may set the session' using errcode = '42501';
  end if;
  select status into v_status from public.schools where id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if v_status <> 'onboarding' then
    raise exception 'RULE_BLOCKED: The session can only be changed while the school is being set up.' using errcode = '23514';
  end if;
  return app.write_session(p_school_id, p_start_year, null);
end;
$$;

create or replace function app.set_onboarding_item(p_item_id uuid, p_done boolean)
returns public.onboarding_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.onboarding_items;
  v_before jsonb;
  v_status text;
begin
  if not app.has_internal_role(array['ops']) then
    raise exception 'FORBIDDEN: Only Programme Operations may update setup items' using errcode = '42501';
  end if;
  select * into v from public.onboarding_items where id = p_item_id for update;
  if not found then
    raise exception 'NOT_FOUND: Setup item not found' using errcode = 'P0002';
  end if;
  select status into v_status from public.schools where id = v.school_id;
  if v_status <> 'onboarding' then
    raise exception 'RULE_BLOCKED: Setup is already complete.' using errcode = '23514';
  end if;
  if v.key not in ('agreement_signed', 'launch_date_set', 'policy_acknowledged') then
    raise exception 'RULE_BLOCKED: This item completes by itself when the underlying record exists.' using errcode = '23514';
  end if;

  v_before := to_jsonb(v);
  update public.onboarding_items
  set status = case when p_done then 'completed' else 'pending' end,
      completed_by = case when p_done then (select auth.uid()) end,
      completed_at = case when p_done then now() end
  where id = p_item_id
  returning * into v;
  perform app.write_audit_log(v.school_id, 'onboarding.updated', 'onboarding_items', v.id, v_before, to_jsonb(v));
  return v;
end;
$$;

create or replace function app.set_school_status(p_school_id uuid, p_status text, p_reason text)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.schools;
  v_before jsonb;
  v_reason text;
begin
  if not app.has_internal_role(array['ops', 'admin']) then
    raise exception 'FORBIDDEN: Only Operations or Admin may pause a school' using errcode = '42501';
  end if;
  select * into v from public.schools where id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if not ((v.status = 'active' and p_status = 'paused') or (v.status = 'paused' and p_status = 'active')) then
    raise exception 'RULE_BLOCKED: This status change is not available.' using errcode = '23514';
  end if;

  v_reason := app.clean_text(p_reason, 'Reason', 5, 300);
  v_before := to_jsonb(v);
  update public.schools set status = p_status where id = p_school_id returning * into v;
  perform app.write_audit_log(p_school_id, 'school.' || case p_status when 'active' then 'reactivated' else 'paused' end,
    'schools', p_school_id, v_before, to_jsonb(v) || jsonb_build_object('reason', v_reason));
  return v;
end;
$$;

-- Replaces the first version: only a school in setup is activated here (a paused one needs a
-- written reason, above), the message is plain, and the school team and mentor are told.
create or replace function app.activate_school(p_school_id uuid)
returns public.schools
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.schools;
  v_before jsonb;
  v_open int;
begin
  if not app.has_internal_role(array['ops']) then
    raise exception 'FORBIDDEN: Only Programme Operations may activate a school' using errcode = '42501';
  end if;
  select * into v from public.schools where id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if v.status <> 'onboarding' then
    raise exception 'RULE_BLOCKED: Only a school in onboarding can be activated.' using errcode = '23514';
  end if;
  select count(*) into v_open from public.onboarding_items
  where school_id = p_school_id and is_mandatory and status <> 'completed';
  if v_open > 0 then
    raise exception 'RULE_BLOCKED: %', case v_open
      when 1 then '1 mandatory setup item is still open.'
      else v_open || ' mandatory setup items are still open.' end using errcode = '23514';
  end if;

  v_before := to_jsonb(v);
  update public.schools set status = 'active' where id = p_school_id returning * into v;
  perform app.write_audit_log(p_school_id, 'school.activated', 'schools', p_school_id, v_before, to_jsonb(v));
  perform app.notify_school_role(p_school_id, 'coordinator', 'school_activated',
    'Your school is active. Start the readiness audit.', '/school/' || p_school_id || '/audit', 'high');
  perform app.notify(a.mentor_id, p_school_id, 'school_activated', v.name || ' is active', '/mentor/schools/' || p_school_id)
  from public.mentor_assignments a
  where a.school_id = p_school_id and a.status = 'active'
    and app.today() between a.starts_on and coalesce(a.ends_on, app.today());
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Team and classes: Principal and Coordinator, while the school is being set up or
-- active. Operations may also enter classes during setup.
-- -----------------------------------------------------------------------------
create or replace function app.require_team_editor(p_school_id uuid, p_ops_during_setup boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member boolean := app.has_school_role(p_school_id, array['principal', 'coordinator']);
  v_status text;
begin
  if not v_member and not (p_ops_during_setup and app.has_internal_role(array['ops'])) then
    raise exception 'FORBIDDEN: Not permitted for this school' using errcode = '42501';
  end if;
  select status into v_status from public.schools where id = p_school_id for update;
  if v_status is null then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if v_status = 'paused' then
    raise exception 'RULE_BLOCKED: This school is paused. Reactivate it before making changes.' using errcode = '23514';
  end if;
  if v_status not in ('onboarding', 'active') or (not v_member and v_status <> 'onboarding') then
    raise exception 'RULE_BLOCKED: This school cannot be changed now.' using errcode = '23514';
  end if;
end;
$$;

create or replace function app.recount_students(p_session_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.academic_sessions
  set student_count = (
    select coalesce(sum(girls_count + boys_count), 0) from public.class_sections where session_id = p_session_id
  )
  where id = p_session_id;
$$;

create or replace function app.add_class_section(
  p_school_id uuid, p_grade int, p_section text, p_girls int, p_boys int
)
returns public.class_sections
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.class_sections;
  v_session public.academic_sessions;
  v_section text := upper(trim(coalesce(p_section, '')));
begin
  perform app.require_team_editor(p_school_id, true);
  v_session := app.current_session(p_school_id);
  if p_grade is null or p_grade not between 1 and 12 then
    raise exception 'VALIDATION: Grade must be between 1 and 12.' using errcode = '22023';
  end if;
  if v_section !~ '^[A-Z]$' then
    raise exception 'VALIDATION: Section must be a single letter.' using errcode = '22023';
  end if;
  if exists (select 1 from public.class_sections where session_id = v_session.id and grade = p_grade and section = v_section) then
    raise exception 'CONFLICT: Grade % already exists.', p_grade || v_section using errcode = '23505';
  end if;

  insert into public.class_sections (school_id, session_id, grade, section, girls_count, boys_count, created_by)
  values (p_school_id, v_session.id, p_grade, v_section,
          app.check_count(p_girls, 'Girls', 200), app.check_count(p_boys, 'Boys', 200), (select auth.uid()))
  returning * into v;
  perform app.recount_students(v_session.id);
  perform app.write_audit_log(p_school_id, 'class_section.added', 'class_sections', v.id, null, to_jsonb(v));
  return v;
end;
$$;

create or replace function app.remove_class_section(p_school_id uuid, p_id uuid)
returns public.class_sections
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.class_sections;
begin
  perform app.require_team_editor(p_school_id, true);
  select * into v from public.class_sections where id = p_id and school_id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: Class section not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.activity_sections where class_section_id = p_id) then
    raise exception 'RULE_BLOCKED: Grade % is used by an activity and must be kept.', v.grade || v.section using errcode = '23514';
  end if;
  delete from public.class_sections where id = p_id;
  perform app.recount_students(v.session_id);
  perform app.write_audit_log(p_school_id, 'class_section.removed', 'class_sections', p_id, to_jsonb(v), null);
  return v;
end;
$$;

create or replace function app.require_staff(p_school_id uuid, p_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.school_memberships
    where school_id = p_school_id and user_id = p_user_id and status = 'active'
  ) then
    raise exception 'VALIDATION: Choose a person from this school''s active team.' using errcode = '22023';
  end if;
end;
$$;

-- p_user_id null removes the lead.
create or replace function app.set_pillar_lead(p_school_id uuid, p_pillar_number int, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.academic_sessions;
  v_pillar public.pillars;
  v_old uuid;
begin
  perform app.require_team_editor(p_school_id);
  v_session := app.current_session(p_school_id);
  select * into v_pillar from public.pillars where number = p_pillar_number;
  if not found then
    raise exception 'NOT_FOUND: Pillar not found' using errcode = 'P0002';
  end if;
  select user_id into v_old from public.pillar_leads where session_id = v_session.id and pillar_id = v_pillar.id;
  if v_old is not distinct from p_user_id then
    return;
  end if;

  if p_user_id is null then
    delete from public.pillar_leads where session_id = v_session.id and pillar_id = v_pillar.id;
  else
    perform app.require_staff(p_school_id, p_user_id);
    if (select count(*) from public.pillar_leads
        where session_id = v_session.id and user_id = p_user_id and pillar_id <> v_pillar.id) >= 2 then
      raise exception 'RULE_BLOCKED: One person can lead at most two pillars.' using errcode = '23514';
    end if;
    insert into public.pillar_leads (school_id, session_id, pillar_id, user_id, created_by)
    values (p_school_id, v_session.id, v_pillar.id, p_user_id, (select auth.uid()))
    on conflict (session_id, pillar_id) do update set user_id = excluded.user_id;
    perform app.notify(p_user_id, p_school_id, 'pillar_lead_set',
      'You now lead Pillar ' || v_pillar.number || ': ' || v_pillar.name,
      '/school/' || p_school_id || '/pillars/' || v_pillar.number);
  end if;

  perform app.write_audit_log(p_school_id, 'pillar_lead.updated', 'pillar_leads', v_pillar.id,
    jsonb_build_object('pillar', v_pillar.number, 'user_id', v_old),
    jsonb_build_object('pillar', v_pillar.number, 'user_id', p_user_id));
end;
$$;

-- p_id null adds a club. Clubs name a teacher only, never student members.
create or replace function app.save_club(
  p_school_id uuid, p_id uuid, p_name text, p_champion_id uuid, p_meeting_day text
)
returns public.club_chapters
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.club_chapters;
  v_before jsonb;
  v_name text;
begin
  perform app.require_team_editor(p_school_id);
  v_name := app.clean_text(p_name, 'Club name', 3, 80);
  if p_meeting_day is null or p_meeting_day not in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday') then
    raise exception 'VALIDATION: Choose a meeting day.' using errcode = '22023';
  end if;
  perform app.require_staff(p_school_id, p_champion_id);

  if p_id is null then
    insert into public.club_chapters (school_id, session_id, name, teacher_champion_id, meeting_day, created_by)
    values (p_school_id, (app.current_session(p_school_id)).id, v_name, p_champion_id, p_meeting_day, (select auth.uid()))
    returning * into v;
  else
    select * into v from public.club_chapters where id = p_id and school_id = p_school_id for update;
    if not found then
      raise exception 'NOT_FOUND: Club not found' using errcode = 'P0002';
    end if;
    v_before := to_jsonb(v);
    update public.club_chapters
    set name = v_name, teacher_champion_id = p_champion_id, meeting_day = p_meeting_day
    where id = p_id
    returning * into v;
  end if;

  perform app.write_audit_log(p_school_id, case when p_id is null then 'club.added' else 'club.updated' end,
    'club_chapters', v.id, v_before, to_jsonb(v));
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Mentor assignment: Operations proposes, the Programme Director decides.
-- -----------------------------------------------------------------------------
create or replace function app.propose_mentor(p_school_id uuid, p_mentor_id uuid, p_starts_on date, p_note text default null)
returns public.mentor_assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mentor_assignments;
  v_school public.schools;
  v_session public.academic_sessions;
begin
  if not app.has_internal_role(array['ops']) then
    raise exception 'FORBIDDEN: Only Programme Operations may propose a mentor' using errcode = '42501';
  end if;
  select * into v_school from public.schools where id = p_school_id for update;
  if not found then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if v_school.status = 'closed' then
    raise exception 'RULE_BLOCKED: This school is closed. Its records are read-only.' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.internal_roles r
    join public.profiles p on p.id = r.user_id and p.is_active
    where r.user_id = p_mentor_id and r.role = 'mentor' and r.is_active
      and (r.ends_on is null or r.ends_on >= app.today())
  ) then
    raise exception 'VALIDATION: Choose an active mentor.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.mentor_assignments
    where school_id = p_school_id and mentor_id = p_mentor_id and status = 'active'
      and (ends_on is null or ends_on >= app.today())
  ) then
    raise exception 'RULE_BLOCKED: This person already mentors this school.' using errcode = '23514';
  end if;
  if exists (select 1 from public.mentor_assignments where school_id = p_school_id and status = 'proposed') then
    raise exception 'RULE_BLOCKED: A proposal for this school is already waiting for a decision.' using errcode = '23514';
  end if;
  v_session := app.current_session(p_school_id);
  if p_starts_on is null or p_starts_on < app.today() or p_starts_on > v_session.ends_on then
    raise exception 'VALIDATION: The start date must fall between today and the end of the session.' using errcode = '22023';
  end if;

  insert into public.mentor_assignments (school_id, mentor_id, starts_on, ends_on, status, handover_note, created_by)
  values (p_school_id, p_mentor_id, p_starts_on, v_session.ends_on, 'proposed',
          nullif(app.clean_text(p_note, 'Handover note', 0, 600), ''), (select auth.uid()))
  returning * into v;
  perform app.write_audit_log(p_school_id, 'mentor.proposed', 'mentor_assignments', v.id, null, to_jsonb(v));
  perform app.notify_internal('programme', p_school_id, 'mentor_proposed',
    'Mentor assignment proposed for ' || v_school.name, '/admin/mentors');
  return v;
end;
$$;

create or replace function app.decide_mentor(p_id uuid, p_approve boolean)
returns public.mentor_assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mentor_assignments;
  v_before jsonb;
  v_mentor text;
  v_starts date;
begin
  if not app.has_internal_role(array['programme']) then
    raise exception 'FORBIDDEN: Only the Programme Director may decide' using errcode = '42501';
  end if;
  select * into v from public.mentor_assignments where id = p_id for update;
  if not found then
    raise exception 'NOT_FOUND: Assignment not found' using errcode = 'P0002';
  end if;
  if v.status <> 'proposed' then
    raise exception 'RULE_BLOCKED: This proposal has already been decided.' using errcode = '23514';
  end if;
  v_before := to_jsonb(v);

  if not coalesce(p_approve, false) then
    update public.mentor_assignments
    set status = 'ended', ends_on = greatest(starts_on, app.today()), end_reason = 'Proposal declined'
    where id = p_id
    returning * into v;
    perform app.write_audit_log(v.school_id, 'mentor.declined', 'mentor_assignments', v.id, v_before, to_jsonb(v));
    return v;
  end if;

  -- A proposal may have waited past its start date. Access begins on the day it is approved.
  v_starts := greatest(v.starts_on, app.today());
  if v_starts > v.ends_on then
    raise exception 'RULE_BLOCKED: The session for this proposal has ended. Send a new proposal.' using errcode = '23514';
  end if;

  update public.mentor_assignments
  set ends_on = greatest(starts_on, v_starts - 1),
      status = case when v_starts <= app.today() or starts_on >= v_starts then 'ended' else 'active' end,
      end_reason = 'Replaced by a new mentor'
  where school_id = v.school_id and status = 'active' and (ends_on is null or ends_on >= v_starts);

  update public.mentor_assignments
  set status = 'active', starts_on = v_starts, approved_by = (select auth.uid()), approved_at = now()
  where id = p_id
  returning * into v;

  select full_name into v_mentor from public.profiles where id = v.mentor_id;
  perform app.write_audit_log(v.school_id, 'mentor.approved', 'mentor_assignments', v.id, v_before, to_jsonb(v));
  perform app.notify(v.mentor_id, v.school_id, 'mentor_approved', 'You have a new assigned school', '/mentor/schools/' || v.school_id);
  perform app.notify_internal('ops', v.school_id, 'mentor_approved', 'Mentor approved: ' || v_mentor, '/admin/schools/' || v.school_id);
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Settings other roles need. The settings table itself stays readable by Admin only,
-- so anything added there is private until it is named here.
-- -----------------------------------------------------------------------------
create or replace function app.get_shared_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.settings
  where key in ('programme_version', 'working_days', 'pillar_behind_rule', 'principal_scorecard_questions');
$$;

-- -----------------------------------------------------------------------------
-- Which of the eight stages each school has finished. The view runs with the reader's
-- own rights, so it shows only schools they can already see. The activity types match
-- schoolStages() in src/lib/demo/selectors.ts.
-- -----------------------------------------------------------------------------
create view public.school_stage_facts with (security_invoker = true) as
select
  s.id as school_id,
  s.status not in ('prospect', 'onboarding') as register,
  exists (select 1 from public.audits a where a.school_id = s.id and a.kind = 'baseline' and a.is_current and a.status = 'locked') as audit,
  exists (select 1 from public.annual_plans p where p.school_id = s.id and p.status = 'approved') as plan,
  exists (select 1 from public.activities v where v.school_id = s.id and v.status = 'accepted' and v.type = 'teacher_training') as train,
  exists (select 1 from public.activities v where v.school_id = s.id and v.status = 'accepted' and v.type in ('ai_lesson', 'cyber_capsule')) as engage,
  exists (select 1 from public.activities v where v.school_id = s.id and v.status = 'accepted' and v.type in ('visit', 'expert_talk', 'mentor_session')) as connect,
  exists (select 1 from public.activities v where v.school_id = s.id and v.status = 'accepted' and v.type in ('lab_session', 'pitch_workshop')) as build,
  (select count(distinct c.period) from public.scorecards c where c.school_id = s.id and c.status = 'released' and c.period <> 'start') = 4 as assess
from public.schools s;
revoke all on public.school_stage_facts from public, anon, authenticated;
grant select on public.school_stage_facts to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Public wrappers and grants
-- -----------------------------------------------------------------------------
create or replace function public.rpc_register_school(
  p_id uuid, p_name text, p_board text, p_city text, p_state text, p_udise_code text, p_teacher_count int
) returns public.schools language sql security invoker set search_path = '' as $$
  select app.register_school(p_id, p_name, p_board, p_city, p_state, p_udise_code, p_teacher_count);
$$;

create or replace function public.rpc_update_school(
  p_school_id uuid, p_name text, p_board text, p_city text, p_state text, p_teacher_count int
) returns public.schools language sql security invoker set search_path = '' as $$
  select app.update_school(p_school_id, p_name, p_board, p_city, p_state, p_teacher_count);
$$;

create or replace function public.rpc_set_academic_session(p_school_id uuid, p_start_year int)
returns public.academic_sessions language sql security invoker set search_path = '' as $$
  select app.set_academic_session(p_school_id, p_start_year);
$$;

create or replace function public.rpc_set_onboarding_item(p_item_id uuid, p_done boolean)
returns public.onboarding_items language sql security invoker set search_path = '' as $$
  select app.set_onboarding_item(p_item_id, p_done);
$$;

create or replace function public.rpc_set_school_status(p_school_id uuid, p_status text, p_reason text)
returns public.schools language sql security invoker set search_path = '' as $$
  select app.set_school_status(p_school_id, p_status, p_reason);
$$;

create or replace function public.rpc_add_class_section(p_school_id uuid, p_grade int, p_section text, p_girls int, p_boys int)
returns public.class_sections language sql security invoker set search_path = '' as $$
  select app.add_class_section(p_school_id, p_grade, p_section, p_girls, p_boys);
$$;

create or replace function public.rpc_remove_class_section(p_school_id uuid, p_id uuid)
returns public.class_sections language sql security invoker set search_path = '' as $$
  select app.remove_class_section(p_school_id, p_id);
$$;

create or replace function public.rpc_set_pillar_lead(p_school_id uuid, p_pillar_number int, p_user_id uuid default null)
returns void language sql security invoker set search_path = '' as $$
  select app.set_pillar_lead(p_school_id, p_pillar_number, p_user_id);
$$;

create or replace function public.rpc_save_club(p_school_id uuid, p_id uuid, p_name text, p_champion_id uuid, p_meeting_day text)
returns public.club_chapters language sql security invoker set search_path = '' as $$
  select app.save_club(p_school_id, p_id, p_name, p_champion_id, p_meeting_day);
$$;

create or replace function public.rpc_propose_mentor(p_school_id uuid, p_mentor_id uuid, p_starts_on date, p_note text default null)
returns public.mentor_assignments language sql security invoker set search_path = '' as $$
  select app.propose_mentor(p_school_id, p_mentor_id, p_starts_on, p_note);
$$;

create or replace function public.rpc_decide_mentor(p_id uuid, p_approve boolean)
returns public.mentor_assignments language sql security invoker set search_path = '' as $$
  select app.decide_mentor(p_id, p_approve);
$$;

create or replace function public.rpc_get_shared_settings()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select app.get_shared_settings();
$$;

-- Supabase grants new functions to anon by default, so both schemas are closed first.
revoke execute on all functions in schema app from public;
do $$
declare
  f record;
begin
  -- The workflow functions a signed-in person may reach. Helpers are left out on purpose.
  for f in
    select p.oid::regprocedure as signature
    from pg_catalog.pg_proc p
    where p.pronamespace = 'app'::regnamespace
      and p.proname in (
        'register_school', 'update_school', 'set_academic_session', 'set_onboarding_item', 'set_school_status',
        'add_class_section', 'remove_class_section', 'set_pillar_lead', 'save_club',
        'propose_mentor', 'decide_mentor', 'get_shared_settings'
      )
  loop
    execute format('grant execute on function %s to authenticated, service_role', f.signature);
  end loop;

  for f in
    select p.oid::regprocedure as signature
    from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname like 'rpc\_%'
  loop
    execute format('revoke all on function %s from public, anon', f.signature);
    execute format('grant execute on function %s to authenticated', f.signature);
  end loop;
end $$;

-- Server-only jobs and the test-data script use the service role.
grant all on all tables in schema public to service_role;
