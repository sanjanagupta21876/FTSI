-- =============================================================================
-- FTSI OS Migration 0011: Activities, approvals and reports, live
-- draft > submitted > approved > report_due > report_submitted > accepted
-- =============================================================================

alter table public.activities
  drop constraint activities_objective_check,
  -- A draft may be unfinished. Anything sent to the Principal is complete.
  add constraint activities_objective_check check (char_length(objective) <= 300 and (status in ('draft', 'cancelled') or char_length(trim(objective)) >= 10)),
  add column expected_outcome text not null default '' check (char_length(expected_outcome) <= 300),
  add column linked_pillars int[] not null default '{}' check (linked_pillars <@ array[1, 2, 3, 4, 5, 6]),
  add column updates jsonb not null default '[]';

alter table public.activity_reports
  add column photo_links text[] not null default '{}' check (cardinality(photo_links) <= 2),
  add column photo_consent boolean not null default false,
  add constraint activity_reports_photo_consent check (cardinality(photo_links) = 0 or photo_consent);

-- "Improve": one change for next time, proposed by one side and agreed by the other.
create table public.activity_improvements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  activity_id uuid not null unique,
  template_id uuid references public.activity_templates(id),
  activity_type text not null,
  text text not null check (char_length(text) between 10 and 300),
  proposed_side text not null check (proposed_side in ('school', 'mentor')),
  proposed_by uuid not null references public.profiles(id),
  agreed_by uuid references public.profiles(id),
  agreed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  foreign key (school_id, activity_id) references public.activities(school_id, id)
);
create index idx_activity_improvements_school on public.activity_improvements (school_id);
create index idx_activity_improvements_template on public.activity_improvements (template_id);
create index idx_activity_improvements_proposed_by on public.activity_improvements (proposed_by);
create index idx_activity_improvements_agreed_by on public.activity_improvements (agreed_by);
create trigger trg_activity_improvements_updated_at before update on public.activity_improvements for each row execute function app.set_updated_at();
alter table public.activity_improvements enable row level security;
create policy activity_improvements_read on public.activity_improvements for select to authenticated using (school_id in (select app.my_school_ids()));
revoke all on public.activity_improvements from anon, authenticated;
grant select on public.activity_improvements to authenticated;
grant all on public.activity_improvements to service_role;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

create or replace function app.leads_pillar(p_session_id uuid, p_user_id uuid, p_pillar_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pillar_leads where session_id = p_session_id and user_id = p_user_id and pillar_id = p_pillar_id);
$$;

-- The Coordinator works on every activity, a pillar lead on their pillars, a teacher on their own.
create or replace function app.act_on_activity(p jsonb)
returns public.activities
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities;
  v_role text;
begin
  select * into v from public.activities where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['coordinator', 'pillar_lead', 'teacher']);
  if not (v_role = 'coordinator' or v.teacher_id = (select auth.uid())
      or (v_role = 'pillar_lead' and app.leads_pillar(v.session_id, (select auth.uid()), v.pillar_id))) then
    raise exception 'FORBIDDEN: Not your activity' using errcode = '42501';
  end if;
  return v;
end;
$$;

