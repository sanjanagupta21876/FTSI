-- =============================================================================
-- FTSI OS Migration 0010: The year plan and the school's tasks, live
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Reference data: 42 pillar steps and 237 tasks (seed 003)
-- -----------------------------------------------------------------------------
alter table public.activity_templates
  add column code text,
  -- Months count from April (0) to March (11): [[first, last], ...]. Each pair is one time the step happens.
  add column windows jsonb not null default '[]',
  add constraint uq_activity_templates_code unique (version, code);

create table public.task_templates (
  id uuid primary key default gen_random_uuid(),
  version text not null,
  pillar_id uuid references public.pillars(id),
  task_id text not null,
  activity_code text,
  activity text,
  stage text,
  action text not null,
  responsible_person text,
  software_role text not null,
  supported_by text,
  accountable text,
  when_original text,
  start_month int check (start_month between 1 and 12),
  end_month int check (end_month between 1 and 12),
  repeats text not null check (repeats in ('once', 'on_event', 'per_activity', 'weekly', 'fortnightly', 'monthly', 'quarterly')),
  timing_rule text,
  priority text not null default 'Medium',
  -- A hint for people. Nothing in the software waits for it.
  depends_on_advisory text,
  ftsi_level text,
  class_group text,
  output text,
  done_when text,
  source text,
  basis text,
  event text,
  days_after_start int,
  occurrences jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (version, task_id)
);
create index idx_task_templates_pillar on public.task_templates (pillar_id);

-- -----------------------------------------------------------------------------
-- 2. School records
-- -----------------------------------------------------------------------------
alter table public.schools add column activated_on date;
update public.schools set activated_on = registered_on where status in ('active', 'paused', 'closed');

-- A pillar step in one version of the plan. A step without a row is still to be decided.
create table public.plan_steps (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  plan_id uuid not null,
  template_id uuid not null references public.activity_templates(id),
  occurrence int not null default 1 check (occurrence between 1 and 12),
  status text not null check (status in ('planned', 'not_this_year')),
  planned_on date,
  class_section_ids uuid[] not null default '{}',
  teacher_id uuid references public.profiles(id),
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (plan_id, template_id, occurrence),
  foreign key (school_id, plan_id) references public.annual_plans(school_id, id) on delete cascade,
  check (status <> 'planned' or planned_on is not null),
  check (status <> 'not_this_year' or reason is not null)
);
create index idx_plan_steps_school on public.plan_steps (school_id);
create index idx_plan_steps_template on public.plan_steps (template_id);
create index idx_plan_steps_teacher on public.plan_steps (teacher_id);

create table public.school_tasks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  template_id uuid not null references public.task_templates(id),
  -- Which repeat of the task this is, such as "m06". One row for each, however often the list is made.
  occurrence_key text not null,
  starts_on date not null,
  due_on date not null,
  owner_id uuid references public.profiles(id),
  -- True when the Coordinator chose the owner. Otherwise the owner follows the role.
  owner_chosen boolean not null default false,
  status text not null default 'open' check (status in ('open', 'done', 'not_needed')),
  reason text,
  -- True when the year plan closed it, so that the plan can open it again.
  closed_by_plan boolean not null default false,
  closed_at timestamptz,
  closed_by uuid references public.profiles(id),
  history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (session_id, template_id, occurrence_key),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_school_tasks_school on public.school_tasks (school_id, status, due_on);
create index idx_school_tasks_template on public.school_tasks (template_id);
create index idx_school_tasks_owner on public.school_tasks (owner_id, status);
create index idx_school_tasks_closed_by on public.school_tasks (closed_by);

-- The plan step an activity came from.
alter table public.activities
  add column template_id uuid references public.activity_templates(id),
  add column occurrence int;
create index idx_activities_template on public.activities (template_id);

do $$
declare
  t text;
begin
  foreach t in array array['task_templates', 'plan_steps', 'school_tasks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function app.set_updated_at()', t, t);
  end loop;
