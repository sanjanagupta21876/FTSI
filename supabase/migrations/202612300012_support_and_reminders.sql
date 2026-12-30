-- =============================================================================
-- FTSI OS Migration 0012: Evidence, lab use, mentoring, help and reminders, live
-- =============================================================================

alter table public.evidence_items
  add column link_broken_at timestamptz,
  add column link_broken_by uuid references public.profiles(id);
create index idx_evidence_items_link_broken_by on public.evidence_items (link_broken_by);

alter table public.actions add column pillar_id uuid references public.pillars(id);
create index idx_actions_pillar on public.actions (pillar_id);

-- A question from the Coordinator about one activity or one pillar, and the mentor's answers.
create table public.help_messages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  activity_id uuid,
  pillar_id uuid references public.pillars(id),
  side text not null check (side in ('school', 'mentor')),
  author_id uuid not null references public.profiles(id),
  text text not null check (char_length(text) between 5 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (num_nonnulls(activity_id, pillar_id) = 1),
  foreign key (school_id, activity_id) references public.activities(school_id, id)
);
create index idx_help_messages_school on public.help_messages (school_id, created_at);
create index idx_help_messages_activity on public.help_messages (school_id, activity_id);
create index idx_help_messages_pillar on public.help_messages (pillar_id);
create index idx_help_messages_author on public.help_messages (author_id);
create trigger trg_help_messages_updated_at before update on public.help_messages for each row execute function app.set_updated_at();
alter table public.help_messages enable row level security;
create policy help_messages_read on public.help_messages for select to authenticated
  using ((select app.has_internal_role(array['admin', 'programme', 'ops'])) or (select app.is_school_mentor(school_id)) or (select app.has_school_role(school_id, array['principal', 'coordinator'])));
revoke all on public.help_messages from anon, authenticated;
grant select on public.help_messages to authenticated;
grant all on public.help_messages to service_role;

-- -----------------------------------------------------------------------------
-- Evidence and lab
-- -----------------------------------------------------------------------------

create or replace function app.cmd_save_evidence(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'pillar_lead', 'teacher']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_need public.evidence_requirements;
  v_old public.evidence_items;
  v_on date := app.check_date(p ->> 'evidenceOn', 'Evidence date');
  v_link boolean := p ->> 'storage' = 'link';
  v_media boolean := coalesce((p ->> 'hasStudentMedia')::boolean, false);
  v_consent boolean := coalesce((p ->> 'consentConfirmed')::boolean, false);
  v_url text := trim(coalesce(p ->> 'url', ''));
  v_activity uuid := (p ->> 'activityId')::uuid;
  v_id uuid;
begin
  select * into v_need from public.evidence_requirements where id = (p ->> 'requirementId')::uuid;
  if not found then
    perform app.missing('Checklist item');
  end if;
  if v_role = 'pillar_lead' and not app.leads_pillar(v_session.id, (select auth.uid()), v_need.pillar_id) then
    perform app.block('You can only add evidence for the pillars you lead.');
  end if;
  if p ->> 'id' is not null then
    select * into v_old from public.evidence_items where id = (p ->> 'id')::uuid and school_id = v_school and session_id = v_session.id for update;
    if not found then
      perform app.missing('Evidence');
    end if;
    if v_old.status = 'accepted' and v_old.link_broken_at is null then
      perform app.block('Accepted evidence cannot be changed.');
    end if;
  end if;
  if v_on > app.today() or v_on < v_session.starts_on then
    perform app.block('The evidence date must fall in this session and cannot be in the future.');
  end if;
  if coalesce(p ->> 'storage', '') not in ('link', 'held_at_school') then
    perform app.block('Choose where the record is kept.');
  end if;
  if v_link and not app.is_safe_url(v_url) then
    perform app.block('Enter a complete https:// link to the school''s own storage.');
  end if;
  if v_media and not v_link then
    perform app.block('Student media must stay in the school''s own storage and be referenced by a link.');
  end if;
  if v_media and not v_consent then
    perform app.block('Confirm that written parental consent is held for every student shown.');
  end if;
  if v_activity is not null and not exists (select 1 from public.activities where id = v_activity and school_id = v_school and session_id = v_session.id) then
    perform app.missing('Activity');
  end if;
  if v_old.id is null then
    insert into public.evidence_items (school_id, session_id, requirement_id, activity_id, title, evidence_on, storage, url, has_student_media, consent_confirmed, created_by)
    values (v_school, v_session.id, v_need.id, v_activity, v_need.label, v_on, p ->> 'storage', case when v_link then v_url end, v_media, v_media and v_consent, (select auth.uid()))
    returning id into v_id;
  else
    update public.evidence_items set requirement_id = v_need.id, activity_id = v_activity, title = v_need.label, evidence_on = v_on, storage = p ->> 'storage',
      url = case when v_link then v_url end, has_student_media = v_media, consent_confirmed = v_media and v_consent, status = 'added',
      review_note = null, reviewed_by = null, reviewed_at = null, link_broken_at = null, link_broken_by = null
    where id = v_old.id returning id into v_id;
  end if;
  perform app.write_audit_log(v_school, case when v_old.id is null then 'evidence.added' else 'evidence.corrected' end, 'evidence_items', v_id, null, null);
  perform app.notify_mentor(v_school, 'evidence_added', 'Evidence to review: ' || v_need.label, '/mentor/reviews');
  return 'Evidence sent for mentor review.';
