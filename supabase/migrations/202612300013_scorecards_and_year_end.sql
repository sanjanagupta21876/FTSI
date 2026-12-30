-- =============================================================================
-- FTSI OS Migration 0013: Scorecards, year end and next year, live
-- =============================================================================

-- The figures a scorecard was prepared with, and the records behind each figure.
alter table public.scorecards
  add column snapshot jsonb,
  add column prepared_by uuid references public.profiles(id),
  add column prepared_at timestamptz;
create index idx_scorecards_prepared_by on public.scorecards (prepared_by);
alter table public.scorecards add constraint scorecards_frozen_figures check (status = 'draft' or snapshot is not null) not valid;

-- 'start' holds where the school stood before FTSI, one row for each performance area.
alter table public.indicator_entries drop constraint indicator_entries_quarter_check;
alter table public.indicator_entries add constraint indicator_entries_quarter_check check (quarter in ('start', 'q1', 'q2', 'q3', 'q4'));

alter table public.academic_sessions
  add column next_goals text[] not null default '{}' check (cardinality(next_goals) <= 3),
  add column previous_id uuid references public.academic_sessions(id),
  add column checked_at timestamptz,
  add column checked_by uuid references public.profiles(id),
  add column closed_at timestamptz,
  add column closed_reason text;
create index idx_academic_sessions_previous on public.academic_sessions (previous_id);
create index idx_academic_sessions_checked_by on public.academic_sessions (checked_by);

insert into public.settings (key, value, changed_reason)
values ('progress_weights', '{"delivery": 40, "evidence": 30, "targets": 30, "confirmed": false}', 'Proposed weighting, waiting for FTSI')
on conflict (key) do nothing;

create or replace function app.get_shared_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.settings
  where key in ('programme_version', 'working_days', 'pillar_behind_rule', 'principal_scorecard_questions', 'progress_weights');
$$;

-- -----------------------------------------------------------------------------
-- What can never change
-- -----------------------------------------------------------------------------

create or replace function app.protect_scorecard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'released' then
    raise exception 'RULE_BLOCKED: A released scorecard never changes. Issue a correction instead.' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger trg_scorecards_released before update or delete on public.scorecards for each row execute function app.protect_scorecard();

create or replace function app.protect_scorecard_values()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_card uuid := case when tg_op = 'INSERT' then new.scorecard_id else old.scorecard_id end;
begin
  if exists (select 1 from public.scorecards where id = v_card and status <> 'draft') then
    raise exception 'RULE_BLOCKED: The figures of this scorecard are frozen.' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger trg_scorecard_values_frozen before insert or update or delete on public.scorecard_values for each row execute function app.protect_scorecard_values();

-- Records of a closed year are read-only, whichever function tries to change them.
-- Child tables name their parent table and the column that points to it.
create or replace function app.protect_closed_year()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := case when tg_op = 'INSERT' then to_jsonb(new) else to_jsonb(old) end;
  v_session uuid;
begin
  if tg_nargs = 0 then
    v_session := (v_row ->> 'session_id')::uuid;
  else
    execute format('select session_id from public.%I where id = $1', tg_argv[0]) into v_session using (v_row ->> tg_argv[1])::uuid;
  end if;
  if exists (select 1 from public.academic_sessions where id = v_session and status = 'closed') then
    raise exception 'RULE_BLOCKED: That school year is closed. Its records are read-only.' using errcode = '23514';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

do $$
declare
  v text;
  v_child text[];
begin
  foreach v in array array['activities', 'annual_plans', 'audits', 'blocked_dates', 'class_sections', 'club_chapters', 'evidence_items', 'indicator_entries',
    'lab_period_logs', 'pillar_leads', 'plan_suggestions', 'recovery_plans', 'school_tasks', 'scorecards', 'visits'] loop
    execute format('create trigger trg_%s_closed_year before insert or update or delete on public.%I for each row execute function app.protect_closed_year()', v, v);
  end loop;
  foreach v_child slice 1 in array array[
    ['activity_reports', 'activities', 'activity_id'], ['activity_checks', 'activities', 'activity_id'], ['activity_sections', 'activities', 'activity_id'],
    ['audit_answers', 'audits', 'audit_id'], ['audit_levels', 'audits', 'audit_id'], ['survey_totals', 'audits', 'audit_id'],
    ['plan_targets', 'annual_plans', 'plan_id'], ['plan_steps', 'annual_plans', 'plan_id'],
    ['visit_pillar_notes', 'visits', 'visit_id'], ['scorecard_values', 'scorecards', 'scorecard_id']] loop
    execute format('create trigger trg_%s_closed_year before insert or update or delete on public.%I for each row execute function app.protect_closed_year(%L, %L)', v_child[1], v_child[1], v_child[2], v_child[3]);
  end loop;