end;
$$;
create policy task_templates_read on public.task_templates for select to authenticated using (true);
create policy plan_steps_read on public.plan_steps for select to authenticated using (school_id in (select app.my_school_ids()));
create policy school_tasks_read on public.school_tasks for select to authenticated using (school_id in (select app.my_school_ids()));

-- -----------------------------------------------------------------------------
-- 3. The school's task list
-- -----------------------------------------------------------------------------

-- Dates of one repeat. m0 and m1 are months of the year from April, d a day in the last month, d0 and d1 days of the year.
create or replace function app.task_dates(p_o jsonb, p_starts_on date, out starts date, out due date)
language sql immutable set search_path = '' as $$
  select
    case when p_o ? 'd0' then p_starts_on + (p_o ->> 'd0')::int
      else (p_starts_on + make_interval(months => (p_o ->> 'm0')::int))::date end,
    case when p_o ? 'd1' then p_starts_on + (p_o ->> 'd1')::int
      when p_o ? 'd' then (p_starts_on + make_interval(months => (p_o ->> 'm1')::int))::date + (p_o ->> 'd')::int - 1
      else (p_starts_on + make_interval(months => (p_o ->> 'm1')::int + 1))::date - 1 end;
$$;

-- The person who has the task's role in this school. Null when nobody has it yet, and for FTSI Operations.
create or replace function app.task_owner(p_school_id uuid, p_session_id uuid, p_role text, p_pillar_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select case
    when p_role in ('principal', 'coordinator', 'student') then
      (select m.user_id from public.school_memberships m where m.school_id = p_school_id and m.status = 'active'
        and m.role = case p_role when 'principal' then 'principal' else 'coordinator' end limit 1)
    when p_role in ('pillar_lead', 'teacher') then
      (select l.user_id from public.pillar_leads l where l.session_id = p_session_id and l.pillar_id = p_pillar_id limit 1)
    when p_role = 'mentor' then
      (select a.mentor_id from public.mentor_assignments a where a.school_id = p_school_id and a.status = 'active'
        and app.today() between a.starts_on and coalesce(a.ends_on, app.today()) limit 1)
  end;
$$;

-- One line of a task's history.
create or replace function app.task_note(p_text text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_array(jsonb_build_object('at', now(), 'text', p_text));
$$;

-- Brings a school's list up to date: adds what is missing, follows the approved plan, and gives open tasks to
-- the people who now hold each role. It can run any number of times.
create or replace function app.refresh_tasks(p_school_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.academic_sessions;
  v_version text;
  v_started date;
  v_plan uuid;
begin
  select greatest(coalesce(s.activated_on, a.starts_on), a.starts_on) into v_started
  from public.schools s join public.academic_sessions a on a.school_id = s.id and a.status = 'active'
  where s.id = p_school_id and s.status = 'active';
  if not found then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('school_tasks:' || p_school_id, 0));
  select * into v_session from public.academic_sessions where school_id = p_school_id and status = 'active';
  -- A year keeps the version it began with.
  select t.version into v_version from public.school_tasks k join public.task_templates t on t.id = k.template_id where k.session_id = v_session.id limit 1;
  v_version := coalesce(v_version, app.get_shared_settings() -> 'programme_version' ->> 'current');
  select id into v_plan from public.annual_plans where session_id = v_session.id and status = 'approved';

  -- Dated tasks. Repeating ones are added two weeks before they start, and never for the time before the school joined.
  insert into public.school_tasks (school_id, session_id, template_id, occurrence_key, starts_on, due_on, owner_id)
  select p_school_id, v_session.id, t.id, o.value ->> 'k', greatest(d.starts, v_started),
    case when t.days_after_start is not null then v_started + t.days_after_start
      when d.due < v_started then least(v_started + 30, v_session.ends_on) else d.due end,
    app.task_owner(p_school_id, v_session.id, t.software_role, t.pillar_id)
  from public.task_templates t
  cross join lateral jsonb_array_elements(t.occurrences) as o
  cross join lateral app.task_dates(o.value, v_session.starts_on) as d
  where t.version = v_version
    and case when jsonb_array_length(t.occurrences) = 1 then true
      when t.repeats in ('once', 'on_event') then d.due >= v_started
      else d.due >= v_started and d.starts <= app.today() + 14 end
  on conflict (session_id, template_id, occurrence_key) do nothing;

  -- Tasks that belong to an event, when an approved activity is that event.
  insert into public.school_tasks (school_id, session_id, template_id, occurrence_key, starts_on, due_on, owner_id)
  select p_school_id, v_session.id, t.id, 'activity:' || a.id, app.today(),
    case t.event when 'after_visit' then a.planned_on + 5 else a.planned_on end,
    app.task_owner(p_school_id, v_session.id, t.software_role, t.pillar_id)
  from public.activities a
  join public.task_templates t on t.version = v_version
    and ((t.event = 'trip' and a.type = 'visit') or (t.event = 'expert' and a.type in ('expert_talk', 'mentor_session')) or (t.event = 'after_visit' and a.type in ('visit', 'expert_talk')))
  where a.session_id = v_session.id and a.status in ('approved', 'report_due') and a.planned_on >= app.today()
  on conflict (session_id, template_id, occurrence_key) do nothing;

  -- What each class group should get to do in a pillar: once a year, with the first activity that reaches it.
  insert into public.school_tasks (school_id, session_id, template_id, occurrence_key, starts_on, due_on, owner_id)
  select distinct on (t.id) p_school_id, v_session.id, t.id, '1', app.today(), a.planned_on + 7,
    app.task_owner(p_school_id, v_session.id, t.software_role, t.pillar_id)
  from public.task_templates t
  join public.activities a on a.session_id = v_session.id and a.pillar_id = t.pillar_id and a.status in ('approved', 'report_due') and a.planned_on >= app.today()
  join public.activity_sections s on s.activity_id = a.id
  join public.class_sections c on c.id = s.class_section_id
    and c.grade between split_part(replace(t.class_group, '–', '-'), '-', 1)::int and split_part(replace(t.class_group, '–', '-'), '-', 2)::int
  where t.version = v_version and t.event = 'project'
  order by t.id, a.planned_on
  on conflict (session_id, template_id, occurrence_key) do nothing;

  -- The approved plan moves the dates of a step's tasks: arrange a week before, do on the day, check within five days.
  update public.school_tasks k set due_on = n.due
  from (
    select x.id, case when s.id is null or t.repeats not in ('once', 'on_event') then x.due
        when right(t.task_id, 1) in ('a', 'b') then s.planned_on - 7
        when right(t.task_id, 1) = 'd' then s.planned_on + 5
        else s.planned_on end as due
    from (
      select y.id, y.template_id, y.occurrence_key,
        case when d.due < v_started then least(v_started + 30, v_session.ends_on) else d.due end as due
      from public.school_tasks y
      join public.task_templates yt on yt.id = y.template_id and yt.activity_code is not null
      join lateral jsonb_array_elements(yt.occurrences) as o on o.value ->> 'k' = y.occurrence_key
      cross join lateral app.task_dates(o.value, v_session.starts_on) as d
      where y.session_id = v_session.id and y.status = 'open'
    ) x
    join public.task_templates t on t.id = x.template_id
    left join public.activity_templates c on c.version = t.version and c.code = t.activity_code
    left join public.plan_steps s on s.plan_id = v_plan and s.template_id = c.id and s.occurrence::text = x.occurrence_key and s.status = 'planned'
  ) n
  where n.id = k.id and k.due_on <> n.due;

  -- "Not this year" closes the step's tasks. Planning the step again opens them.
  with dropped as (
    select k.id, s.reason
    from public.plan_steps s
    join public.activity_templates c on c.id = s.template_id
    join public.task_templates t on t.version = c.version and t.activity_code = c.code
    join public.school_tasks k on k.template_id = t.id and k.session_id = v_session.id
      and (k.occurrence_key = s.occurrence::text or t.repeats not in ('once', 'on_event'))
    where s.plan_id = v_plan and s.status = 'not_this_year'
  ), closed as (
    update public.school_tasks k set status = 'not_needed', reason = 'Not this year: ' || d.reason, closed_by_plan = true, closed_at = now(),
      history = k.history || app.task_note('Closed by the year plan')
    from dropped d where d.id = k.id and k.status = 'open'
  )
  update public.school_tasks k set status = 'open', reason = null, closed_by_plan = false, closed_at = null, history = k.history || app.task_note('Opened again by the year plan')
  where k.session_id = v_session.id and k.closed_by_plan and not exists (select 1 from dropped d where d.id = k.id);

  -- Owners. A person the Coordinator chose stays, unless they have left.
  update public.school_tasks k set owner_id = n.owner, owner_chosen = false,
    history = k.history || app.task_note(case
      when k.owner_id is null then 'Given to ' || (select full_name from public.profiles where id = n.owner)
      when n.owner is null then (select full_name from public.profiles where id = k.owner_id) || ' no longer has this role. Needs an owner'
      else 'Moved from ' || (select full_name from public.profiles where id = k.owner_id) || ' to ' || (select full_name from public.profiles where id = n.owner) end)
  from (
    select x.id, app.task_owner(p_school_id, v_session.id, t.software_role, t.pillar_id) as owner
    from public.school_tasks x join public.task_templates t on t.id = x.template_id
    where x.session_id = v_session.id and x.status = 'open'
      and (not x.owner_chosen or not exists (
        select 1 from public.school_memberships m where m.school_id = p_school_id and m.user_id = x.owner_id and m.status = 'active'))
  ) n
  where n.id = k.id and k.owner_id is distinct from n.owner;
end;
$$;

create or replace function app.refresh_tasks_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform app.refresh_tasks(old.school_id);
    return old;
  end if;
  perform app.refresh_tasks(new.school_id);
  return new;
end;
$$;

create or replace function app.school_activated_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_when = 'BEFORE' then
    new.activated_on := coalesce(new.activated_on, app.today());
  else
    perform app.refresh_tasks(new.id);
  end if;
  return new;
end;
$$;

create trigger trg_schools_activated_on before insert or update of status on public.schools for each row when (new.status = 'active') execute function app.school_activated_trigger();
create trigger trg_schools_tasks after update of status on public.schools for each row when (new.status = 'active' and old.status <> 'active') execute function app.school_activated_trigger();
create trigger trg_academic_sessions_tasks after insert or update of status on public.academic_sessions for each row when (new.status = 'active') execute function app.refresh_tasks_trigger();
create trigger trg_pillar_leads_tasks after insert or update or delete on public.pillar_leads for each row execute function app.refresh_tasks_trigger();
create trigger trg_school_memberships_tasks after insert or update of status on public.school_memberships for each row execute function app.refresh_tasks_trigger();
create trigger trg_mentor_assignments_tasks after insert or update of status on public.mentor_assignments for each row execute function app.refresh_tasks_trigger();
create trigger trg_activities_tasks after update of status, planned_on on public.activities for each row when (new.status = 'approved') execute function app.refresh_tasks_trigger();

-- Who may close a task: its owner, and the Coordinator for the school's own tasks.
create or replace function app.act_on_task(p jsonb, p_status text default 'open')
returns public.school_tasks
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.school_tasks;
  v_for text;
  v_role text;
begin
  select * into v from public.school_tasks where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['principal', 'coordinator', 'pillar_lead', 'teacher', 'mentor', 'ops']);
  select software_role into v_for from public.task_templates where id = v.template_id;
  if not (v.owner_id is not distinct from (select auth.uid())
      or (v_role = 'coordinator' and v_for not in ('mentor', 'ftsi_admin', 'trainer'))
      or (v_role = 'ops' and v_for in ('ftsi_admin', 'trainer'))) then
    raise exception 'FORBIDDEN: Not your task' using errcode = '42501';
  end if;
  if p_status = 'open' and v.status <> 'open' then
    perform app.block('This task is already closed.');
  elsif p_status = 'closed' and v.status = 'open' then
    perform app.block('This task is already open.');
  end if;
  return v;
end;
$$;

create or replace function app.cmd_finish_task(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.school_tasks := app.act_on_task(p);
begin
  update public.school_tasks set status = 'done', reason = null, closed_at = now(), closed_by = (select auth.uid()) where id = v.id;
  perform app.write_audit_log(v.school_id, 'task.done', 'school_tasks', v.id, null, null);
  return 'Task done.';
end;
$$;

create or replace function app.cmd_skip_task(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.school_tasks := app.act_on_task(p);
begin
  update public.school_tasks set status = 'not_needed', reason = app.clean_text(p ->> 'reason', 'Reason', 5, 200), closed_at = now(), closed_by = (select auth.uid()) where id = v.id;
  perform app.write_audit_log(v.school_id, 'task.not_needed', 'school_tasks', v.id, null, null);
  return 'Task marked as not needed.';
end;
$$;

create or replace function app.cmd_reopen_task(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.school_tasks := app.act_on_task(p, 'closed');
begin
  if v.closed_by_plan then
    perform app.block('The year plan closed this task. Plan the step again to open it.');
  end if;
  update public.school_tasks set status = 'open', reason = null, closed_at = null, closed_by = null, history = history || app.task_note('Opened again') where id = v.id;
  perform app.write_audit_log(v.school_id, 'task.reopened', 'school_tasks', v.id, null, null);
  return 'Task is open again.';
end;
$$;

create or replace function app.cmd_change_task_owner(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.school_tasks;
  v_role text;
  v_owner uuid := (p ->> 'ownerId')::uuid;
  v_name text;
begin
  select * into v from public.school_tasks where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['coordinator']);
  if (select software_role from public.task_templates where id = v.template_id) in ('mentor', 'ftsi_admin', 'trainer') then
    perform app.block('This task belongs to FTSI.');
  end if;
  if v.status <> 'open' then
    perform app.block('This task is already closed.');
  end if;
  perform app.require_staff(v.school_id, v_owner);
  if v.owner_id is not distinct from v_owner then
    perform app.block('This person already has the task.');
  end if;
  select full_name into v_name from public.profiles where id = v_owner;
  update public.school_tasks set owner_id = v_owner, owner_chosen = true,
    history = history || app.task_note(case when v.owner_id is null then 'Given to ' || v_name
      else 'Moved from ' || (select full_name from public.profiles where id = v.owner_id) || ' to ' || v_name end)
  where id = v.id;
  perform app.write_audit_log(v.school_id, 'task.owner_changed', 'school_tasks', v.id, jsonb_build_object('owner', v.owner_id), jsonb_build_object('owner', v_owner));
  perform app.notify(v_owner, v.school_id, 'task_given', (select action from public.task_templates where id = v.template_id), '/school/' || v.school_id || '/tasks');
  return 'Task given to ' || v_name || '.';
end;
$$;

-- Adds the tasks that belong to something that just happened, such as a trip or a purchase.
create or replace function app.cmd_add_event_tasks(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator']);
  v_event text := p ->> 'event';
  v_session public.academic_sessions := app.current_session(v_school);
  v_count int;
begin
  if v_event is null or v_event not in ('incident', 'purchase', 'trip', 'expert', 'ipr_minor', 'paid_filing') then
    perform app.block('Choose what happened.');
  end if;
  insert into public.school_tasks (school_id, session_id, template_id, occurrence_key, starts_on, due_on, owner_id)
  select v_school, v_session.id, t.id, 'event:' || app.today(), app.today(), app.today() + case v_event when 'incident' then 0 else 7 end,
    app.task_owner(v_school, v_session.id, t.software_role, t.pillar_id)
  from public.task_templates t
  where t.event = v_event and t.version = app.get_shared_settings() -> 'programme_version' ->> 'current'
  on conflict (session_id, template_id, occurrence_key) do nothing;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    perform app.block('These tasks were already added today.');
  end if;
  perform app.write_audit_log(v_school, 'task.event_added', 'school_tasks', null, null, jsonb_build_object('event', v_event));
  return v_count || case v_count when 1 then ' task added.' else ' tasks added.' end;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. The year plan
-- -----------------------------------------------------------------------------

create or replace function app.working_plan(p_school_id uuid)
returns public.annual_plans language sql stable security definer set search_path = '' as $$
  select p.* from public.annual_plans p
  where p.session_id = (app.current_session(p_school_id)).id and p.status in ('draft', 'submitted')
  order by p.version desc limit 1;
$$;

-- Opens the next version. The approved one stays in force until this one is approved.
create or replace function app.new_plan_version(p_school_id uuid)
returns public.annual_plans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.academic_sessions := app.current_session(p_school_id);
  v_old public.annual_plans;
  v public.annual_plans;
begin
  if not exists (select 1 from public.audits where session_id = v_session.id and kind = 'baseline' and is_current and status = 'locked') then
    perform app.block('Lock the readiness baseline before planning.');
  end if;
  if (app.working_plan(p_school_id)).id is not null then
    perform app.block('Finish the open plan version first.');
  end if;
  select * into v_old from public.annual_plans where session_id = v_session.id and status = 'approved';
  insert into public.annual_plans (school_id, session_id, version, goals, starts_later_pillars, created_by)
  values (p_school_id, v_session.id, (select coalesce(max(version), 0) + 1 from public.annual_plans where session_id = v_session.id),
    coalesce(v_old.goals, '{}'), coalesce(v_old.starts_later_pillars, '{}'), (select auth.uid()))
  returning * into v;
  if v_old.id is null then
    insert into public.plan_targets (school_id, plan_id, target_template_id, agreed_value)
    select p_school_id, v.id, t.id, t.suggested_value from public.target_templates t
    where t.version = app.get_shared_settings() -> 'programme_version' ->> 'current';
  else
    insert into public.plan_targets (school_id, plan_id, target_template_id, agreed_value)
    select p_school_id, v.id, target_template_id, agreed_value from public.plan_targets where plan_id = v_old.id;
    insert into public.plan_steps (school_id, plan_id, template_id, occurrence, status, planned_on, class_section_ids, teacher_id, reason)
    select p_school_id, v.id, template_id, occurrence, status, planned_on, class_section_ids, teacher_id, reason from public.plan_steps where plan_id = v_old.id;
  end if;
  perform app.write_audit_log(p_school_id, 'plan.started', 'annual_plans', v.id, null, jsonb_build_object('version', v.version));
  return v;
end;
$$;

create or replace function app.cmd_start_plan(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator']);
  v public.annual_plans := app.new_plan_version(v_school);
begin
  if v.version = 1 then
    return 'Year plan started.';
  end if;
  return 'Version ' || v.version || ' started. The approved version stays in force until the new one is approved.';
end;
$$;

create or replace function app.draft_plan(p_school_id uuid)
returns public.annual_plans language plpgsql security definer set search_path = '' as $$
declare
  v public.annual_plans := app.working_plan(p_school_id);
begin
  if v.id is null then
    perform app.block('Start a plan version first.');
  elsif v.status <> 'draft' then
    perform app.block('This plan is with the Principal and cannot be edited.');
  end if;
  return v;
end;
$$;

create or replace function app.cmd_save_plan(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator']);
  v_plan public.annual_plans := app.draft_plan(v_school);
  v_goals text[];
  v_later jsonb;
  v_target record;
begin
  select coalesce(array_agg(app.clean_text(g.value, 'Goal', 10, 240) order by g.ordinality), '{}') into v_goals
  from (select * from jsonb_array_elements_text(coalesce(p -> 'goals', '[]')) with ordinality where trim(value) <> '' order by ordinality limit 3) as g;
  select coalesce(jsonb_object_agg(l.key, app.clean_text(l.value, 'Later-start reason', 5, 200)), '{}') into v_later
  from jsonb_each_text(coalesce(p -> 'startsLater', '{}')) as l where trim(l.value) <> '' and l.key ~ '^[1-6]$';
  for v_target in
    select pt.id, t.label, t.unit, p -> 'targets' -> t.key as given
    from public.plan_targets pt join public.target_templates t on t.id = pt.target_template_id where pt.plan_id = v_plan.id and p -> 'targets' ? t.key
  loop
    if jsonb_typeof(v_target.given) <> 'number' or (v_target.given)::numeric <> trunc((v_target.given)::numeric)
        or (v_target.given)::numeric not between 0 and (case v_target.unit when '%' then 100 else 1000 end) then
      raise exception 'VALIDATION: % must be a whole number from 0 to %.', v_target.label, case v_target.unit when '%' then 100 else 1000 end using errcode = '22023';
    end if;
    update public.plan_targets set agreed_value = (v_target.given)::numeric where id = v_target.id;
  end loop;
  update public.annual_plans set goals = v_goals, starts_later_pillars = v_later where id = v_plan.id;
  if not coalesce((p ->> 'submit')::boolean, false) then
    perform app.write_audit_log(v_school, 'plan.saved', 'annual_plans', v_plan.id, null, null);
    return 'Draft saved.';
  end if;
  if cardinality(v_goals) = 0 then
    perform app.block('Add at least one school goal before submitting.');
  end if;
  update public.annual_plans set status = 'submitted', submitted_at = now(), return_reason = null where id = v_plan.id;
  perform app.write_audit_log(v_school, 'plan.submitted', 'annual_plans', v_plan.id, null, null);
  perform app.notify_school_role(v_school, 'principal', 'plan_submitted', 'Year plan version ' || v_plan.version || ' is waiting for your decision', '/school/' || v_school || '/approvals', 'high');
  return 'Plan submitted to the Principal.';
end;
$$;

-- Plans steps, moves them, or leaves them out this year. On an approved plan this opens the next version.
create or replace function app.cmd_save_plan_steps(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_plan public.annual_plans := app.working_plan(v_school);
  v_new boolean := false;
  v_step jsonb;
  v_template public.activity_templates;
  v_sections uuid[];
  v_teacher uuid;
  v_on date;
  v_blocked int := 0;
  v_count int := 0;
begin
  if v_plan.id is null then
    v_plan := app.new_plan_version(v_school);
    v_new := v_plan.version > 1;
  end if;
  v_plan := app.draft_plan(v_school);
  if jsonb_typeof(p -> 'steps') is distinct from 'array' or jsonb_array_length(p -> 'steps') not between 1 and 60 then
    perform app.block('Choose at least one step.');
  end if;
  for v_step in select * from jsonb_array_elements(p -> 'steps') loop
    select a.* into v_template from public.activity_templates a
    where a.code = v_step ->> 'code' and a.version = app.get_shared_settings() -> 'programme_version' ->> 'current'
      and (v_step ->> 'occurrence')::int between 1 and jsonb_array_length(a.windows);
    if not found then
      perform app.missing('Step');
    end if;
    delete from public.plan_steps where plan_id = v_plan.id and template_id = v_template.id and occurrence = (v_step ->> 'occurrence')::int;
    v_count := v_count + 1;
    if v_step ->> 'status' = 'planned' then
      v_on := app.check_date(v_step ->> 'plannedOn', 'Date');
      if v_on not between v_session.starts_on and v_session.ends_on then
        perform app.block('The date must fall in the ' || v_session.label || ' session.');
      end if;
      v_teacher := (v_step ->> 'teacherId')::uuid;
      if v_teacher is not null then
        perform app.require_staff(v_school, v_teacher);
      end if;
      select coalesce(array_agg(c.id), '{}') into v_sections from public.class_sections c
      where c.session_id = v_session.id and c.id in (select x::uuid from jsonb_array_elements_text(coalesce(v_step -> 'sectionIds', '[]')) as x);
      if cardinality(v_sections) <> jsonb_array_length(coalesce(v_step -> 'sectionIds', '[]')) then
        perform app.missing('Class');
      end if;
      insert into public.plan_steps (school_id, plan_id, template_id, occurrence, status, planned_on, class_section_ids, teacher_id, created_by)
      values (v_school, v_plan.id, v_template.id, (v_step ->> 'occurrence')::int, 'planned', v_on, v_sections, v_teacher, (select auth.uid()));
      if exists (select 1 from public.blocked_dates where session_id = v_session.id and v_on between starts_on and ends_on) then
        v_blocked := v_blocked + 1;
      end if;
    elsif v_step ->> 'status' = 'not_this_year' then
      insert into public.plan_steps (school_id, plan_id, template_id, occurrence, status, reason, created_by)
      values (v_school, v_plan.id, v_template.id, (v_step ->> 'occurrence')::int, 'not_this_year', app.clean_text(v_step ->> 'reason', 'Reason', 5, 200), (select auth.uid()));
    elsif v_step ->> 'status' is distinct from 'open' then
      raise exception 'VALIDATION: Choose what to do with this step.' using errcode = '22023';
    end if;
  end loop;
  perform app.write_audit_log(v_school, 'plan.steps_saved', 'annual_plans', v_plan.id, null, jsonb_build_object('steps', v_count));
  return case v_count when 1 then 'Step saved.' else v_count || ' steps saved.' end
    || case when v_new then ' This opened version ' || v_plan.version || '. Submit it when you are ready.' else '' end
    || case v_blocked when 0 then '' when 1 then ' One date falls on blocked dates.' else ' ' || v_blocked || ' dates fall on blocked dates.' end;
end;
$$;

create or replace function app.cmd_decide_plan(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.annual_plans;
  v_role text;
  v_path text;
begin
  select * into v from public.annual_plans where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['principal']);
  v_path := '/school/' || v.school_id || '/plan';
  if v.status <> 'submitted' then
    perform app.block('This plan is not waiting for a decision.');
  end if;
  if not coalesce((p ->> 'approve')::boolean, false) then
    update public.annual_plans set status = 'draft', return_reason = app.clean_text(p ->> 'reason', 'Reason', 10, 400) where id = v.id;
    perform app.write_audit_log(v.school_id, 'plan.returned', 'annual_plans', v.id, null, null);
    perform app.notify_school_role(v.school_id, 'coordinator', 'plan_returned', 'Year plan version ' || v.version || ' was returned', v_path, 'high');
    return 'Plan returned to the Coordinator.';
  end if;
  update public.annual_plans set status = 'superseded' where session_id = v.session_id and status = 'approved';
  update public.annual_plans set status = 'approved', decided_by = (select auth.uid()), decided_at = now() where id = v.id;
  perform app.refresh_tasks(v.school_id);
  perform app.write_audit_log(v.school_id, 'plan.approved', 'annual_plans', v.id, null, jsonb_build_object('version', v.version));
  perform app.notify_school_role(v.school_id, 'coordinator', 'plan_approved', 'Year plan version ' || v.version || ' approved', v_path);
  perform app.notify_mentor(v.school_id, 'plan_approved', (select name from public.schools where id = v.school_id) || ': year plan approved', v_path);
  return 'Year plan version ' || v.version || ' approved.';
end;
$$;

revoke execute on all functions in schema app from public;
