-- =============================================================================
-- FTSI OS Migration 0009: The readiness audit, live
-- April baseline and March review. Both use the same steps: 18 answers, six levels, three gaps,
-- survey totals and two signatures. A locked audit never changes.
-- =============================================================================

-- The pillar each gap belongs to, in the same order as gaps. 0 means not chosen.
alter table public.audits add column gap_pillars int[] not null default '{}';

-- Ideas for the year plan that come from audit gaps and, later, from finished activities.
create table public.plan_suggestions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  pillar_id uuid not null references public.pillars(id),
  source text not null check (source in ('audit', 'activity', 'scorecard')),
  text text not null check (char_length(text) between 5 and 300),
  status text not null default 'open' check (status in ('open', 'used', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (session_id, pillar_id, text),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_plan_suggestions_school on public.plan_suggestions (school_id);
create trigger trg_plan_suggestions_updated_at before update on public.plan_suggestions for each row execute function app.set_updated_at();
alter table public.plan_suggestions enable row level security;
create policy plan_suggestions_read on public.plan_suggestions
  for select to authenticated using (school_id in (select app.my_school_ids()));
revoke all on public.plan_suggestions from anon, authenticated;
grant select on public.plan_suggestions to authenticated;
grant all on public.plan_suggestions to service_role;

-- Last line of defence: whichever function runs, a locked audit and its details stay as signed.
create or replace function app.protect_locked_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if tg_table_name = 'audits' then
    if old.status = 'locked' then
      perform app.block('This audit is locked and can no longer be changed.');
    end if;
  else
    v_id := case when tg_op = 'INSERT' then new.audit_id else old.audit_id end;
    if exists (select 1 from public.audits where id = v_id and status = 'locked') then
      perform app.block('This audit is locked and can no longer be changed.');
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger trg_audits_locked before update or delete on public.audits for each row execute function app.protect_locked_audit();
create trigger trg_audit_answers_locked before insert or update or delete on public.audit_answers for each row execute function app.protect_locked_audit();
create trigger trg_audit_levels_locked before insert or update or delete on public.audit_levels for each row execute function app.protect_locked_audit();
create trigger trg_survey_totals_locked before insert or update or delete on public.survey_totals for each row execute function app.protect_locked_audit();

create or replace function app.audit_kind(p jsonb)
returns text language sql immutable set search_path = '' as $$
  select case when p ->> 'kind' = 'endline' then 'endline' else 'baseline' end;
$$;

create or replace function app.find_audit(p jsonb)
returns public.audits
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.audits;
begin
  select a.* into v from public.audits a
  where a.school_id = (p ->> 'schoolId')::uuid and a.session_id = (app.current_session((p ->> 'schoolId')::uuid)).id
    and a.kind = app.audit_kind(p) and a.is_current
  for update;
  if not found then
    perform app.block('Start the readiness audit first.');
  end if;
  return v;
end;
$$;

create or replace function app.draft_audit(p jsonb)
returns public.audits
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.audits := app.find_audit(p);
begin
  if v.status = 'locked' then
    perform app.block('This audit is locked and can no longer be changed.');
  elsif v.status <> 'draft' then
    perform app.block('The audit has been signed. Return it before making changes.');
  end if;
  return v;
end;
$$;

create or replace function app.cmd_start_audit(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'mentor']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_kind text := app.audit_kind(p);
  v_visit date := app.check_date(p ->> 'visitOn', 'Visit date');
  v_march date := make_date(extract(year from v_session.ends_on)::int, 3, 1);
  v_id uuid;
begin
  if exists (select 1 from public.audits where session_id = v_session.id and kind = v_kind and is_current) then
    perform app.block('This school already has this audit for the session.');
  end if;
  if v_visit not between v_session.starts_on and v_session.ends_on then
    perform app.block('The visit date must fall in the ' || v_session.label || ' session.');
  end if;
  if v_kind = 'endline' then
    if not exists (select 1 from public.audits where session_id = v_session.id and kind = 'baseline' and is_current and status = 'locked') then
      perform app.block('Agree the April audit first.');
    end if;
    if app.today() < v_march or v_visit < v_march then
      perform app.block('The March review opens on ' || app.say_date(v_march) || '.');
    end if;
  end if;
  insert into public.audits (school_id, session_id, kind, question_version, visit_on, due_on, created_by)
  values (v_school, v_session.id, v_kind, app.get_shared_settings() -> 'programme_version' ->> 'current', v_visit,
          app.add_working_days(v_school, v_visit, 10), (select auth.uid()))
  returning id into v_id;
  perform app.write_audit_log(v_school, 'audit.started', 'audits', v_id, null, jsonb_build_object('kind', v_kind));
  return 'Readiness audit started.';
end;
$$;

-- Saves a group of answers together. `seen` is the answer the person had on screen. If someone else
-- has changed it since, nothing is saved and the person is told, so no answer is lost without notice.
create or replace function app.cmd_save_audit_answers(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'mentor']);
  v_audit public.audits := app.draft_audit(p);
  v_given jsonb;
  v_question public.audit_questions;
  v_before public.audit_answers;
  v_note text;
  v_points int;
  v_known int;
  v_level int;
  v_total int;
begin
  if jsonb_typeof(p -> 'answers') is distinct from 'array' or jsonb_array_length(p -> 'answers') not between 1 and 18 then
    perform app.block('Choose at least one answer.');
  end if;
  for v_given in select * from jsonb_array_elements(p -> 'answers') loop
    select * into v_question from public.audit_questions
    where id = (v_given ->> 'questionId')::uuid and version = v_audit.question_version;
    if not found then
      perform app.missing('Question');
    end if;
    if coalesce(v_given ->> 'answer', '') not in ('yes', 'partly', 'no') then
      raise exception 'VALIDATION: Choose Yes, Partly or No.' using errcode = '22023';
    end if;
    v_note := app.opt_text(v_given ->> 'note', 'Note');
    if v_given ->> 'answer' <> 'yes' and v_note is null then
      perform app.block('Partly and No answers need a short note.');
    end if;
    select * into v_before from public.audit_answers where audit_id = v_audit.id and question_id = v_question.id for update;
    if v_given ? 'seen' and (v_before.answer is distinct from (v_given -> 'seen' ->> 'answer')
        or coalesce(v_before.note, '') is distinct from coalesce(v_given -> 'seen' ->> 'note', ''))
       and (v_before.answer is distinct from v_given ->> 'answer' or v_before.note is distinct from v_note) then
      raise exception 'CONFLICT: Not saved. Someone else changed this answer. Their answer is shown now. Change it only if you both agree.' using errcode = 'P0001';
    end if;
    insert into public.audit_answers (school_id, audit_id, question_id, answer, note, created_by)
    values (v_school, v_audit.id, v_question.id, v_given ->> 'answer', v_note, (select auth.uid()))
    on conflict (audit_id, question_id) do update set answer = excluded.answer, note = excluded.note, created_by = excluded.created_by;

    -- A mentor's adjusted level stands until one of the pillar's answers actually changes.
    if v_before.answer is distinct from v_given ->> 'answer'
       or not exists (select 1 from public.audit_levels where audit_id = v_audit.id and pillar_id = v_question.pillar_id) then
      select count(*), sum(case a.answer when 'yes' then 2 when 'partly' then 1 else 0 end) into v_known, v_points
      from public.audit_answers a join public.audit_questions q on q.id = a.question_id
      where a.audit_id = v_audit.id and q.pillar_id = v_question.pillar_id;
      if v_known = 3 then
        v_level := case when v_points >= 6 then 4 when v_points >= 4 then 3 when v_points >= 2 then 2 else 1 end;
        insert into public.audit_levels (school_id, audit_id, pillar_id, level, suggested_level, created_by)
        values (v_school, v_audit.id, v_question.pillar_id, v_level, v_level, (select auth.uid()))
        on conflict (audit_id, pillar_id) do update set level = excluded.level, suggested_level = excluded.suggested_level;
      end if;
    end if;
  end loop;
  select count(*) into v_total from public.audit_answers where audit_id = v_audit.id;
  perform app.write_audit_log(v_school, 'audit.answered', 'audits', v_audit.id, null, jsonb_build_object('answered', v_total));
  return 'Answers saved. ' || v_total || ' of 18 answered.';
end;
$$;

create or replace function app.cmd_set_pillar_level(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['mentor']);
  v_audit public.audits := app.draft_audit(p);
  v_level int := (p ->> 'level')::int;
  v_before int;
begin
  if v_level is null or v_level not between 1 and 4 then
    perform app.block('Choose a level from 1 to 4.');
  end if;
  select level into v_before from public.audit_levels where audit_id = v_audit.id and pillar_id = app.pillar_id((p ->> 'pillarNumber')::int);
  if not found then
    perform app.block('Answer all three questions first.');
  end if;
  update public.audit_levels set level = v_level where audit_id = v_audit.id and pillar_id = app.pillar_id((p ->> 'pillarNumber')::int);
  perform app.write_audit_log(v_school, 'audit.level_set', 'audits', v_audit.id, jsonb_build_object('level', v_before),
    jsonb_build_object('pillar', p ->> 'pillarNumber', 'level', v_level));
  return 'Pillar ' || (p ->> 'pillarNumber') || ' set to level ' || v_level || '.';
end;
$$;

create or replace function app.cmd_save_audit_summary(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'mentor']);
  v_audit public.audits := app.draft_audit(p);
  v_gaps text[] := '{}';
  v_pillars int[] := '{}';
  v_row record;
  v_survey jsonb;
  v_respondents int;
  v_average numeric;