-- The same rule as isSafeEvidenceUrl(): https, a public host name, and no user name in the link.
create or replace function app.is_safe_url(p_url text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(char_length(p_url) <= 2000 and trim(p_url) ~* '^https://[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:[0-9]{1,5})?([/?#][^\s<>"]*)?$', false);
$$;

create or replace function app.activity_path(p public.activities)
returns text language sql immutable set search_path = '' as $$ select '/school/' || p.school_id || '/activities/' || p.id; $$;

-- -----------------------------------------------------------------------------
-- Plan and approve
-- -----------------------------------------------------------------------------

create or replace function app.cmd_save_activity(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'pillar_lead', 'teacher']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_submit boolean := coalesce((p ->> 'submit')::boolean, false);
  v_old public.activities;
  v public.activities;
  v_type text := p ->> 'type';
  v_number int;
  v_plan uuid;
  v_block public.blocked_dates;
  v_override text := app.opt_text(p ->> 'clashOverrideReason', 'Reason for using a blocked date');
  v_sections uuid[];
  v_check record;
  v_template public.activity_templates;
begin
  select id into v_plan from public.annual_plans where session_id = v_session.id and status = 'approved';
  if v_plan is null then
    perform app.block('The Principal must approve the year plan before activities are created.');
  end if;
  if p ->> 'id' is not null then
    v_old := app.act_on_activity(p);
    if v_old.school_id <> v_school then
      perform app.missing('Activity');
    elsif v_old.status <> 'draft' then
      perform app.block('Only a draft can be edited.');
    end if;
  end if;

  v_number := case v_type when 'ai_lesson' then 1 when 'cyber_capsule' then 2 when 'lab_session' then 3 when 'pitch_workshop' then 4
    when 'visit' then 5 when 'expert_talk' then 5 when 'mentor_session' then 5 when 'teacher_training' then 6
    when 'pillar_work' then (p ->> 'pillarNumber')::int end;
  if v_number is null or v_number not between 1 and 6 then
    perform app.block('Choose an activity type.');
  end if;
  if v_type = 'cyber_capsule' and coalesce((p ->> 'capsule')::int, 0) not in (1, 2) then
    perform app.block('Choose capsule 1 or capsule 2.');
  end if;

  v.teacher_id := (p ->> 'teacherId')::uuid;
  perform app.require_staff(v_school, v.teacher_id);
  if v_role = 'teacher' and v.teacher_id <> (select auth.uid()) then
    perform app.block('Teachers can only create their own activities.');
  end if;
  if v_role = 'pillar_lead' and v.teacher_id <> (select auth.uid()) and not app.leads_pillar(v_session.id, (select auth.uid()), app.pillar_id(v_number)) then
    perform app.block('For a pillar you do not lead, you can only plan your own activities.');
  end if;

  v.planned_on := app.check_date(p ->> 'plannedOn', 'Planned date');
  if v.planned_on not between app.today() and v_session.ends_on then
    perform app.block('Choose a date from ' || app.say_date(app.today()) || ' to ' || app.say_date(v_session.ends_on) || '.');
  end if;
  if coalesce(p ->> 'startTime', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'VALIDATION: Enter a start time.' using errcode = '22023';
  end if;
  select * into v_block from public.blocked_dates where session_id = v_session.id and v.planned_on between starts_on and ends_on order by starts_on limit 1;
  if v_block.id is not null and v_submit and char_length(coalesce(v_override, '')) < 10 then
    perform app.block(app.say_date(v.planned_on) || ' is blocked for ' || v_block.label || '. Choose another date or give a reason (at least 10 characters).');
  end if;

  select coalesce(array_agg(c.id), '{}') into v_sections from public.class_sections c
  where c.session_id = v_session.id and c.grade || c.section in (select jsonb_array_elements_text(coalesce(p -> 'sectionsCovered', '[]')));
  if cardinality(v_sections) <> (select count(distinct x) from jsonb_array_elements_text(coalesce(p -> 'sectionsCovered', '[]')) x) then
    perform app.block('Choose class sections from this school.');
  end if;
  if v_type = 'teacher_training' then
    v_sections := '{}';
  elsif v_submit and v_type <> 'pillar_work' and cardinality(v_sections) = 0 then
    perform app.block('Choose at least one class section.');
  end if;

  v.objective := app.clean_text(p ->> 'objective', 'Objective', case when v_submit then 10 else 0 end, 300);
  v.expected_outcome := app.clean_text(p ->> 'expectedOutcome', 'Expected outcome', case when v_submit then 10 else 0 end, 300);
  v.title := app.clean_text(p ->> 'title', 'Title', 5, 100);
  v.venue := app.clean_text(p ->> 'venue', 'Venue', 2, 80);
  if p ->> 'stepCode' is not null then
    select t.* into v_template from public.activity_templates t
    where t.code = p ->> 'stepCode' and t.version = app.get_shared_settings() -> 'programme_version' ->> 'current'
      and t.pillar_id = app.pillar_id(v_number) and coalesce((p ->> 'stepOccurrence')::int, 1) between 1 and jsonb_array_length(t.windows);
    if not found then
      perform app.block('This step belongs to another pillar. Choose a type of that pillar.');
    end if;
  end if;

  if v_old.id is null then
    insert into public.activities (id, school_id, session_id, plan_id, pillar_id, type, title, objective, planned_on, teacher_id, support_level, created_by)
    values (gen_random_uuid(), v_school, v_session.id, v_plan, app.pillar_id(v_number), v_type, v.title, v.objective, v.planned_on, v.teacher_id, p ->> 'supportLevel', (select auth.uid()))
    returning * into v_old;
  end if;

  delete from public.activity_checks where activity_id = v_old.id;
  for v_check in
    select k.key, k.label, coalesce((g.value ->> 'isDone')::boolean, false) as done, app.opt_text(g.value ->> 'notNeededReason', 'Not-needed reason') as reason
    from (values ('approval', 'school approval obtained'), ('room_devices', 'room and working devices checked'), ('consent', 'parental consent collected where needed'), ('safety_plan', 'safety and supervision plan ready')) as k(key, label)
    left join lateral (select value from jsonb_array_elements(coalesce(p -> 'checks', '[]')) where value ->> 'key' = k.key limit 1) g on true
  loop
    if v_submit and v_check.key <> 'approval' and not v_check.done and v_check.reason is null then
      perform app.block('Complete the readiness check: ' || v_check.label || '.');
    end if;
    insert into public.activity_checks (school_id, activity_id, key, is_done, not_needed_reason, created_by)
    values (v_school, v_old.id, v_check.key, v_check.key <> 'approval' and v_check.done, v_check.reason, (select auth.uid()));
  end loop;

  delete from public.activity_sections where activity_id = v_old.id;
  insert into public.activity_sections (school_id, activity_id, class_section_id, created_by) select v_school, v_old.id, x, (select auth.uid()) from unnest(v_sections) x;

  update public.activities set
    pillar_id = app.pillar_id(v_number), type = v_type, title = v.title, objective = v.objective, expected_outcome = v.expected_outcome,
    linked_pillars = array(select distinct x::int from jsonb_array_elements_text(coalesce(p -> 'linkedPillars', '[]')) x where x::int between 1 and 6 and x::int <> v_number order by 1),
    planned_on = v.planned_on, start_time = (p ->> 'startTime')::time, venue = v.venue, teacher_id = v.teacher_id, support_level = p ->> 'supportLevel',
    capsule_id = case when v_type = 'cyber_capsule' then (
      select c.id from public.capsules c where c.pillar_id = app.pillar_id(2) and c.version = app.get_shared_settings() -> 'programme_version' ->> 'current'
        and c.title ~ ('Capsule ' || (p ->> 'capsule')) limit 1) end,
    is_staff_or_parent = v_type = 'teacher_training',
    clash_override_reason = case when v_block.id is not null then v_override end,
    template_id = v_template.id, occurrence = case when v_template.id is not null then coalesce((p ->> 'stepOccurrence')::int, 1) end,
    status = case when v_submit then 'submitted' else 'draft' end,
    return_reason = case when v_submit then null else return_reason end
  where id = v_old.id
  returning * into v;

  if v_submit then
    perform app.write_audit_log(v_school, 'activity.submitted', 'activities', v.id, null, null);
    perform app.notify_school_role(v_school, 'principal', 'activity_submitted', 'Activity waiting for your decision: ' || v.title, app.activity_path(v));
    return 'Activity submitted to the Principal.';
  end if;
  perform app.write_audit_log(v_school, 'activity.saved', 'activities', v.id, null, null);
  return 'Draft saved.';
end;
$$;

create or replace function app.cmd_decide_activity(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities;
  v_role text;
begin
  select * into v from public.activities where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['principal']);
  if v.status <> 'submitted' then
    perform app.block('This activity is not waiting for a decision.');
  end if;
  if not coalesce((p ->> 'approve')::boolean, false) then
    update public.activities set status = 'draft', return_reason = app.clean_text(p ->> 'reason', 'Reason', 10, 400) where id = v.id;
    perform app.write_audit_log(v.school_id, 'activity.returned', 'activities', v.id, null, null);
    perform app.notify(v.teacher_id, v.school_id, 'activity_returned', 'Activity returned: ' || v.title, app.activity_path(v), 'high');
    return 'Activity returned to its owner.';
  end if;
  update public.activity_checks set is_done = true where activity_id = v.id and key = 'approval';
  update public.activities set status = case when planned_on <= app.today() then 'report_due' else 'approved' end, approved_by = (select auth.uid()), approved_at = now()
  where id = v.id;
  perform app.write_audit_log(v.school_id, 'activity.approved', 'activities', v.id, null, null);
  perform app.notify(v.teacher_id, v.school_id, 'activity_approved', 'Activity approved: ' || v.title, app.activity_path(v));
  return 'Activity approved.';
end;
$$;

create or replace function app.cmd_cancel_activity(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities;
  v_role text;
begin
  if p ->> 'actingRole' = 'principal' then
    select * into v from public.activities where id = (p ->> 'id')::uuid for update;
    v_role := app.act(p, v.school_id, array['principal']);
  else
    v := app.act_on_activity(p);
  end if;
  if v.status not in ('draft', 'submitted', 'approved', 'report_due') or exists (select 1 from public.activity_reports where activity_id = v.id) then
    perform app.block('An activity with a report cannot be cancelled.');
  end if;
  update public.activities set status = 'cancelled', cancel_reason = app.clean_text(p ->> 'reason', 'Reason', 10, 400) where id = v.id;
  perform app.write_audit_log(v.school_id, 'activity.cancelled', 'activities', v.id, null, null);
  if v.teacher_id <> (select auth.uid()) then
    perform app.notify(v.teacher_id, v.school_id, 'activity_cancelled', 'Activity cancelled: ' || v.title, app.activity_path(v));
  end if;
  return 'Activity cancelled.';
end;
$$;

create or replace function app.cmd_add_activity_update(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.activities := app.act_on_activity(p);
begin
  if v.status not in ('approved', 'report_due') then
    perform app.block('Updates can be added between approval and reporting.');
  end if;
  update public.activities set updates = updates || jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'at', now(),
    'byName', (select full_name from public.profiles where id = (select auth.uid())), 'text', app.clean_text(p ->> 'text', 'Update', 5, 400)))
  where id = v.id;
  perform app.write_audit_log(v.school_id, 'activity.progress', 'activities', v.id, null, null);
  return 'Update added.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Report and review
-- -----------------------------------------------------------------------------

create or replace function app.cmd_submit_report(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities := app.act_on_activity(p);
  v_session public.academic_sessions := app.current_session(v.school_id);
  v_old public.activity_reports;
  v_on date := app.check_date(p ->> 'conductedOn', 'Conducted date');
  v_training boolean := v.type = 'teacher_training';
  v_max_girls int;
  v_max_boys int;
  v_girls int := app.check_count((p ->> 'girls')::int, 'Girls', 10000);
  v_boys int := app.check_count((p ->> 'boys')::int, 'Boys', 10000);
  v_teachers int := app.check_count((p ->> 'teachers')::int, 'Teachers', greatest(v_session.teacher_count, 1));
  v_guests int := app.check_count(coalesce((p ->> 'guests')::int, 0), 'Guests', 500);
  v_rating int := (p ->> 'rating')::int;
  v_average numeric;
  v_papers int;
  v_links text[] := array(select trim(x) from jsonb_array_elements_text(coalesce(p -> 'photoLinks', '[]')) x where trim(x) <> '');
begin
  select * into v_old from public.activity_reports where activity_id = v.id for update;
  -- The connection can drop after the report was saved. Sending the same report again is not an error, and makes no second one.
  if v.status = 'report_submitted' and v_old.outcome_text = trim(coalesce(p ->> 'outcomeText', '')) and v_old.conducted_on = v_on then
    return 'Report sent. Your mentor has it.';
  end if;
  if v.status = 'approved' and v.planned_on > app.today() then
    perform app.block('The report opens on the planned date.');
  elsif v.status not in ('approved', 'report_due') then
    perform app.block('This activity is not waiting for a report.');
  end if;
  if v_on > app.today() or v_on < v_session.starts_on then
    perform app.block('The conducted date must fall in this session and cannot be in the future.');
  end if;
  select coalesce(sum(c.girls_count), 0), coalesce(sum(c.boys_count), 0) into v_max_girls, v_max_boys
  from public.activity_sections s join public.class_sections c on c.id = s.class_section_id where s.activity_id = v.id;
  if v_training and v_teachers = 0 then
    perform app.block('Enter how many teachers attended.');
  elsif v.type = 'pillar_work' and v_girls + v_boys + v_teachers = 0 then
    perform app.block('Enter how many people attended.');
  elsif not v_training and v.type <> 'pillar_work' and v_girls + v_boys = 0 then
    perform app.block('Enter how many students attended.');
  end if;
  if v_girls > v_max_girls or v_boys > v_max_boys then
    perform app.block('Attendance cannot exceed the covered sections (' || v_max_girls || ' girls, ' || v_max_boys || ' boys).');
  end if;
  if v_rating is null or v_rating not between 1 and 5 then
    perform app.block('Rate the activity from 1 to 5.');
  end if;
  if v.type = 'cyber_capsule' then
    v_average := (p ->> 'quizAverage')::numeric;
    v_papers := (p ->> 'quizRespondents')::int;
    if v_average is null or v_average not between 0 and 100 then
      perform app.block('Enter the quiz average from 0 to 100.');
    end if;
    if v_papers is null or v_papers not between 1 and v_girls + v_boys then
      perform app.block('Quiz respondents must be between 1 and the number of students who attended.');
    end if;
  end if;
  if cardinality(v_links) > 2 then
    perform app.block('Add at most two photo links.');
  end if;
  if exists (select 1 from unnest(v_links) x where not app.is_safe_url(x)) then
    perform app.block('Enter a complete https:// link to the school''s own storage.');
  end if;
  if cardinality(v_links) > 0 and not coalesce((p ->> 'photoConsent')::boolean, false) then
    perform app.block('Confirm that written parental consent is held for every student shown.');
  end if;

  insert into public.activity_reports (school_id, activity_id, conducted_on, girls, boys, teachers, guests, outcome_text, what_students_learnt, what_to_change,
    rating, quiz_average, quiz_respondents, due_on, first_submitted_at, submitted_at, status, photo_links, photo_consent, created_by)
  values (v.school_id, v.id, v_on, v_girls, v_boys, v_teachers, v_guests, app.clean_text(p ->> 'outcomeText', 'Outcome', 10, 600),
    app.clean_text(p ->> 'whatStudentsLearnt', case when v_training then 'What teachers learnt' else 'What students learnt' end, 10, 600),
    app.clean_text(p ->> 'whatToChange', 'What to change', 5, 600), v_rating, v_average, v_papers, app.add_working_days(v.school_id, v.planned_on, 3),
    now(), now(), 'submitted', v_links, cardinality(v_links) > 0, (select auth.uid()))
  on conflict (activity_id) do update set
    conducted_on = excluded.conducted_on, girls = excluded.girls, boys = excluded.boys, teachers = excluded.teachers, guests = excluded.guests,
    outcome_text = excluded.outcome_text, what_students_learnt = excluded.what_students_learnt, what_to_change = excluded.what_to_change, rating = excluded.rating,
    quiz_average = excluded.quiz_average, quiz_respondents = excluded.quiz_respondents, submitted_at = now(), status = 'submitted',
    photo_links = excluded.photo_links, photo_consent = excluded.photo_consent;
  update public.activities set status = 'report_submitted' where id = v.id;
  perform app.write_audit_log(v.school_id, 'report.submitted', 'activity_reports', v.id, null, null);
  perform app.notify_mentor(v.school_id, 'report_submitted', 'Report submitted: ' || v.title, '/mentor/reviews');
  return 'Report sent. Your mentor has it.';
end;
$$;

create or replace function app.cmd_review_report(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities;
  v_role text;
  v_accept boolean := coalesce((p ->> 'accept')::boolean, false);
begin
  select * into v from public.activities where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['mentor']);
  if v.status <> 'report_submitted' then
    perform app.block('This report is not waiting for review.');
  end if;
  update public.activity_reports set status = case when v_accept then 'accepted' else 'returned' end, reviewed_by = (select auth.uid()), reviewed_at = now(),
    review_note = case when v_accept then app.opt_text(p ->> 'note', 'Feedback') else app.clean_text(p ->> 'note', 'Reason', 10, 600) end
  where activity_id = v.id;
  update public.activities set status = case when v_accept then 'accepted' else 'report_due' end where id = v.id;
  perform app.write_audit_log(v.school_id, 'report.' || case when v_accept then 'accepted' else 'returned' end, 'activity_reports', v.id, null, null);
  perform app.notify(v.teacher_id, v.school_id, case when v_accept then 'report_accepted' else 'report_returned' end,
    'Report ' || case when v_accept then 'accepted' else 'returned' end || ': ' || v.title, app.activity_path(v), case when v_accept then 'normal' else 'high' end);
  return case when v_accept then 'Report accepted. It now counts towards the live scorecard.' else 'Report returned. The original due date still applies.' end;
end;
$$;

-- One change for next time. The school or the mentor writes it, the other side agrees or writes a better one.
create or replace function app.improvement_side(p jsonb, p_activity public.activities)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
begin
  if p ->> 'actingRole' = 'mentor' then
    v_role := app.act(p, p_activity.school_id, array['mentor']);
    return 'mentor';
  end if;
  perform app.act_on_activity(p);
  return 'school';
end;
$$;

create or replace function app.cmd_propose_improvement(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities;
  v_side text;
begin
  select * into v from public.activities where id = (p ->> 'id')::uuid for update;
  v_side := app.improvement_side(p, v);
  if v.status <> 'accepted' then
    perform app.block('Agree a change after the report is accepted.');
  end if;
  if exists (select 1 from public.activity_improvements where activity_id = v.id and agreed_at is not null) then
    perform app.block('The change for next time is already agreed.');
  end if;
  insert into public.activity_improvements (school_id, activity_id, template_id, activity_type, text, proposed_side, proposed_by, created_by)
  values (v.school_id, v.id, v.template_id, v.type, app.clean_text(p ->> 'text', 'Change', 10, 300), v_side, (select auth.uid()), (select auth.uid()))
  on conflict (activity_id) do update set text = excluded.text, proposed_side = excluded.proposed_side, proposed_by = excluded.proposed_by;
  perform app.write_audit_log(v.school_id, 'improvement.proposed', 'activity_improvements', v.id, null, null);
  if v_side = 'mentor' then
    perform app.notify(v.teacher_id, v.school_id, 'improvement_proposed', 'Agree one change for next time: ' || v.title, app.activity_path(v));
    return 'Saved. The teacher now agrees it.';
  end if;
  perform app.notify_mentor(v.school_id, 'improvement_proposed', 'Agree one change for next time: ' || v.title, app.activity_path(v));
  return 'Saved. The mentor now agrees it.';
end;
$$;

create or replace function app.cmd_agree_improvement(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.activities;
  v_row public.activity_improvements;
  v_side text;
begin
  select * into v from public.activities where id = (p ->> 'id')::uuid for update;
  v_side := app.improvement_side(p, v);
  select * into v_row from public.activity_improvements where activity_id = v.id;
  if v_row.id is null then
    perform app.block('Write the change first.');
  elsif v_row.agreed_at is not null then
    perform app.block('The change for next time is already agreed.');
  elsif v_row.proposed_side = v_side then
    perform app.block(case v_side when 'mentor' then 'The teacher has to agree your proposal.' else 'The mentor has to agree your proposal.' end);
  end if;
  update public.activity_improvements set agreed_by = (select auth.uid()), agreed_at = now() where id = v_row.id;
  perform app.write_audit_log(v.school_id, 'improvement.agreed', 'activity_improvements', v.id, null, null);
  return 'Agreed. You will see this when the activity is planned again.';
end;
$$;

-- The daily job opens the report on the planned day.
create or replace function app.open_reports()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  update public.activities a set status = 'report_due'
  from public.schools s where s.id = a.school_id and s.status = 'active' and a.status = 'approved' and a.planned_on <= app.today();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on all functions in schema app from public;