end;
$$;

create or replace function app.cmd_review_evidence(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.evidence_items;
  v_role text;
  v_status text := case when coalesce((p ->> 'accept')::boolean, false) then 'accepted' else 'returned' end;
begin
  select * into v from public.evidence_items where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['mentor']);
  if v.status <> 'added' then
    perform app.block('This evidence is not waiting for review.');
  end if;
  update public.evidence_items set status = v_status, reviewed_by = (select auth.uid()), reviewed_at = now(),
    review_note = case when v_status = 'accepted' then app.opt_text(p ->> 'note', 'Feedback') else app.clean_text(p ->> 'note', 'Reason', 10, 600) end
  where id = v.id;
  perform app.write_audit_log(v.school_id, 'evidence.' || v_status, 'evidence_items', v.id, null, null);
  perform app.notify_school_role(v.school_id, 'coordinator', 'evidence_' || v_status, 'Evidence ' || v_status || ': ' || v.title,
    '/school/' || v.school_id || '/evidence', case when v_status = 'accepted' then 'normal' else 'high' end);
  return 'Evidence ' || v_status || '.';
end;
$$;

-- The software never opens a private link itself. A person who finds that it does not open says so here.
create or replace function app.cmd_report_broken_link(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.evidence_items;
  v_role text;
begin
  select * into v from public.evidence_items where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['mentor', 'principal', 'coordinator', 'pillar_lead', 'teacher']);
  if v.url is null then
    perform app.block('This record has no link.');
  elsif v.link_broken_at is not null then
    perform app.block('This link is already reported. The school will replace it.');
  end if;
  update public.evidence_items set link_broken_at = now(), link_broken_by = (select auth.uid()) where id = v.id;
  perform app.write_audit_log(v.school_id, 'evidence.link_broken', 'evidence_items', v.id, null, null);
  perform app.notify_school_role(v.school_id, 'coordinator', 'evidence_link_broken', 'A link does not open: ' || v.title, '/school/' || v.school_id || '/evidence', 'high');
  return 'Thank you. The Coordinator will replace the link.';
end;
$$;

create or replace function app.cmd_save_lab_week(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'pillar_lead']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_week date := app.check_date(p ->> 'weekStartsOn', 'Week');
  v_timetabled int := app.check_count((p ->> 'timetabled')::int, 'Timetabled periods', 60);
  v_used int := app.check_count((p ->> 'used')::int, 'Used periods', 60);
  v_new boolean;
