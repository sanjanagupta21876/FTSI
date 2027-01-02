-- =============================================================================
-- FTSI OS Migration 0016: Online induction, orientation sessions and their reminders
--
-- Induction is seven short parts that each person reads and ticks. Orientation is a live
-- online session that FTSI plans for one school or for all of them. People say that they
-- will come, the office records who came, and those who came may leave feedback.
-- =============================================================================

create table public.induction_reads (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  user_id uuid not null references public.profiles(id),
  -- The parts are in src/lib/workspace/induction.ts.
  part text not null check (part in ('welcome', 'pillars', 'year', 'school_roles', 'ftsi_roles', 'policies', 'results')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, user_id, part)
);
create index idx_induction_reads_user on public.induction_reads (user_id);

create table public.orientation_sessions (
  id uuid primary key default gen_random_uuid(),
  -- Null: every school in onboarding or active.
  school_id uuid references public.schools(id),
  title text not null,
  about text not null,
  agenda text not null default '',
  host text not null,
  starts_at timestamptz not null,
  minutes int not null check (minutes between 15 and 480),
  meeting_url text not null check (meeting_url like 'https://%'),
  audience text[] not null check (cardinality(audience) > 0 and audience <@ array['principal', 'coordinator', 'pillar_lead', 'teacher']),
  status text not null default 'scheduled' check (status in ('scheduled', 'held', 'cancelled')),
  cancel_reason text,
  recording_url text check (recording_url like 'https://%'),
  -- [{"label": ..., "url": "https://..."}]
  materials jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create index idx_orientation_sessions_school on public.orientation_sessions (school_id);
create index idx_orientation_sessions_starts on public.orientation_sessions (starts_at);

create table public.orientation_seats (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.orientation_sessions(id),
  school_id uuid not null references public.schools(id),
  user_id uuid not null references public.profiles(id),
  -- Null until the office records who came.
  attended boolean,
  rating int check (rating between 1 and 5),
  feedback text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (session_id, school_id, user_id),
  check (rating is null or attended)
);
create index idx_orientation_seats_school on public.orientation_seats (school_id);
create index idx_orientation_seats_user on public.orientation_seats (user_id);

do $$
declare
  t text;
begin
  foreach t in array array['induction_reads', 'orientation_sessions', 'orientation_seats'] loop
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function app.set_updated_at();', t, t);
    execute format('alter table public.%I enable row level security;', t);
    execute format('revoke all on public.%I from public, anon, authenticated;', t);
    execute format('grant select on public.%I to authenticated;', t);
    execute format('grant all on public.%I to service_role;', t);
  end loop;
end $$;
create policy induction_reads_read on public.induction_reads for select to authenticated
  using (school_id in (select app.my_school_ids()) or (select app.has_internal_role(array['admin', 'programme', 'ops'])));
create policy orientation_seats_read on public.orientation_seats for select to authenticated
  using (school_id in (select app.my_school_ids()) or (select app.has_internal_role(array['admin', 'programme', 'ops'])));
create policy orientation_sessions_read on public.orientation_sessions for select to authenticated
  using (
    (select app.has_internal_role(array['admin', 'programme', 'ops']))
    or school_id in (select app.my_school_ids())
    or (school_id is null and exists (select 1 from app.my_school_ids()))
  );

-- -----------------------------------------------------------------------------
-- Induction
-- -----------------------------------------------------------------------------
create or replace function app.cmd_finish_induction_part(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator', 'pillar_lead', 'teacher'], array['onboarding', 'active']);
  v_part text := p ->> 'part';
  v_count int;
begin
  if v_part is null or v_part not in ('welcome', 'pillars', 'year', 'school_roles', 'ftsi_roles', 'policies', 'results') then
    perform app.missing('Induction part');
  end if;
  insert into public.induction_reads (school_id, user_id, part, created_by)
  values (v_school, (select auth.uid()), v_part, (select auth.uid()))
  on conflict (school_id, user_id, part) do nothing;
  select count(*) into v_count from public.induction_reads where school_id = v_school and user_id = (select auth.uid());
  if v_count = 7 then
    perform app.write_audit_log(v_school, 'induction.finished', 'induction_reads', null, null, jsonb_build_object('role', v_role));
    return 'You have finished the induction.';
  end if;
  return 'Done. ' || 7 - v_count || case when v_count = 6 then ' part left.' else ' parts left.' end;
end;
$$;

-- -----------------------------------------------------------------------------
-- Orientation sessions, planned by the office
-- -----------------------------------------------------------------------------
create or replace function app.clean_link(p_value text, p_label text, p_optional boolean default false)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := trim(coalesce(p_value, ''));
begin
  if v = '' and p_optional then
    return null;
  end if;
  if char_length(v) > 500 or v !~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}([/?#]\S*)?$' then
    raise exception 'VALIDATION: % must be a full https:// link.', p_label using errcode = '22023';
  end if;
  return v;
end;
$$;

-- Everyone a session is meant for.
create or replace function app.orientation_people(p public.orientation_sessions)
returns table (school_id uuid, user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.school_id, m.user_id
  from public.school_memberships m join public.schools s on s.id = m.school_id
  where m.status = 'active' and m.role = any (p.audience) and s.status in ('onboarding', 'active')
    and (p.school_id is null or s.id = p.school_id);
$$;

create or replace function app.cmd_save_orientation(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin', 'ops']);
  v public.orientation_sessions;
  v_before timestamptz;
  v_on date := app.check_date(p ->> 'on', 'Date');
  v_school uuid := nullif(p ->> 'schoolId', '')::uuid;
  v_audience text[];
  r record;
begin
  if coalesce(p ->> 'at', '') !~ '^([01]\d|2[0-3]):[0-5]\d$' then
    perform app.block('Choose a start time.');
  end if;
  if v_school is not null and not exists (select 1 from public.schools where id = v_school and status in ('onboarding', 'active')) then
    perform app.missing('School');
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_audience
  from jsonb_array_elements_text(case when jsonb_typeof(p -> 'audience') = 'array' then p -> 'audience' else '[]' end) as x
  where x in ('principal', 'coordinator', 'pillar_lead', 'teacher');
  if cardinality(v_audience) = 0 then
    perform app.block('Choose who the session is for.');
  end if;
  if coalesce((p ->> 'minutes')::numeric, 0) < 15 then
    perform app.block('A session needs at least 15 minutes.');
  end if;
  if p ->> 'id' is not null then
    select * into v from public.orientation_sessions where id = (p ->> 'id')::uuid for update;
    if not found then
      perform app.missing('Session');
    end if;
    if v.status <> 'scheduled' then
      perform app.block('Only a planned session can be changed.');
    end if;
    v_before := v.starts_at;
    -- People have already said that they will come, so it stays with the same school.
    v_school := v.school_id;
  else
    v.id := gen_random_uuid();
  end if;
  v.starts_at := (v_on::text || ' ' || (p ->> 'at'))::timestamp at time zone 'Asia/Kolkata';
  if v.starts_at <= now() or v_on > app.today() + 365 then
    perform app.block('Choose a time from now to one year ahead.');
  end if;

  insert into public.orientation_sessions as o (id, school_id, title, about, agenda, host, starts_at, minutes, meeting_url, audience, created_by)
  values (
    v.id, v_school, app.clean_text(p ->> 'title', 'Title', 3, 120), app.clean_text(p ->> 'about', 'What it covers', 5, 600),
    app.clean_text(p ->> 'agenda', 'Agenda', 0, 1000), app.clean_text(p ->> 'host', 'Who leads it', 3, 80), v.starts_at,
    app.check_count((p ->> 'minutes')::int, 'Length in minutes', 480), app.clean_link(p ->> 'meetingUrl', 'Meeting link'), v_audience, (select auth.uid()))
  on conflict (id) do update
  set title = excluded.title, about = excluded.about, agenda = excluded.agenda, host = excluded.host, starts_at = excluded.starts_at,
      minutes = excluded.minutes, meeting_url = excluded.meeting_url, audience = excluded.audience
  returning * into v;
  perform app.write_audit_log(v.school_id, 'orientation.' || case when v_before is null then 'planned' else 'updated' end, 'orientation_sessions', v.id, null, jsonb_build_object('title', v.title));

  if v_before is distinct from v.starts_at then
    for r in select * from app.orientation_people(v) loop
      perform app.notify(r.user_id, r.school_id, 'orientation_planned',
        case when v_before is null then 'Orientation session on ' else 'New time for the orientation session: ' end || to_char(v.starts_at at time zone 'Asia/Kolkata', 'DD Mon YYYY, HH24:MI'),
        '/school/' || r.school_id || '/induction');
    end loop;
  end if;
  return case when v_before is null then 'Session planned. The people it is for have been told.' else 'Session saved.' end;
end;
$$;

create or replace function app.lock_orientation(p_id text)
returns public.orientation_sessions language plpgsql security definer set search_path = '' as $$
declare
  v public.orientation_sessions;
begin
  select * into v from public.orientation_sessions where id = p_id::uuid for update;
  if not found then
    perform app.missing('Session');
  end if;
  return v;
end;
$$;

create or replace function app.cmd_cancel_orientation(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin', 'ops']);
  v public.orientation_sessions := app.lock_orientation(p ->> 'id');
  r record;
begin
  if v.status <> 'scheduled' then
    perform app.block('Only a planned session can be cancelled.');
  end if;
  update public.orientation_sessions set status = 'cancelled', cancel_reason = app.clean_text(p ->> 'reason', 'Reason', 5, 300) where id = v.id;
  perform app.write_audit_log(v.school_id, 'orientation.cancelled', 'orientation_sessions', v.id, null, jsonb_build_object('title', v.title));
  for r in select school_id, user_id from public.orientation_seats where session_id = v.id loop
    perform app.notify(r.user_id, r.school_id, 'orientation_cancelled', 'Cancelled: ' || v.title, '/school/' || r.school_id || '/induction', 'high');
  end loop;
  return 'Session cancelled. The people who were coming have been told.';
end;
$$;

-- After the session: who came, the recording and the materials. It can be corrected later.
create or replace function app.cmd_record_orientation(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin', 'ops']);
  v public.orientation_sessions := app.lock_orientation(p ->> 'id');
  v_materials jsonb := '[]';
  v_count int;
  r record;
begin
  if v.status = 'cancelled' then
    perform app.block('This session was cancelled.');
  end if;
  if v.starts_at > now() then
    perform app.block('Record the session after it has started.');
  end if;
  if jsonb_typeof(p -> 'attended') is distinct from 'array' or jsonb_typeof(p -> 'materials') is distinct from 'array' or jsonb_array_length(p -> 'materials') > 5 then
    perform app.block('Please check the form.');
  end if;
  for r in select m ->> 'label' as label, m ->> 'url' as url from jsonb_array_elements(p -> 'materials') as m loop
    v_materials := v_materials || jsonb_build_object('label', app.clean_text(r.label, 'Name of the material', 2, 80), 'url', app.clean_link(r.url, 'Link to the material'));
  end loop;
  update public.orientation_sessions set status = 'held', recording_url = app.clean_link(p ->> 'recordingUrl', 'Recording', true), materials = v_materials where id = v.id;

  -- Only people the session was for, or who had said they would come, can be marked.
  insert into public.orientation_seats (session_id, school_id, user_id, attended, created_by)
  select v.id, q.school_id, q.user_id, true, (select auth.uid())
  from app.orientation_people(v) q
  where exists (select 1 from jsonb_array_elements(p -> 'attended') a where a ->> 'userId' = q.user_id::text and a ->> 'schoolId' = q.school_id::text)
  on conflict (session_id, school_id, user_id) do nothing;
  update public.orientation_seats s
  set attended = x.came, rating = case when x.came then s.rating end, feedback = case when x.came then s.feedback end
  from (
    select o.id, exists (select 1 from jsonb_array_elements(p -> 'attended') a where a ->> 'userId' = o.user_id::text and a ->> 'schoolId' = o.school_id::text) as came
    from public.orientation_seats o where o.session_id = v.id
  ) x
  where s.id = x.id and s.attended is distinct from x.came;
  select count(*) into v_count from public.orientation_seats where session_id = v.id and attended;
  perform app.write_audit_log(v.school_id, 'orientation.recorded', 'orientation_sessions', v.id, null, jsonb_build_object('attended', v_count));
  if v.status = 'scheduled' then
    for r in select school_id, user_id from public.orientation_seats where session_id = v.id and attended loop
      perform app.notify(r.user_id, r.school_id, 'orientation_feedback', 'How was the orientation session? Give your feedback', '/school/' || r.school_id || '/induction');
    end loop;
  end if;
  return 'Saved. ' || v_count || case when v_count = 1 then ' person' else ' people' end || ' attended.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Orientation sessions, for the people at a school
-- -----------------------------------------------------------------------------
create or replace function app.cmd_join_orientation(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator', 'pillar_lead', 'teacher'], array['onboarding', 'active']);
  v public.orientation_sessions := app.lock_orientation(p ->> 'id');
  v_join boolean := coalesce((p ->> 'join')::boolean, true);
begin
  if v.school_id is distinct from v_school and v.school_id is not null or not v_role = any (v.audience) then
    perform app.missing('Session');
  end if;
  if v.status <> 'scheduled' then
    perform app.block('This session is over or cancelled.');
  end if;
  if v_join then
    insert into public.orientation_seats (session_id, school_id, user_id, created_by)
    values (v.id, v_school, (select auth.uid()), (select auth.uid())) on conflict (session_id, school_id, user_id) do nothing;
    return 'You are on the list. The meeting link is shown here.';
  end if;
  delete from public.orientation_seats where session_id = v.id and school_id = v_school and user_id = (select auth.uid());
  return 'You are no longer on the list.';
end;
$$;

create or replace function app.cmd_rate_orientation(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator', 'pillar_lead', 'teacher'], array['onboarding', 'active']);
  v_rating int := app.check_count((p ->> 'rating')::int, 'Rating', 5);
begin
  if v_rating < 1 then
    perform app.block('Choose a rating from 1 to 5.');
  end if;
  update public.orientation_seats set rating = v_rating, feedback = app.opt_text(p ->> 'feedback', 'Feedback')
  where session_id = (p ->> 'id')::uuid and school_id = v_school and user_id = (select auth.uid()) and attended;
  if not found then
    perform app.block('Feedback opens for people who attended.');
  end if;
  return 'Thank you for your feedback.';
end;
$$;

-- -----------------------------------------------------------------------------
-- The daily job also reminds people about sessions and MOUs. As in 0012, with one more step.
-- -----------------------------------------------------------------------------
create or replace function app.onboarding_reminders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := app.today();
  v_count int := 0;
  r record;
begin
  for r in
    select s.school_id, s.user_id, o.id, o.title, o.starts_at from public.orientation_seats s join public.orientation_sessions o on o.id = s.session_id
    where o.status = 'scheduled' and (o.starts_at at time zone 'Asia/Kolkata')::date in (v_today, v_today + 1) and o.starts_at > now()
  loop
    v_count := v_count + app.remind(r.user_id, r.school_id, 'orientation_soon', r.id || ':' || r.starts_at::text,
      'Orientation session on ' || to_char(r.starts_at at time zone 'Asia/Kolkata', 'DD Mon, HH24:MI') || ': ' || r.title, '/school/' || r.school_id || '/induction');
  end loop;
  -- An MOU that has waited three days for the Principal.
  for r in
    select m.id, m.school_id, p.user_id from public.mous m join public.school_memberships p on p.school_id = m.school_id and p.role = 'principal' and p.status = 'active'
    where m.status = 'review' and m.updated_at < now() - interval '3 days'
  loop
    v_count := v_count + app.remind(r.user_id, r.school_id, 'mou_waiting', r.id || ':' || to_char(v_today, 'IYYY-IW'), 'The MOU is waiting for your answer', '/school/' || r.school_id || '/mou', 'high');
  end loop;
  -- 60 and 30 days before a signed MOU ends, unless a renewal has begun.
  for r in
    select m.id, m.school_id, m.ends_on, s.name, i.user_id, case when m.ends_on <= v_today + 30 then 30 else 60 end as step
    from public.mous m join public.schools s on s.id = m.school_id and s.status in ('onboarding', 'active')
    join public.internal_roles i on i.role = 'ops' and i.is_active and i.starts_on <= v_today and (i.ends_on is null or i.ends_on >= v_today)
    where m.status = 'signed' and m.ends_on between v_today and v_today + 60
      and not exists (select 1 from public.mous n where n.school_id = m.school_id and n.version > m.version and n.status <> 'cancelled')
  loop
    v_count := v_count + app.remind(r.user_id, r.school_id, 'mou_ending', r.id || ':' || r.step, 'The MOU with ' || r.name || ' ends on ' || app.say_date(r.ends_on), '/admin/mous/' || r.school_id, 'high');
  end loop;
  return v_count;
end;
$$;

create or replace function app.run_daily()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := app.today();
  v_reports int;
  v_members int;
  v_mentors int;
  v_tasks int := (select count(*) from public.school_tasks);
  v_reminders int := 0;
  v_failed uuid[] := '{}';
  v_school uuid;
begin
  -- Two runs at the same moment wait for each other.
  perform pg_advisory_xact_lock(hashtextextended('ftsi_daily_job', 0));
  update public.school_memberships set status = 'ended' where status = 'active' and ends_on < v_today;
  get diagnostics v_members = row_count;
  update public.mentor_assignments set status = 'ended' where status = 'active' and ends_on < v_today;
  get diagnostics v_mentors = row_count;
  v_reports := app.open_reports();
  for v_school in select id from public.schools where status = 'active' order by id loop
    begin
      perform app.refresh_tasks(v_school);
      v_reminders := v_reminders + app.school_reminders(v_school);
    exception when others then
      -- One school's problem must not stop the others.
      v_failed := v_failed || v_school;
    end;
  end loop;
  v_reminders := v_reminders + app.onboarding_reminders();
  return jsonb_build_object('reportsOpened', v_reports, 'membershipsEnded', v_members, 'mentorsEnded', v_mentors,
    'tasksAdded', (select count(*) from public.school_tasks) - v_tasks, 'reminders', v_reminders, 'failedSchools', to_jsonb(v_failed));
end;
$$;

revoke execute on all functions in schema app from public;
grant execute on function app.run_daily() to service_role;