end;
$$;

-- The daily job leaves closed years alone.
create or replace function app.open_reports()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  update public.activities a set status = 'report_due'
  from public.schools s, public.academic_sessions y
  where s.id = a.school_id and s.status = 'active' and y.id = a.session_id and y.status = 'active' and a.status = 'approved' and a.planned_on <= app.today();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- Quarter counts and where the school started
-- -----------------------------------------------------------------------------

-- Last day of a quarter of a session.
create or replace function app.quarter_end(p_session public.academic_sessions, p_quarter text)
returns date language sql immutable set search_path = '' as $$
  select (p_session.starts_on + make_interval(months => 3 * right(p_quarter, 1)::int))::date - 1;
$$;

create or replace function app.check_quarter(p_quarter text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(p_quarter, '') not in ('q1', 'q2', 'q3', 'q4') then
    raise exception 'VALIDATION: Choose a quarter.' using errcode = '22023';
  end if;
  return p_quarter;
end;
$$;

create or replace function app.cmd_confirm_indicators(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_quarter text := app.check_quarter(p ->> 'quarter');
  v_certified int := app.check_count((p ->> 'certifiedTeachers')::numeric::int, 'Certified teachers', v_session.teacher_count);
  v_tested int := app.check_count((p ->> 'testedPrototypes')::numeric::int, 'Tested prototypes', 500);
begin
  if app.quarter_end(v_session, v_quarter) - interval '3 months' >= app.today() then
    perform app.block('This quarter has not started yet.');
  end if;
  if exists (select 1 from public.scorecards where session_id = v_session.id and period = v_quarter and status in ('ready', 'signed')) then
    perform app.block('The scorecard is with the signatories. Return it before you change the counts.');
  end if;
  if exists (
    select 1 from public.indicator_entries i join (values ('certified_teachers', v_certified), ('tested_prototypes', v_tested)) as n(key, value) on n.key = i.key
    where i.session_id = v_session.id and i.quarter <> 'start' and ((i.quarter < v_quarter and i.numerator > n.value) or (i.quarter > v_quarter and i.numerator < n.value))
  ) then
    perform app.block('Year-to-date counts cannot be lower than an earlier quarter.');
  end if;
  insert into public.indicator_entries (school_id, session_id, quarter, key, numerator, denominator, confirmed_by, confirmed_at, created_by)
  values (v_school, v_session.id, v_quarter, 'certified_teachers', v_certified, v_session.teacher_count, (select auth.uid()), now(), (select auth.uid())),
         (v_school, v_session.id, v_quarter, 'tested_prototypes', v_tested, null, (select auth.uid()), now(), (select auth.uid()))
  on conflict (session_id, quarter, key) do update set numerator = excluded.numerator, denominator = excluded.denominator, confirmed_by = excluded.confirmed_by, confirmed_at = excluded.confirmed_at;
  perform app.write_audit_log(v_school, 'indicators.confirmed', 'indicator_entries', null, null, jsonb_build_object('quarter', v_quarter, 'certifiedTeachers', v_certified, 'testedPrototypes', v_tested));
  return 'Quarter counts confirmed.';
end;
$$;

create or replace function app.cmd_save_start_figures(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_area text;
  v_value numeric;
begin
  if exists (select 1 from public.scorecards where session_id = v_session.id and status = 'released') then
    perform app.block('Starting figures are fixed once the first scorecard is released.');
  end if;
  delete from public.indicator_entries where session_id = v_session.id and quarter = 'start';
  foreach v_area in array array['teacher_competency', 'student_learning', 'cyber_safety_awareness', 'ai_in_teaching', 'innovation_projects', 'lab_utilisation', 'industry_engagement'] loop
    v_value := (p -> 'values' ->> v_area)::numeric;
    continue when v_value is null;
    if v_value < 0 or v_value > (case when v_area in ('ai_in_teaching', 'innovation_projects', 'industry_engagement') then 1000 else 100 end) then
      raise exception 'VALIDATION: Percentages go from 0 to 100, and counts from 0 to 1000.' using errcode = '22023';
    end if;
    insert into public.indicator_entries (school_id, session_id, quarter, key, numerator, confirmed_by, confirmed_at, created_by)
    values (v_school, v_session.id, 'start', v_area, v_value, (select auth.uid()), now(), (select auth.uid()));
  end loop;
  perform app.write_audit_log(v_school, 'start_figures.saved', 'indicator_entries', null, null, p -> 'values');
  return 'Starting figures saved.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Scorecard: prepare, sign, return, release, correct
-- -----------------------------------------------------------------------------

-- The server works out the figures from the accepted records and stores them here. Only the service
-- role can call this, so no person can send figures of their own. The rules run as the named person.
create or replace function app.store_scorecard(p_actor uuid, p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_quarter text := app.check_quarter(p ->> 'period');
  v_session public.academic_sessions;
  v_snapshot jsonb := p -> 'snapshot';
  v public.scorecards;
  v_role text;
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_actor, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  perform app.act(p || '{"actingRole": "coordinator"}', v_school, array['coordinator']);
  v_session := app.current_session(v_school);
  if app.quarter_end(v_session, v_quarter) - 7 > app.today() then
    perform app.block('This quarter can be prepared from its final week.');
  end if;
  if not exists (select 1 from public.annual_plans where session_id = v_session.id and status = 'approved') then
    perform app.block('A scorecard needs an approved year plan.');
  end if;
  if not exists (select 1 from public.indicator_entries where session_id = v_session.id and quarter = v_quarter) then
    perform app.block('Confirm the quarter counts first.');
  end if;
  if jsonb_array_length(coalesce(v_snapshot -> 'metrics', '[]')) <> 7 or jsonb_array_length(coalesce(v_snapshot -> 'pillars', '[]')) <> 6 then
    raise exception 'VALIDATION: The figures are not complete.' using errcode = '22023';
  end if;

  select * into v from public.scorecards where session_id = v_session.id and period = v_quarter order by version desc limit 1 for update;
  if v.id is not null and v.status <> 'draft' then
    perform app.block('This scorecard has already been prepared.');
  end if;
  if v.id is null then
    insert into public.scorecards (school_id, session_id, period, created_by) values (v_school, v_session.id, v_quarter, p_actor) returning * into v;
  end if;
  delete from public.scorecard_values where scorecard_id = v.id;
  insert into public.scorecard_values (school_id, scorecard_id, area_key, value, numerator, denominator, target_value, is_complete, created_by)
  select v_school, v.id, m ->> 'areaKey', (m ->> 'value')::numeric, (m ->> 'numerator')::numeric, (m ->> 'denominator')::numeric,
    (v_snapshot -> 'areas' -> (m ->> 'areaKey') ->> 'target')::numeric, (m ->> 'isComplete')::boolean, p_actor
  from jsonb_array_elements(v_snapshot -> 'metrics') as m;
  update public.scorecards set status = 'ready', return_reason = null, prepared_by = p_actor, prepared_at = now(),
    snapshot = v_snapshot || jsonb_build_object('capturedAt', now())
  where id = v.id;

  perform app.write_audit_log(v_school, 'scorecard.prepared', 'scorecards', v.id, null, jsonb_build_object('period', v_quarter, 'version', v.version, 'overall', v_snapshot -> 'overall'));
  perform app.notify_school_role(v_school, 'principal', 'scorecard_ready', upper(v_quarter) || ' scorecard is ready for your signature', '/school/' || v_school || '/scorecards/' || v_quarter);
  perform app.notify_mentor(v_school, 'scorecard_ready', upper(v_quarter) || ' scorecard is ready for your signature', '/school/' || v_school || '/scorecards/' || v_quarter);
  return 'Scorecard prepared. Its figures are now frozen for sign-off.';
end;
$$;

create or replace function app.cmd_sign_scorecard(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.scorecards;
  v_role text;
  v_answers jsonb := '{}';
  v_label text;
begin
  select * into v from public.scorecards where id = (p ->> 'id')::uuid;
  v_role := app.act(p, v.school_id, array['principal', 'mentor']);
  select * into v from public.scorecards where id = v.id for update;
  v_label := upper(v.period);
  if v.status <> 'ready' then
    perform app.block('This scorecard is not waiting for signatures.');
  end if;
  if (case when v_role = 'principal' then v.principal_signed_at else v.mentor_signed_at end) is not null then
    perform app.block('You have already signed this scorecard.');
  end if;
  if v_role = 'principal' then
    for i in 1..4 loop
      v_answers := v_answers || jsonb_build_object('q' || i, app.clean_text(p -> 'answers' ->> ('q' || i), 'Answer ' || i, 5, 500));
    end loop;
    update public.scorecards set answers = v_answers, principal_signed_by = (select auth.uid()), principal_signed_at = now() where id = v.id returning * into v;
  else
    update public.scorecards set mentor_signed_by = (select auth.uid()), mentor_signed_at = now() where id = v.id returning * into v;
  end if;
  perform app.write_audit_log(v.school_id, 'scorecard.signed', 'scorecards', v.id, null, jsonb_build_object('role', v_role));
  if v.principal_signed_at is null or v.mentor_signed_at is null then
    return 'Signed. The ' || (case when v.principal_signed_at is null then 'Principal' else 'mentor' end) || ' still has to sign.';
  end if;
  update public.scorecards set status = 'signed' where id = v.id;
  perform app.notify_internal('programme', v.school_id, 'scorecard_ready', (select name from public.schools where id = v.school_id) || ' ' || v_label || ' scorecard is signed and ready for release', '/admin/scorecards');
  return 'Signed. The scorecard is ready for release by the Programme Director.';
end;
$$;

create or replace function app.cmd_return_scorecard(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.scorecards;
  v_reason text := app.clean_text(p ->> 'reason', 'Reason', 10, 400);
begin
  select * into v from public.scorecards where id = (p ->> 'id')::uuid;
  perform app.act(p, v.school_id, array['principal', 'mentor']);
  select * into v from public.scorecards where id = v.id for update;
  if v.status <> 'ready' then
    perform app.block('Only a scorecard waiting for signatures can be returned.');
  end if;
  update public.scorecards set status = 'draft', return_reason = v_reason, snapshot = null, prepared_by = null, prepared_at = null,
    principal_signed_by = null, principal_signed_at = null, mentor_signed_by = null, mentor_signed_at = null
  where id = v.id;
  delete from public.scorecard_values where scorecard_id = v.id;
  perform app.write_audit_log(v.school_id, 'scorecard.returned', 'scorecards', v.id, to_jsonb(v) - 'snapshot', jsonb_build_object('reason', v_reason));
  perform app.notify_school_role(v.school_id, 'coordinator', 'scorecard_returned', upper(v.period) || ' scorecard was returned', '/school/' || v.school_id || '/scorecards/' || v.period);
  return 'Scorecard returned to the Coordinator.';
end;
$$;

create or replace function app.cmd_release_scorecard(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.scorecards;
  v_label text;
  v_path text;
begin
  select * into v from public.scorecards where id = (p ->> 'id')::uuid;
  perform app.act(p, v.school_id, array['programme'], array['onboarding', 'active', 'paused', 'closed']);
  select * into v from public.scorecards where id = v.id for update;
  if v.status <> 'signed' then
    perform app.block('Both signatures are needed before release.');
  end if;
  update public.scorecards set status = 'released', released_by = (select auth.uid()), released_at = now() where id = v.id;
  v_label := upper(v.period);
  v_path := '/school/' || v.school_id || '/scorecards/' || v.period;
  perform app.write_audit_log(v.school_id, 'scorecard.released', 'scorecards', v.id, null, jsonb_build_object('period', v.period, 'version', v.version));
  perform app.notify_school_role(v.school_id, 'principal', 'scorecard_released', v_label || ' scorecard released', v_path);
  perform app.notify_school_role(v.school_id, 'coordinator', 'scorecard_released', v_label || ' scorecard released', v_path);
  perform app.notify_mentor(v.school_id, 'scorecard_released', v_label || ' scorecard released', v_path);
  return v_label || ' scorecard released to ' || (select name from public.schools where id = v.school_id) || '.';
end;
$$;

-- A released scorecard never changes. A correction is a new version with its reason.
create or replace function app.cmd_issue_correction(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.scorecards;
  v_reason text := app.clean_text(p ->> 'reason', 'Reason', 10, 400);
  v_new uuid;
begin
  select * into v from public.scorecards where id = (p ->> 'id')::uuid;
  perform app.act(p, v.school_id, array['programme'], array['onboarding', 'active', 'paused', 'closed']);
  if v.status <> 'released' or exists (select 1 from public.scorecards where session_id = v.session_id and period = v.period and version > v.version) then
    perform app.block('Only the latest released version can be corrected.');
  end if;
  insert into public.scorecards (school_id, session_id, period, version, answers, correction_reason, created_by)
  values (v.school_id, v.session_id, v.period, v.version + 1, v.answers, v_reason, (select auth.uid())) returning id into v_new;
  perform app.write_audit_log(v.school_id, 'scorecard.correction', 'scorecards', v_new, null, jsonb_build_object('period', v.period, 'version', v.version + 1, 'reason', v_reason));
  perform app.notify_school_role(v.school_id, 'coordinator', 'scorecard_correction', 'Prepare the corrected ' || upper(v.period) || ' scorecard', '/school/' || v.school_id || '/scorecards/' || v.period);
  return format('Version %s opened for correction. Version %s is preserved.', v.version + 1, v.version);
end;
$$;

create or replace function app.cmd_save_weights(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_sum int := 0;
  v_key text;
begin
  if p ->> 'actingRole' is distinct from 'admin' or not app.has_internal_role(array['admin']) then
    raise exception 'FORBIDDEN: Only the Platform Administrator may change this' using errcode = '42501';
  end if;
  foreach v_key in array array['delivery', 'evidence', 'targets'] loop
    v_sum := v_sum + app.check_count((p ->> v_key)::numeric::int, 'Weight', 100);
  end loop;
  if v_sum <> 100 then
    perform app.block('The three weights must add up to 100.');
  end if;
  select value into v_old from public.settings where key = 'progress_weights' for update;
  v_new := jsonb_build_object('delivery', (p ->> 'delivery')::numeric::int, 'evidence', (p ->> 'evidence')::numeric::int, 'targets', (p ->> 'targets')::numeric::int, 'confirmed', true);
  insert into public.settings (key, value, changed_reason, created_by) values ('progress_weights', v_new, 'Confirmed by FTSI', (select auth.uid()))
  on conflict (key) do update set value = excluded.value, changed_reason = excluded.changed_reason;
  perform app.write_audit_log(null, 'setting.updated', 'settings', null, v_old, v_new);
  return 'Weighting confirmed. New scorecards will use it.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Year end and next year
-- -----------------------------------------------------------------------------

create or replace function app.cmd_save_next_goals(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_goals text[];
begin
  select coalesce(array_agg(app.clean_text(g, 'Goal', 5, 200) order by n), '{}') into v_goals
  from jsonb_array_elements_text(coalesce(p -> 'goals', '[]')) with ordinality as x(g, n) where trim(g) <> '';
  if cardinality(v_goals) not between 1 and 3 then
    perform app.block('Write one to three goals.');
  end if;
  update public.academic_sessions set next_goals = v_goals where id = v_session.id;
  perform app.write_audit_log(v_school, 'next_goals.saved', 'academic_sessions', v_session.id, to_jsonb(v_session.next_goals), to_jsonb(v_goals));
  return 'Goals for next year saved.';
end;
$$;

create or replace function app.cmd_start_next_year(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'ops']);
  v_old public.academic_sessions := app.current_session(v_school);
  v_year int := extract(year from v_old.starts_on)::int + 1;
  v_reason text := app.opt_text(p ->> 'reason', 'Reason', 400);
  v_open text[] := '{}';
  v_new public.academic_sessions;
begin
  if app.today() < v_old.ends_on - 7 then
    perform app.block('The next year can start from ' || app.say_date(v_old.ends_on - 7) || '.');
  end if;
  if not exists (select 1 from public.audits where session_id = v_old.id and kind = 'endline' and is_current and status = 'locked') then
    v_open := v_open || 'the March review is not agreed'::text;
  end if;
  if not exists (select 1 from public.scorecards where session_id = v_old.id and period = 'q4' and status = 'released')
    or exists (select 1 from public.scorecards where session_id = v_old.id and status <> 'released') then
    v_open := v_open || 'a scorecard is not released'::text;
  end if;
  if cardinality(v_old.next_goals) = 0 then
    v_open := v_open || 'next year has no goals'::text;
  end if;
  -- Nothing can be added to the old year afterwards, so only FTSI may close it with work open.
  if cardinality(v_open) > 0 and v_role <> 'ops' then
    perform app.block('Finish the year first: ' || array_to_string(v_open, ', ') || '.');
  end if;
  if cardinality(v_open) > 0 and char_length(coalesce(v_reason, '')) < 10 then
    perform app.block('Some year-end work is open. Give a reason of at least 10 characters.');
  end if;

  update public.academic_sessions set status = 'closed', closed_at = now(), closed_reason = v_reason where id = v_old.id;
  insert into public.academic_sessions (school_id, label, starts_on, ends_on, status, teacher_count, student_count, previous_id, created_by)
  values (v_school, v_year || '–' || right((v_year + 1)::text, 2), make_date(v_year, 4, 1), make_date(v_year + 1, 3, 31), 'planned', v_old.teacher_count, v_old.student_count, v_old.id, (select auth.uid()))
  returning * into v_new;
  insert into public.class_sections (school_id, session_id, grade, section, girls_count, boys_count, created_by)
  select school_id, v_new.id, grade, section, girls_count, boys_count, (select auth.uid()) from public.class_sections where session_id = v_old.id;
  insert into public.pillar_leads (school_id, session_id, pillar_id, user_id, created_by)
  select l.school_id, v_new.id, l.pillar_id, l.user_id, (select auth.uid()) from public.pillar_leads l
  where l.session_id = v_old.id and exists (select 1 from public.school_memberships m where m.school_id = l.school_id and m.user_id = l.user_id and m.status = 'active');
  insert into public.club_chapters (school_id, session_id, name, teacher_champion_id, meeting_day, created_by)
  select school_id, v_new.id, name, teacher_champion_id, meeting_day, (select auth.uid()) from public.club_chapters where session_id = v_old.id;
  -- Opening it last lets the new tasks find their classes and pillar leads.
  update public.academic_sessions set status = 'active' where id = v_new.id;

  perform app.write_audit_log(v_school, 'session.closed', 'academic_sessions', v_old.id, null, jsonb_build_object('reason', v_reason, 'open', to_jsonb(v_open)));
  perform app.write_audit_log(v_school, 'session.started', 'academic_sessions', v_new.id, null, jsonb_build_object('label', v_new.label));
  perform app.notify_school_role(v_school, 'coordinator', 'new_year', 'Check classes and staff for ' || v_new.label, '/school/' || v_school || '/team');
  perform app.notify_mentor(v_school, 'new_year', (select name from public.schools where id = v_school) || ' started ' || v_new.label, '/school/' || v_school);
  return v_new.label || ' has started. Check the classes and staff next.';
end;
$$;

create or replace function app.cmd_confirm_new_year(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_teachers int := app.check_count((p ->> 'teacherCount')::numeric::int, 'Number of teachers', 1000);
begin
  if v_session.previous_id is null or v_session.checked_at is not null then
    perform app.block('The classes and staff are already checked.');
  end if;
  update public.academic_sessions set teacher_count = v_teachers, checked_at = now(), checked_by = (select auth.uid()) where id = v_session.id;
  perform app.write_audit_log(v_school, 'session.checked', 'academic_sessions', v_session.id, null, jsonb_build_object('teacherCount', v_teachers));
  return 'Thank you. The classes and staff are checked for ' || v_session.label || '.';
end;
$$;

-- The stage list follows the open year.
create or replace view public.school_stage_facts with (security_invoker = true) as
select
  s.id as school_id,
  s.status not in ('prospect', 'onboarding') as register,
  exists (select 1 from public.audits a where a.session_id = y.id and a.kind = 'baseline' and a.is_current and a.status = 'locked') as audit,
  exists (select 1 from public.annual_plans p where p.session_id = y.id and p.status = 'approved') as plan,
  exists (select 1 from public.activities v where v.session_id = y.id and v.status = 'accepted' and v.type = 'teacher_training') as train,
  exists (select 1 from public.activities v where v.session_id = y.id and v.status = 'accepted' and v.type in ('ai_lesson', 'cyber_capsule')) as engage,
  exists (select 1 from public.activities v where v.session_id = y.id and v.status = 'accepted' and v.type in ('visit', 'expert_talk', 'mentor_session')) as connect,
  exists (select 1 from public.activities v where v.session_id = y.id and v.status = 'accepted' and v.type in ('lab_session', 'pitch_workshop')) as build,
  (select count(distinct c.period) from public.scorecards c where c.session_id = y.id and c.status = 'released' and c.period <> 'start') = 4 as assess
from public.schools s left join public.academic_sessions y on y.school_id = s.id and y.status = 'active';

create or replace function public.rpc_store_scorecard(p_actor uuid, p jsonb) returns text language sql security invoker set search_path = '' as $$ select app.store_scorecard(p_actor, p); $$;

revoke execute on all functions in schema app from public;
revoke all on function public.rpc_store_scorecard(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.rpc_store_scorecard(uuid, jsonb) to service_role;
grant execute on function app.store_scorecard(uuid, jsonb) to service_role;