begin
  if extract(isodow from v_week) <> 1 then
    perform app.block('Choose a Monday as the start of the week.');
  elsif v_week > app.today() or v_week < v_session.starts_on - 6 then
    perform app.block('Choose a week in this session that has already started.');
  elsif v_timetabled = 0 then
    perform app.block('Timetabled periods must be at least 1.');
  elsif v_used > v_timetabled then
    perform app.block('Used periods cannot exceed timetabled periods.');
  end if;
  insert into public.lab_period_logs (school_id, session_id, week_starts_on, timetabled, used, created_by)
  values (v_school, v_session.id, v_week, v_timetabled, v_used, (select auth.uid()))
  on conflict (session_id, week_starts_on) do update set timetabled = excluded.timetabled, used = excluded.used
  returning (xmax = 0) into v_new;
  perform app.write_audit_log(v_school, 'lab.logged', 'lab_period_logs', null, null, jsonb_build_object('week', v_week, 'timetabled', v_timetabled, 'used', v_used));
  return case when v_new then 'Lab week saved.' else 'Lab week updated.' end;
end;
$$;

-- -----------------------------------------------------------------------------
-- Check-ins, visits, actions and recovery plans
-- -----------------------------------------------------------------------------

create or replace function app.cmd_log_check_in(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['mentor']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_on date := app.check_date(p ->> 'heldOn', 'Date');
  v_id uuid;
begin
  if v_on > app.today() or v_on < v_session.starts_on then
    perform app.block('The check-in date must fall in this session and cannot be in the future.');
  end if;
  insert into public.check_ins (school_id, mentor_id, held_on, done, due, blocked, next_step, created_by)
  values (v_school, (select auth.uid()), v_on, app.clean_text(p ->> 'done', 'What was done', 5, 600), app.clean_text(p ->> 'due', 'What is due', 3, 600),
    app.clean_text(p ->> 'blocked', 'What is blocked', 3, 600), app.clean_text(p ->> 'nextStep', 'Next step', 5, 600), (select auth.uid()))
  returning id into v_id;
  perform app.write_audit_log(v_school, 'check_in.logged', 'check_ins', v_id, null, null);
  perform app.notify_school_role(v_school, 'coordinator', 'check_in_logged', 'Your mentor recorded this week''s check-in', '/school/' || v_school || '/actions');
  return 'Check-in recorded.';
end;
$$;

create or replace function app.cmd_plan_visit(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['mentor']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_on date := app.check_date(p ->> 'plannedOn', 'Visit date');
  v_id uuid;
begin
  if v_on < app.today() or v_on > v_session.ends_on then
    perform app.block('Choose a date from today to the end of the session.');
  end if;
  insert into public.visits (school_id, session_id, mentor_id, month, planned_on, created_by)
  values (v_school, v_session.id, (select auth.uid()), date_trunc('month', v_on)::date, v_on, (select auth.uid()))
  on conflict (school_id, month) do nothing returning id into v_id;
  if v_id is null then
    perform app.block('A visit is already recorded for that month.');
  end if;
  perform app.write_audit_log(v_school, 'visit.planned', 'visits', v_id, null, null);
  perform app.notify_school_role(v_school, 'principal', 'visit_planned', 'Mentor visit planned for ' || app.say_date(v_on), '/school/' || v_school || '/actions');
  return 'Visit planned.';
end;
$$;

create or replace function app.cmd_record_visit(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.visits;
  v_role text;
  v_on date := app.check_date(p ->> 'heldOn', 'Visit date');
  v_note record;
  v_notes int := 0;
begin
  select * into v from public.visits where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['mentor']);
  if v.status <> 'planned' then
    perform app.block('This visit has already been recorded.');
  end if;
  if v_on > app.today() or date_trunc('month', v_on) <> date_trunc('month', v.month) then
    perform app.block('The visit date must fall in the planned month and cannot be in the future.');
  end if;
  for v_note in
    select distinct on ((value ->> 'pillarNumber')::int) (value ->> 'pillarNumber')::int as number, value ->> 'mainResult' as result, value ->> 'helpNeeded' as help
    from jsonb_array_elements(coalesce(p -> 'pillarNotes', '[]')) where trim(coalesce(value ->> 'mainResult', '')) <> ''
  loop
    -- The counts come from the activities, never from typing.
    insert into public.visit_pillar_notes (school_id, visit_id, pillar_id, planned_count, done_count, main_result, help_needed, created_by)
    select v.school_id, v.id, app.pillar_id(v_note.number), count(a.id), count(a.id) filter (where r.status in ('submitted', 'accepted')),
      app.clean_text(v_note.result, 'Main result', 5, 300), app.opt_text(v_note.help, 'Help needed'), (select auth.uid())
    from (select 1) one
    left join public.activities a on a.session_id = v.session_id and a.pillar_id = app.pillar_id(v_note.number)
      and date_trunc('month', a.planned_on) = date_trunc('month', v.month) and a.status not in ('draft', 'submitted', 'cancelled')
    left join public.activity_reports r on r.activity_id = a.id;
    v_notes := v_notes + 1;
  end loop;
  if v_notes = 0 then
    perform app.block('Record the result for at least one pillar.');
  end if;
  update public.visits set held_on = v_on, observation = app.clean_text(p ->> 'observation', 'Overall observation', 10, 600), status = 'held' where id = v.id;
  perform app.write_audit_log(v.school_id, 'visit.recorded', 'visits', v.id, null, null);
  perform app.notify_school_role(v.school_id, 'principal', 'visit_recorded', 'Monthly visit notes are ready for your agreement', '/school/' || v.school_id || '/actions', 'high');
  return 'Visit notes sent to the Principal for agreement.';
end;
$$;

create or replace function app.cmd_agree_visit(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.visits;
  v_role text;
begin
  select * into v from public.visits where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['principal']);
  if v.status <> 'held' then
    perform app.block('These visit notes are not waiting for agreement.');
  end if;
  update public.visits set status = 'closed', principal_agreed_by = (select auth.uid()), principal_agreed_at = now() where id = v.id;
  perform app.write_audit_log(v.school_id, 'visit.agreed', 'visits', v.id, null, null);
  perform app.notify(v.mentor_id, v.school_id, 'visit_agreed', 'The Principal agreed your visit notes', '/mentor/schools/' || v.school_id);
  return 'Visit notes agreed and closed.';
end;
$$;

create or replace function app.cmd_create_action(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['mentor', 'principal', 'coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_due date := app.check_date(p ->> 'dueOn', 'Due date');
  v_owner uuid := (p ->> 'ownerId')::uuid;
  v_title text := app.clean_text(p ->> 'title', 'Action', 5, 200);
  v_id uuid;
begin
  if v_due < app.today() or v_due > v_session.ends_on then
    perform app.block('The due date must fall between today and the end of the session.');
  end if;
  perform app.require_staff(v_school, v_owner);
  insert into public.actions (school_id, source_type, title, owner_id, due_on, pillar_id, created_by)
  values (v_school, p ->> 'sourceType', v_title, v_owner, v_due, case when p ->> 'pillarNumber' is not null then app.pillar_id((p ->> 'pillarNumber')::int) end, (select auth.uid()))
  returning id into v_id;
  perform app.write_audit_log(v_school, 'action.created', 'actions', v_id, null, null);
  perform app.notify(v_owner, v_school, 'action_created', 'New improvement action: ' || v_title, '/school/' || v_school || '/actions');
  return 'Improvement action added.';
end;
$$;

create or replace function app.cmd_complete_action(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.actions;
  v_role text;
begin
  select * into v from public.actions where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['mentor', 'principal', 'coordinator', 'pillar_lead', 'teacher']);
  if v_role in ('pillar_lead', 'teacher') and v.owner_id <> (select auth.uid()) then
    raise exception 'FORBIDDEN: Not your action' using errcode = '42501';
  end if;
  if v.status <> 'open' then
    perform app.block('This action is already closed.');
  end if;
  update public.actions set status = 'done', completed_at = now() where id = v.id;
  perform app.write_audit_log(v.school_id, 'action.completed', 'actions', v.id, null, null);
  return 'Action completed.';
end;
$$;

create or replace function app.cmd_create_recovery(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['mentor', 'coordinator']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_pillar uuid := app.pillar_id((p ->> 'pillarNumber')::int);
  v_due date := app.check_date(p ->> 'dueOn', 'Due date');
  v_owner uuid := (p ->> 'ownerId')::uuid;
  v_id uuid;
begin
  if exists (select 1 from public.recovery_plans where session_id = v_session.id and pillar_id = v_pillar and status = 'open') then
    perform app.block('This pillar already has an open recovery plan.');
  end if;
  if v_due <= app.today() or v_due > app.today() + 30 then
    perform app.block('A recovery plan must finish within 30 days.');
  end if;
  perform app.require_staff(v_school, v_owner);
  insert into public.recovery_plans (school_id, session_id, pillar_id, quarter, cause, owner_id, starts_on, due_on, expected_result, created_by)
  values (v_school, v_session.id, v_pillar,
    'q' || ((extract(month from app.today())::int + 8) % 12 / 3 + 1),
    app.clean_text(p ->> 'cause', 'Cause', 10, 400), v_owner, app.today(), v_due, app.clean_text(p ->> 'expectedResult', 'Expected result', 10, 400), (select auth.uid()))
  returning id into v_id;
  perform app.write_audit_log(v_school, 'recovery.created', 'recovery_plans', v_id, null, null);
  perform app.notify_school_role(v_school, 'principal', 'recovery_created', 'Recovery plan opened for Pillar ' || (p ->> 'pillarNumber'), '/school/' || v_school || '/actions');
  perform app.notify(v_owner, v_school, 'recovery_created', 'You own a recovery plan for Pillar ' || (p ->> 'pillarNumber'), '/school/' || v_school || '/actions');
  return 'Recovery plan opened.';
end;
$$;

create or replace function app.cmd_close_recovery(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.recovery_plans;
  v_role text;
begin
  select * into v from public.recovery_plans where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['mentor', 'coordinator']);
  if v.status <> 'open' then
    perform app.block('This recovery plan is already closed.');
  end if;
  if coalesce(p ->> 'status', '') not in ('achieved', 'missed') then
    perform app.block('Choose achieved or missed.');
  end if;
  update public.recovery_plans set status = p ->> 'status', actual_result = app.clean_text(p ->> 'actualResult', 'Actual result', 10, 400) where id = v.id;
  perform app.write_audit_log(v.school_id, 'recovery.' || (p ->> 'status'), 'recovery_plans', v.id, null, null);
  return 'Recovery plan closed.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Help needed
-- -----------------------------------------------------------------------------

create or replace function app.cmd_write_help(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'mentor']);
  v_activity uuid := (p ->> 'activityId')::uuid;
  v_pillar uuid := case when p ->> 'activityId' is null then app.pillar_id((p ->> 'pillarNumber')::int) end;
  v_text text := app.clean_text(p ->> 'text', 'Message', 5, 400);
  v_about text;
  v_path text;
begin
  if v_activity is not null then
    select title into v_about from public.activities where id = v_activity and school_id = v_school;
  else
    select name into v_about from public.pillars where id = v_pillar;
  end if;
  if v_about is null then
    perform app.missing('Activity or pillar');
  end if;
  if v_role = 'mentor' and not exists (select 1 from public.help_messages where school_id = v_school and activity_id is not distinct from v_activity and pillar_id is not distinct from v_pillar) then
    perform app.block('The Coordinator starts the question. Use a check-in or an action to write to the school first.');
  end if;
  insert into public.help_messages (school_id, activity_id, pillar_id, side, author_id, text, created_by)
  values (v_school, v_activity, v_pillar, case v_role when 'mentor' then 'mentor' else 'school' end, (select auth.uid()), v_text, (select auth.uid()));
  v_path := '/school/' || v_school || case when v_activity is not null then '/activities/' || v_activity else '/pillars/' || (p ->> 'pillarNumber') end;
  perform app.write_audit_log(v_school, 'help.written', 'help_messages', v_activity, null, null);
  if v_role = 'mentor' then
    perform app.notify_school_role(v_school, 'coordinator', 'help_answered', 'Your mentor answered: ' || v_about, v_path);
    return 'Answer sent to the Coordinator.';
  end if;
  perform app.notify_mentor(v_school, 'help_needed', 'Help needed: ' || v_about, v_path, 'high');
  return 'Sent to your mentor.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Mentor changed: the school hears it as soon as it is approved or ended
-- -----------------------------------------------------------------------------

create or replace function app.mentor_changed_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := (select full_name from public.profiles where id = new.mentor_id);
  v_text text;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    v_text := 'Your FTSI mentor is ' || v_name || case when new.starts_on > app.today() then ' from ' || app.say_date(new.starts_on) else '' end;
  elsif tg_op = 'UPDATE' and new.status = 'ended' and old.status = 'active' and new.ends_on <= app.today()
    and not exists (select 1 from public.mentor_assignments m where m.school_id = new.school_id and m.id <> new.id and m.status = 'active') then
    v_text := v_name || ' is no longer your mentor. FTSI is choosing a new one';
  end if;
  if v_text is not null then
    perform app.notify_school_role(new.school_id, r, 'mentor_changed', v_text, '/school/' || new.school_id || '/team') from unnest(array['principal', 'coordinator']) r;
  end if;
  return new;
end;
$$;
create trigger trg_mentor_assignments_changed after insert or update of status on public.mentor_assignments for each row execute function app.mentor_changed_trigger();

-- -----------------------------------------------------------------------------
-- The daily job
-- -----------------------------------------------------------------------------

-- A reminder has a name of its own, so running the job again never sends it twice.
create or replace function app.remind(p_user_id uuid, p_school_id uuid, p_event text, p_key text, p_title text, p_path text, p_priority text default 'normal')
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  insert into public.notifications (user_id, school_id, event, title, path, priority, dedupe_key)
  select p_user_id, p_school_id, p_event, p_title, p_path, p_priority, p_event || ':' || p_key || ':' || p_user_id
  where p_user_id is not null
  on conflict (dedupe_key) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function app.school_reminders(p_school_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := app.today();
  v_name text := (select name from public.schools where id = p_school_id);
  v_mentor uuid := (select mentor_id from public.mentor_assignments where school_id = p_school_id and status = 'active' and starts_on <= v_today and (ends_on is null or ends_on >= v_today) limit 1);
  v_since date := (select starts_on from public.mentor_assignments where school_id = p_school_id and status = 'active' and starts_on <= v_today and (ends_on is null or ends_on >= v_today) limit 1);
  v_count int := 0;
  v_last date;
  r record;
begin
  for r in
    select a.id, a.title, a.teacher_id, coalesce(x.due_on, app.add_working_days(a.school_id, a.planned_on, 3)) as due
    from public.activities a left join public.activity_reports x on x.activity_id = a.id
    join public.academic_sessions s on s.id = a.session_id and s.status = 'active'
    where a.school_id = p_school_id and a.status = 'report_due'
  loop
    if r.due = v_today + 1 then
      v_count := v_count + app.remind(r.teacher_id, p_school_id, 'report_due_tomorrow', r.id || ':' || r.due, 'Report due tomorrow: ' || r.title, '/school/' || p_school_id || '/activities/' || r.id);
    elsif r.due < v_today then
      v_count := v_count + app.remind(r.teacher_id, p_school_id, 'report_overdue', r.id || ':' || r.due, 'Report overdue: ' || r.title, '/school/' || p_school_id || '/activities/' || r.id, 'high');
      v_count := v_count + coalesce((select sum(app.remind(m.user_id, p_school_id, 'report_overdue', r.id || ':' || r.due, 'Report overdue: ' || r.title, '/school/' || p_school_id || '/activities/' || r.id, 'high'))
        from public.school_memberships m where m.school_id = p_school_id and m.role = 'coordinator' and m.status = 'active' and m.user_id <> r.teacher_id), 0);
    end if;
  end loop;

  for r in select id, title, owner_id, due_on from public.actions where school_id = p_school_id and status = 'open' and due_on < v_today loop
    v_count := v_count + app.remind(r.owner_id, p_school_id, 'action_overdue', r.id::text, 'Action overdue: ' || r.title, '/school/' || p_school_id || '/actions', 'high');
  end loop;
  for r in select q.id, q.owner_id, n.number from public.recovery_plans q join public.pillars n on n.id = q.pillar_id where q.school_id = p_school_id and q.status = 'open' and q.due_on < v_today loop
    v_count := v_count + app.remind(r.owner_id, p_school_id, 'recovery_overdue', r.id::text, 'Recovery plan past its date: Pillar ' || r.number, '/school/' || p_school_id || '/actions', 'high');
    v_count := v_count + app.remind(v_mentor, p_school_id, 'recovery_overdue', r.id::text, 'Recovery plan past its date: Pillar ' || r.number, '/school/' || p_school_id || '/actions', 'high');
  end loop;

  if v_mentor is not null then
    select max(held_on) into v_last from public.check_ins where school_id = p_school_id;
    -- One reminder a week, until the check-in is recorded.
    if coalesce(v_last, v_since) + 7 <= v_today then
      v_count := v_count + app.remind(v_mentor, p_school_id, 'check_in_due', p_school_id || ':' || to_char(v_today, 'IYYY-IW'), 'Weekly check-in due: ' || v_name, '/mentor/schools/' || p_school_id || '/check-ins/new');
    end if;
    for r in select id, planned_on from public.visits where school_id = p_school_id and status = 'planned' and planned_on <= v_today + 1 loop
      v_count := v_count + app.remind(v_mentor, p_school_id, 'visit_due', r.id::text, 'Monthly visit due: ' || v_name, '/mentor/schools/' || p_school_id);
    end loop;
    if extract(day from v_today) >= 15 and not exists (select 1 from public.visits where school_id = p_school_id and month = date_trunc('month', v_today)::date) then
      v_count := v_count + app.remind(v_mentor, p_school_id, 'visit_due', p_school_id || ':' || to_char(v_today, 'YYYY-MM'), 'Plan this month''s visit: ' || v_name, '/mentor/schools/' || p_school_id);
    end if;
  end if;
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
  return jsonb_build_object('reportsOpened', v_reports, 'membershipsEnded', v_members, 'mentorsEnded', v_mentors,
    'tasksAdded', (select count(*) from public.school_tasks) - v_tasks, 'reminders', v_reminders, 'failedSchools', to_jsonb(v_failed));
end;
$$;

-- One email a day for each person who wants it. Claiming the items first means a second run finds nothing to send.
create or replace function app.claim_digests(p_limit int)
returns table (user_id uuid, email text, full_name text, ids uuid[], items jsonb)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('ftsi_digest', 0));
  return query
  with people as (
    select p.id, p.email, p.full_name from public.profiles p
    where p.is_active and p.digest_enabled
      and exists (select 1 from public.notifications n where n.user_id = p.id and n.emailed_at is null and n.read_at is null and n.created_at > now() - interval '7 days')
      and not exists (select 1 from public.notifications n where n.user_id = p.id and (n.emailed_at at time zone 'Asia/Kolkata')::date = app.today())
    order by p.id limit p_limit
  ), claimed as (
    update public.notifications n set emailed_at = now() from people
    where n.user_id = people.id and n.emailed_at is null and n.read_at is null and n.created_at > now() - interval '7 days'
    returning n.id, n.user_id, n.title, n.path, n.priority, n.created_at
  )
  select people.id, people.email::text, people.full_name, array_agg(c.id),
    jsonb_agg(jsonb_build_object('title', c.title, 'path', c.path) order by (c.priority = 'high') desc, c.created_at)
  from claimed c join people on people.id = c.user_id group by people.id, people.email, people.full_name;
end;
$$;

-- The email did not go out: the items wait for the next run.
create or replace function app.release_digest(p_ids uuid[])
returns void language sql security definer set search_path = '' as $$
  update public.notifications set emailed_at = null where id = any (p_ids);
$$;

create or replace function public.rpc_run_daily() returns jsonb language sql security invoker set search_path = '' as $$ select app.run_daily(); $$;
create or replace function public.rpc_claim_digests(p_limit int) returns table (user_id uuid, email text, full_name text, ids uuid[], items jsonb)
language sql security invoker set search_path = '' as $$ select * from app.claim_digests(p_limit); $$;
create or replace function public.rpc_release_digest(p_ids uuid[]) returns void language sql security invoker set search_path = '' as $$ select app.release_digest(p_ids); $$;

revoke execute on all functions in schema app from public;
revoke all on function public.rpc_run_daily() from public, anon, authenticated;
revoke all on function public.rpc_claim_digests(int) from public, anon, authenticated;
revoke all on function public.rpc_release_digest(uuid[]) from public, anon, authenticated;
grant execute on function public.rpc_run_daily() to service_role;
grant execute on function public.rpc_claim_digests(int) to service_role;
grant execute on function public.rpc_release_digest(uuid[]) to service_role;
grant execute on function app.run_daily() to service_role;
grant execute on function app.claim_digests(int) to service_role;
grant execute on function app.release_digest(uuid[]) to service_role;