begin
  for v_row in
    select g.value as gap, coalesce((p -> 'gapPillars' ->> (g.ordinality::int - 1))::int, 0) as pillar
    from jsonb_array_elements_text(coalesce(p -> 'gaps', '[]')) with ordinality as g where trim(g.value) <> '' order by g.ordinality limit 3
  loop
    v_gaps := v_gaps || app.clean_text(v_row.gap, 'Priority gap', 5, 200);
    v_pillars := v_pillars || case when v_row.pillar between 1 and 6 then v_row.pillar else 0 end;
  end loop;
  update public.audits set gaps = v_gaps, gap_pillars = v_pillars where id = v_audit.id;

  delete from public.survey_totals where audit_id = v_audit.id;
  for v_survey in select * from jsonb_array_elements(coalesce(p -> 'surveys', '[]')) loop
    v_respondents := (v_survey ->> 'respondents')::int;
    v_average := (v_survey ->> 'averageScore')::numeric;
    if v_respondents is null or v_respondents not between 5 and 10000 then
      raise exception 'VALIDATION: Each survey needs at least 5 replies, so that nobody can be identified.' using errcode = '22023';
    end if;
    if v_average is null or v_average not between 0 and 100 then
      raise exception 'VALIDATION: Survey averages must be between 0 and 100.' using errcode = '22023';
    end if;
    insert into public.survey_totals (school_id, audit_id, survey, respondents, average_score, created_by)
    values (v_school, v_audit.id, v_survey ->> 'survey', v_respondents, v_average, (select auth.uid()));
  end loop;
  perform app.write_audit_log(v_school, 'audit.updated', 'audits', v_audit.id, null, jsonb_build_object('gaps', cardinality(v_gaps)));
  return 'Gaps and survey totals saved.';
