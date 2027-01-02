-- =============================================================================
-- FTSI OS Migration 0014: A fuller registration, the first survey and the review
--
-- The form now also asks about the school, its facilities, its present work, the pillars it
-- wants and eight short survey questions. These answers are one checked document, `profile`.
-- Approval copies it to the school, so the mentor can prepare. It holds the school's own
-- contact details and totals, never a person's name or anything about one student.
--
-- The office can ask the school a question. The school answers on a public page with its
-- reference number and the Principal's or Coordinator's email address. `history` records
-- every step. The survey is not the readiness audit, which happens after the school joins.
-- =============================================================================

alter table public.registration_requests
  add column profile jsonb not null default '{}',
  -- [{"at": ..., "by": <profile id, or null for the school>, "kind": ..., "text": ...}]
  add column history jsonb not null default '[]';
alter table public.registration_requests drop constraint registration_requests_status_check;
alter table public.registration_requests add constraint registration_requests_status_check
  check (status in ('new', 'contacted', 'clarification', 'approved', 'declined'));
alter table public.schools add column profile jsonb not null default '{}';

create or replace function app.clean_phone(p_value text, p_label text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := trim(coalesce(p_value, ''));
begin
  if v !~ '^\+?[0-9 ()-]+$' or char_length(regexp_replace(v, '\D', '', 'g')) not between 10 and 13 then
    raise exception 'VALIDATION: Enter % with 10 to 13 digits.', p_label using errcode = '22023';
  end if;
  return v;
end;
$$;

-- A whole number from 0. Null when it may be left out.
create or replace function app.clean_total(p_value jsonb, p_label text, p_max int, p_optional boolean default false)
returns int
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or jsonb_typeof(p_value) = 'null' then
    if p_optional then
      return null;
    end if;
  elsif jsonb_typeof(p_value) = 'number' and (p_value #>> '{}') ~ '^\d{1,6}$' and (p_value #>> '{}')::int <= p_max then
    return (p_value #>> '{}')::int;
  end if;
  raise exception 'VALIDATION: % must be a whole number from 0 to %.', p_label, p_max using errcode = '22023';
end;
$$;

create or replace function app.clean_choice(p_value text, p_label text, p_options text[])
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or not p_value = any (p_options) then
    raise exception 'VALIDATION: Choose an answer for: %.', p_label using errcode = '22023';
  end if;
  return p_value;
end;
$$;

-- Keeps only known answers, so nothing else can be stored. The same rules are in
-- src/features/registrations/schema.ts.
create or replace function app.clean_school_profile(p jsonb, p_students int)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_website text := trim(coalesce(p ->> 'website', ''));
  v_pin text := trim(coalesce(p ->> 'pinCode', ''));
  v_year int := app.clean_total(p -> 'establishedYear', 'Year the school started', 2100, true);
  v_groups jsonb := '{}';
  v_sum int := 0;
  v_n int;
  v_initiatives text[];
  v_pillars int[];
  v_top int;
  v_survey jsonb := '{}';
  k text;
begin
  if jsonb_typeof(p) is distinct from 'object' then
    raise exception 'VALIDATION: Refresh the page and fill in the form again.' using errcode = '22023';
  end if;
  if v_pin !~ '^[1-9]\d{5}$' then
    raise exception 'VALIDATION: A PIN code has 6 digits.' using errcode = '22023';
  end if;
  if v_website <> '' and (char_length(v_website) > 200 or v_website !~* '^https?://[a-z0-9-]+(\.[a-z0-9-]+)+(/\S*)?$') then
    raise exception 'VALIDATION: Enter the full website address, starting with https://.' using errcode = '22023';
  end if;
  if v_year is not null and v_year not between 1700 and 2100 then
    raise exception 'VALIDATION: Check the year the school started.' using errcode = '22023';
  end if;

  foreach k in array array['primary', 'middle', 'secondary', 'senior'] loop
    v_n := app.clean_total(p -> 'studentGroups' -> k, 'Students in each group', 20000, true);
    v_groups := v_groups || jsonb_build_object(k, v_n);
    v_sum := v_sum + coalesce(v_n, 0);
  end loop;
  if v_sum > p_students then
    raise exception 'VALIDATION: The class groups add up to more than the total number of students.' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct x order by x), '{}') into v_initiatives
  from jsonb_array_elements_text(case when jsonb_typeof(p -> 'initiatives') = 'array' then p -> 'initiatives' else '[]' end) as x
  where x in ('ai', 'cyber', 'stem', 'innovation', 'teachers', 'partners');
  select coalesce(array_agg(distinct x::int order by x::int), '{}') into v_pillars
  from jsonb_array_elements_text(case when jsonb_typeof(p -> 'pillars') = 'array' then p -> 'pillars' else '[]' end) as x
  where x ~ '^[1-6]$';
  if cardinality(v_pillars) = 0 then
    raise exception 'VALIDATION: Choose at least one pillar.' using errcode = '22023';
  end if;
  v_top := app.clean_total(p -> 'topPillar', 'The most important pillar', 6);
  if not v_top = any (v_pillars) then
    raise exception 'VALIDATION: The most important pillar must be one of those you chose.' using errcode = '22023';
  end if;

  foreach k in array array['digital', 'teachers', 'students', 'labs', 'cyber', 'leadership', 'partners'] loop
    v_survey := v_survey || jsonb_build_object(k, app.clean_choice(p -> 'survey' ->> k, 'every survey question', array['yes', 'partly', 'no']));
  end loop;

  return jsonb_build_object(
    'address', app.clean_text(p ->> 'address', 'Address', 5, 300),
    'pinCode', v_pin,
    'website', v_website,
    'schoolEmail', app.clean_email(p ->> 'schoolEmail', 'school email address'),
    'schoolPhone', app.clean_phone(p ->> 'schoolPhone', 'the school''s phone number'),
    'category', app.clean_choice(p ->> 'category', 'school category', array['private', 'aided', 'government', 'central', 'other']),
    'affiliationNo', app.clean_text(p ->> 'affiliationNo', 'Affiliation number', 0, 40),
    'medium', app.clean_text(p ->> 'medium', 'Medium of instruction', 2, 60),
    'establishedYear', v_year,
    'nonTeachingCount', app.clean_total(p -> 'nonTeachingCount', 'Number of non-teaching staff', 1000),
    'sectionCount', app.clean_total(p -> 'sectionCount', 'Number of sections', 400),
    'studentGroups', v_groups,
    'computerLabs', app.clean_total(p -> 'computerLabs', 'Number of computer labs', 50),
    'scienceLabs', app.clean_total(p -> 'scienceLabs', 'Number of science labs', 50),
    'smartClassrooms', app.clean_total(p -> 'smartClassrooms', 'Number of smart classrooms', 400),
    'internet', app.clean_choice(p ->> 'internet', 'internet', array['none', 'some', 'most', 'all']),
    'innovationLab', app.clean_choice(p ->> 'innovationLab', 'innovation lab', array['none', 'atl', 'other']),
    'digitalTools', app.clean_text(p ->> 'digitalTools', 'Digital learning tools', 0, 300),
    'otherFacilities', app.clean_text(p ->> 'otherFacilities', 'Other facilities', 0, 300),
    'initiatives', to_jsonb(v_initiatives),
    'pillars', to_jsonb(v_pillars),
    'topPillar', v_top,
    'expectations', app.clean_text(p ->> 'expectations', 'What you expect', 0, 600),
    'survey', v_survey,
    'improve', app.clean_text(p ->> 'improve', 'What to improve first', 3, 300)
  );
end;
$$;

create or replace function app.add_registration_event(p_id uuid, p_kind text, p_text text default null)
returns void language sql security definer set search_path = '' as $$
  update public.registration_requests
  set history = history || jsonb_build_object('at', now(), 'by', (select auth.uid()), 'kind', p_kind, 'text', p_text)
  where id = p_id;
$$;

-- -----------------------------------------------------------------------------
-- Public: send a registration. As in 0007, with the profile.
-- -----------------------------------------------------------------------------
create or replace function app.submit_registration(p_id uuid, p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reference text;
  v_today date := app.today();
  v_code text := nullif(trim(coalesce(p ->> 'udise_code', '')), '');
  v_phone text := app.clean_phone(p ->> 'coordinator_phone', 'a phone number');
  v_email text := app.clean_email(p ->> 'coordinator_email', 'coordinator email address');
  v_name text := app.clean_text(p ->> 'school_name', 'School name', 3, 120);
  v_city text := app.clean_text(p ->> 'city', 'City', 2, 60);
  v_low int;
  v_high int;
  v_students int;
  v_date_1 date;
  v_date_2 date;
begin
  -- Read here, not above: the exception block does not cover declarations.
  v_low := (p ->> 'lowest_class')::int;
  v_high := (p ->> 'highest_class')::int;
  v_date_1 := (p ->> 'audit_date_1')::date;
  v_date_2 := (p ->> 'audit_date_2')::date;
  if p_id is null then
    raise exception 'VALIDATION: Refresh the page and try again.' using errcode = '22023';
  end if;
  -- One at a time, so the limits below cannot be passed by sending many requests together.
  perform pg_advisory_xact_lock(hashtext('registration_requests'));

  select reference into v_reference from public.registration_requests where id = p_id;
  if found then
    return v_reference;
  end if;
  if (select count(*) from public.registration_requests
      where lower(coordinator_email) = v_email and created_at > now() - interval '1 day') >= 3 then
    raise exception 'RULE_BLOCKED: This email address has already sent three registrations today. FTSI will contact you about them.'
      using errcode = '23514';
  end if;
  if (select count(*) from public.registration_requests where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'RULE_BLOCKED: We are receiving many registrations right now. Please try again in an hour.' using errcode = '23514';
  end if;

  if v_code is not null and v_code !~ '^\d{11}$' then
    raise exception 'VALIDATION: A UDISE code has 11 digits.' using errcode = '22023';
  end if;
  if v_low is null or v_high is null or v_low not between 1 and 12 or v_high not between 1 and 12 or v_low > v_high then
    raise exception 'VALIDATION: Choose the lowest and the highest class.' using errcode = '22023';
  end if;
  if (p ->> 'principal_agrees')::boolean is distinct from true then
    raise exception 'VALIDATION: Confirm that the Principal agrees to this registration.' using errcode = '22023';
  end if;
  if v_date_1 is null or v_date_2 is null
    or v_date_1 not between v_today + 1 and v_today + 90 or v_date_2 not between v_today + 1 and v_today + 90
    or extract(dow from v_date_1) = 0 or extract(dow from v_date_2) = 0 then
    raise exception 'VALIDATION: Choose audit dates from Monday to Saturday within the next 90 days.' using errcode = '22023';
  end if;
  if v_date_1 = v_date_2 then
    raise exception 'VALIDATION: Choose two different audit dates.' using errcode = '22023';
  end if;
  v_students := app.check_count((p ->> 'student_count')::int, 'Number of students', 20000);

  insert into public.registration_requests (
    id, school_name, board, city, state, udise_code, lowest_class, highest_class, student_count, teacher_count,
    principal_name, principal_email, coordinator_name, coordinator_email, coordinator_phone, principal_agrees,
    audit_date_1, audit_date_2, note, profile
  )
  values (
    p_id, v_name, app.clean_text(p ->> 'board', 'Board', 2, 40), v_city, app.clean_text(p ->> 'state', 'State', 2, 60), v_code,
    v_low, v_high, v_students,
    app.check_count((p ->> 'teacher_count')::int, 'Number of teachers', 1000),
    app.clean_text(p ->> 'principal_name', 'Principal''s name', 3, 80), app.clean_email(p ->> 'principal_email', 'Principal email address'),
    app.clean_text(p ->> 'coordinator_name', 'Coordinator''s name', 3, 80), v_email, v_phone, true,
    v_date_1, v_date_2, nullif(app.clean_text(p ->> 'note', 'Note', 0, 600), ''),
    app.clean_school_profile(p -> 'profile', v_students)
  )
  returning reference into v_reference;

  perform app.write_audit_log(null, 'registration.submitted', 'registration_requests', p_id, null,
    jsonb_build_object('reference', v_reference, 'school_name', v_name, 'city', v_city));
  perform app.notify_internal(r.role, null, 'registration_new', 'New registration: ' || v_name, '/admin/registrations/' || p_id)
  from (values ('ops'), ('admin')) as r(role);
  return v_reference;
exception
  when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then
    raise exception 'VALIDATION: Please check the numbers and dates in the form.' using errcode = '22023';
  when unique_violation or check_violation then
    if sqlerrm like 'RULE_BLOCKED:%' then
      raise;
    end if;
    raise exception 'VALIDATION: Please check the details in the form and send it again.' using errcode = '22023';
end;
$$;

-- -----------------------------------------------------------------------------
-- Public: where is my registration, and answer a question
-- -----------------------------------------------------------------------------
create or replace function app.find_registration(p_reference text, p_email text)
returns public.registration_requests
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.registration_requests
  where reference = upper(trim(coalesce(p_reference, '')))
    and lower(trim(coalesce(p_email, ''))) in (lower(principal_email), lower(coordinator_email));
$$;

-- Null when the two do not match, whichever of them is wrong. It gives no reason for a refusal and
-- no office note, because those are written for the office.
create or replace function app.registration_status(p_reference text, p_email text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.registration_requests := app.find_registration(p_reference, p_email);
begin
  if v.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'reference', v.reference, 'schoolName', v.school_name, 'status', v.status, 'sentAt', v.created_at,
    'question', case when v.status = 'clarification' then (
      select e ->> 'text' from jsonb_array_elements(v.history) with ordinality as x(e, n) where e ->> 'kind' = 'question' order by n desc limit 1) end,
    'isInvited', v.school_id is not null and exists (
      select 1 from public.invitations i where i.school_id = v.school_id and i.role in ('principal', 'coordinator') and i.sent_at is not null)
  );
end;
$$;

create or replace function app.answer_registration(p_reference text, p_email text, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.registration_requests := app.find_registration(p_reference, p_email);
begin
  if v.id is null then
    raise exception 'RULE_BLOCKED: We could not find a registration with this reference and email address.' using errcode = '23514';
  end if;
  select * into v from public.registration_requests where id = v.id for update;
  if v.status <> 'clarification' then
    raise exception 'RULE_BLOCKED: This question has already been answered.' using errcode = '23514';
  end if;
  perform app.add_registration_event(v.id, 'answer', app.clean_text(p_text, 'Your answer', 2, 1000));
  update public.registration_requests set status = 'contacted' where id = v.id;
  perform app.write_audit_log(null, 'registration.answered', 'registration_requests', v.id, null, jsonb_build_object('reference', v.reference));
  perform app.notify_internal(r.role, null, 'registration_answered', v.school_name || ' answered your question', '/admin/registrations/' || v.id)
  from (values ('ops'), ('admin')) as r(role);
end;
$$;

-- -----------------------------------------------------------------------------
-- FTSI office
-- -----------------------------------------------------------------------------

-- p_status is contacted, clarification or declined. A question and a refusal need words.
create or replace function app.set_registration_status(p_id uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.registration_requests := app.lock_registration(p_id);
begin
  if v.status in ('approved', 'declined') then
    raise exception 'RULE_BLOCKED: This registration has already been decided.' using errcode = '23514';
  end if;
  if p_status = 'contacted' then
    if v.status = 'contacted' then
      return;
    end if;
    update public.registration_requests set status = 'contacted' where id = v.id;
    perform app.add_registration_event(v.id, 'contacted');
  elsif p_status = 'clarification' then
    perform app.add_registration_event(v.id, 'question', app.clean_text(p_reason, 'Question', 5, 600));
    update public.registration_requests set status = 'clarification' where id = v.id;
  elsif p_status = 'declined' then
    update public.registration_requests
    set status = 'declined', decline_reason = app.clean_text(p_reason, 'Reason', 5, 300),
        decided_by = (select auth.uid()), decided_at = now()
    where id = v.id;
    perform app.add_registration_event(v.id, 'declined');
  else
    raise exception 'VALIDATION: This status is not available.' using errcode = '22023';
  end if;
  perform app.write_audit_log(null, 'registration.' || p_status, 'registration_requests', v.id,
    jsonb_build_object('status', v.status), jsonb_build_object('status', p_status, 'reference', v.reference));
end;
$$;

-- As in 0007. The school also gets its address and the registration answers.
create or replace function app.approve_registration(p_id uuid, p_is_different_school boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.registration_requests := app.lock_registration(p_id);
  v_school public.schools;
begin
  if v.status = 'approved' then
    return v.school_id;
  end if;
  if v.status = 'declined' then
    raise exception 'RULE_BLOCKED: This registration was declined.' using errcode = '23514';
  end if;
  if v.udise_code is not null and exists (select 1 from public.schools where udise_code = v.udise_code) then
    raise exception 'RULE_BLOCKED: A school with this UDISE code is already registered.' using errcode = '23514';
  end if;
  if not coalesce(p_is_different_school, false) and exists (
    select 1 from public.schools
    where lower(trim(name)) = lower(v.school_name) and lower(trim(city)) = lower(v.city)
  ) then
    raise exception 'RULE_BLOCKED: A school with this name and city already exists. Confirm that this is a different school.' using errcode = '23514';
  end if;

  v_school := app.create_school(gen_random_uuid(), v.school_name, v.board, v.city, v.state, v.profile ->> 'address', v.udise_code, app.today());
  update public.schools set profile = v.profile where id = v_school.id;
  perform app.write_session(v_school.id, extract(year from app.today() - interval '3 months')::int, v.teacher_count);

  insert into public.invitations (school_id, email, full_name, role, token_hash, expires_at, created_by)
  select v_school.id, i.email, i.full_name, i.role,
         encode(extensions.digest(extensions.gen_random_bytes(32), 'sha256'), 'hex'), now() + interval '7 days', (select auth.uid())
  from (values
    (v.principal_email, v.principal_name, 'principal'),
    (v.coordinator_email, v.coordinator_name, 'coordinator')
  ) as i(email, full_name, role);

  update public.registration_requests
  set status = 'approved', school_id = v_school.id, decided_by = (select auth.uid()), decided_at = now()
  where id = v.id;
  perform app.add_registration_event(v.id, 'approved');
  perform app.write_audit_log(v_school.id, 'registration.approved', 'registration_requests', v.id,
    jsonb_build_object('status', v.status), jsonb_build_object('status', 'approved', 'reference', v.reference));
  return v_school.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Public wrappers and grants
-- -----------------------------------------------------------------------------
create or replace function public.rpc_registration_status(p_reference text, p_email text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select app.registration_status(p_reference, p_email);
$$;
create or replace function public.rpc_answer_registration(p_reference text, p_email text, p_text text)
returns void language sql security definer set search_path = '' as $$
  select app.answer_registration(p_reference, p_email, p_text);
$$;

revoke execute on all functions in schema app from public;
revoke all on function public.rpc_registration_status(text, text) from public;
revoke all on function public.rpc_answer_registration(text, text, text) from public;
grant execute on function public.rpc_registration_status(text, text) to anon, authenticated;
grant execute on function public.rpc_answer_registration(text, text, text) to anon, authenticated;