end;
$$;

create or replace function app.cmd_sign_audit(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'mentor']);
  v_audit public.audits := app.find_audit(p);
  v_open int;
  v_path text := '/school/' || v_school || '/audit';
  v_what text := case v_audit.kind when 'baseline' then 'Readiness audit' else 'March review' end;
begin
  if v_audit.status = 'locked' then
    perform app.block('This audit is already locked.');
  end if;
  select 18 - count(*) into v_open from public.audit_answers where audit_id = v_audit.id;
  if v_open > 0 then
    perform app.block(v_open || case v_open when 1 then ' question is' else ' questions are' end || ' still unanswered.');
  end if;
  if cardinality(v_audit.gaps) = 0 then
    perform app.block('Record at least one priority gap before signing.');
  end if;
  if (select count(*) from public.survey_totals where audit_id = v_audit.id) < 3 then
    perform app.block('Enter the three survey totals before signing.');
  end if;
  if (v_role = 'mentor' and v_audit.signed_by_mentor_at is not null) or (v_role = 'principal' and v_audit.signed_by_principal_at is not null) then
    perform app.block('You have already signed this audit.');
  end if;

  update public.audits set
    return_reason = null,
    signed_by_mentor_id = case when v_role = 'mentor' then (select auth.uid()) else signed_by_mentor_id end,
    signed_by_mentor_at = case when v_role = 'mentor' then now() else signed_by_mentor_at end,
    signed_by_principal_id = case when v_role = 'principal' then (select auth.uid()) else signed_by_principal_id end,
    signed_by_principal_at = case when v_role = 'principal' then now() else signed_by_principal_at end,
    status = case when v_audit.status = 'draft' then case v_role when 'mentor' then 'verified' else 'principal_signed' end else 'locked' end,
    locked_at = case when v_audit.status = 'draft' then null else now() end
  where id = v_audit.id
  returning * into v_audit;

  if v_audit.status = 'locked' then
    perform app.write_audit_log(v_school, 'audit.locked', 'audits', v_audit.id, null, jsonb_build_object('kind', v_audit.kind));
    if v_audit.kind = 'baseline' then
      perform app.notify_school_role(v_school, 'coordinator', 'audit_locked', 'The readiness baseline is locked. Start the year plan.', '/school/' || v_school || '/plan', 'high');
      return 'Signed. The baseline is now locked.';
    end if;
    perform app.notify_school_role(v_school, 'coordinator', 'audit_locked', 'The March review is agreed.', v_path);
    return 'Signed. The March review is now locked.';
  end if;
  perform app.write_audit_log(v_school, 'audit.signed', 'audits', v_audit.id, null, jsonb_build_object('role', v_role));
  if v_role = 'mentor' then
    perform app.notify_school_role(v_school, 'principal', 'audit_signed', v_what || ' is waiting for your signature', v_path, 'high');
    return 'Signed. The Principal still has to sign.';
  end if;
  perform app.notify_mentor(v_school, 'audit_signed', v_what || ' is waiting for your signature', v_path, 'high');
  return 'Signed. The mentor still has to sign.';
end;
$$;

create or replace function app.notify_mentor(p_school_id uuid, p_event text, p_title text, p_path text, p_priority text default 'normal')
returns void language sql security definer set search_path = '' as $$
  select app.notify(a.mentor_id, p_school_id, p_event, p_title, p_path, p_priority)
  from public.mentor_assignments a
  where a.school_id = p_school_id and a.status = 'active' and a.starts_on <= app.today() and (a.ends_on is null or a.ends_on >= app.today());
$$;

create or replace function app.cmd_return_audit(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'mentor']);
  v_audit public.audits := app.find_audit(p);
  v_reason text := app.clean_text(p ->> 'reason', 'Reason', 10, 400);
begin
  if v_audit.status not in ('verified', 'principal_signed') then
    perform app.block('Only a signed audit that is not yet locked can be returned.');
  end if;
  update public.audits set status = 'draft', return_reason = v_reason,
    signed_by_mentor_id = null, signed_by_mentor_at = null, signed_by_principal_id = null, signed_by_principal_at = null
  where id = v_audit.id;
  perform app.write_audit_log(v_school, 'audit.returned', 'audits', v_audit.id, to_jsonb(v_audit), jsonb_build_object('reason', v_reason));
  perform app.notify_school_role(v_school, 'coordinator', 'audit_returned', 'Readiness audit returned for correction', '/school/' || v_school || '/audit', 'high');
  return 'Audit returned. Earlier signatures were cleared.';
end;
$$;

create or replace function app.cmd_add_suggestion(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['coordinator', 'mentor']);
  v_pillar uuid := app.pillar_id((p ->> 'pillarNumber')::int);
  v_id uuid;
begin
  insert into public.plan_suggestions (school_id, session_id, pillar_id, source, text, created_by)
  values (v_school, (app.current_session(v_school)).id, v_pillar, p ->> 'source', app.clean_text(p ->> 'text', 'Suggestion', 5, 300), (select auth.uid()))
  on conflict (session_id, pillar_id, text) do nothing
  returning id into v_id;
  if v_id is null then
    perform app.block('This is already in the year plan suggestions.');
  end if;
  perform app.write_audit_log(v_school, 'plan.suggested', 'plan_suggestions', v_id, null, null);
  return 'Added to the suggestions for Pillar ' || (p ->> 'pillarNumber') || '.';
end;
$$;

create or replace function app.cmd_close_suggestion(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.plan_suggestions;
  v_role text;
begin
  select * into v from public.plan_suggestions where id = (p ->> 'id')::uuid for update;
  v_role := app.act(p, v.school_id, array['coordinator']);
  if v.status <> 'open' then
    perform app.block('This suggestion is already closed.');
  end if;
  update public.plan_suggestions set status = case when (p ->> 'used')::boolean then 'used' else 'dismissed' end where id = v.id;
  perform app.write_audit_log(v.school_id, 'plan.suggestion_closed', 'plan_suggestions', v.id, null, null);
  return case when (p ->> 'used')::boolean then 'Marked as planned.' else 'Suggestion removed.' end;
end;
$$;

revoke execute on all functions in schema app from public;
