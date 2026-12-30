-- =============================================================================
-- FTSI OS Migration 0007: A school registers itself
--
-- A visitor who is not signed in can do two things here: send one registration through
-- rpc_submit_registration, and read the public demo video link. They can read no table.
-- Requests hold work contacts of school staff, so only Admin and Operations read them.
-- =============================================================================

create table public.registration_requests (
  -- The form makes the id, so sending the same form twice stores one request.
  id uuid primary key,
  reference text not null unique
    generated always as ('FTSI-' || upper(left(replace(id::text, '-', ''), 8))) stored,
  status text not null default 'new' check (status in ('new', 'contacted', 'approved', 'declined')),
  school_name text not null,
  board text not null,
  city text not null,
  state text not null,
  udise_code text check (udise_code ~ '^\d{11}$'),
  lowest_class int not null check (lowest_class between 1 and 12),
  highest_class int not null check (highest_class between 1 and 12),
  student_count int not null check (student_count between 1 and 20000),
  teacher_count int not null check (teacher_count between 1 and 1000),
  principal_name text not null,
  principal_email text not null,
  coordinator_name text not null,
  coordinator_email text not null,
  coordinator_phone text not null,
  principal_agrees boolean not null check (principal_agrees),
  audit_date_1 date not null,
  audit_date_2 date not null,
  note text,
  -- Notes by the FTSI office: [{"at": ..., "by": <profile id>, "text": ...}]
  office_notes jsonb not null default '[]',
  decline_reason text,
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  school_id uuid unique references public.schools(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (lowest_class <= highest_class),
  check (audit_date_1 <> audit_date_2),
  check ((status = 'approved') = (school_id is not null)),
  check ((status = 'declined') = (decline_reason is not null))
);
create index idx_registration_requests_status on public.registration_requests (status, created_at desc);
create index idx_registration_requests_email on public.registration_requests (lower(coordinator_email), created_at desc);
create trigger trg_registration_requests_updated_at before update on public.registration_requests
  for each row execute function app.set_updated_at();

alter table public.registration_requests enable row level security;
revoke all on public.registration_requests from public, anon, authenticated;
grant select on public.registration_requests to authenticated;
grant all on public.registration_requests to service_role;
create policy registration_requests_read on public.registration_requests
  for select to authenticated
  using ((select app.has_internal_role(array['admin', 'ops'])));

-- An approved registration prepares invitations before anyone sends them. Until sent_at is set,
-- token_hash is the hash of a random value that nobody holds, so the invitation cannot be used.
alter table public.invitations add column sent_at timestamptz;

create or replace function app.clean_email(p_value text, p_label text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := lower(trim(coalesce(p_value, '')));
begin
  if char_length(v) > 200 or v !~ '^[^\s@]+@[^\s@]+\.[a-z]{2,}$' then
    raise exception 'VALIDATION: Enter a valid %.', p_label using errcode = '22023';
  end if;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Public: send a registration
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
  v_phone text := trim(coalesce(p ->> 'coordinator_phone', ''));
  v_email text := app.clean_email(p ->> 'coordinator_email', 'coordinator email address');
  v_name text := app.clean_text(p ->> 'school_name', 'School name', 3, 120);
  v_city text := app.clean_text(p ->> 'city', 'City', 2, 60);
  v_low int;
  v_high int;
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
  if v_phone !~ '^\+?[0-9 ()-]+$' or char_length(regexp_replace(v_phone, '\D', '', 'g')) not between 10 and 13 then
    raise exception 'VALIDATION: Enter a phone number with 10 to 13 digits.' using errcode = '22023';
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

  insert into public.registration_requests (
    id, school_name, board, city, state, udise_code, lowest_class, highest_class, student_count, teacher_count,
    principal_name, principal_email, coordinator_name, coordinator_email, coordinator_phone, principal_agrees,
    audit_date_1, audit_date_2, note
  )
  values (
    p_id, v_name, app.clean_text(p ->> 'board', 'Board', 2, 40), v_city, app.clean_text(p ->> 'state', 'State', 2, 60), v_code,
    v_low, v_high,
    app.check_count((p ->> 'student_count')::int, 'Number of students', 20000),
    app.check_count((p ->> 'teacher_count')::int, 'Number of teachers', 1000),
    app.clean_text(p ->> 'principal_name', 'Principal''s name', 3, 80), app.clean_email(p ->> 'principal_email', 'Principal email address'),
    app.clean_text(p ->> 'coordinator_name', 'Coordinator''s name', 3, 80), v_email, v_phone, true,
    v_date_1, v_date_2, nullif(app.clean_text(p ->> 'note', 'Note', 0, 600), '')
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
-- FTSI office: follow up, decline or approve
-- -----------------------------------------------------------------------------
create or replace function app.lock_registration(p_id uuid)
returns public.registration_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.registration_requests;
begin
  if not app.has_internal_role(array['ops', 'admin']) then
    raise exception 'FORBIDDEN: Only Operations or Admin may handle registrations' using errcode = '42501';
  end if;
  select * into v from public.registration_requests where id = p_id for update;
  if not found then
    raise exception 'NOT_FOUND: Registration not found' using errcode = 'P0002';
  end if;
  return v;
end;
$$;

create or replace function app.add_registration_note(p_id uuid, p_text text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.registration_requests := app.lock_registration(p_id);
begin
  update public.registration_requests
  set office_notes = office_notes || jsonb_build_object(
    'at', now(), 'by', (select auth.uid()), 'text', app.clean_text(p_text, 'Note', 3, 600))
  where id = v.id;
  perform app.write_audit_log(null, 'registration.note_added', 'registration_requests', v.id, null, jsonb_build_object('reference', v.reference));
end;
$$;

-- p_status is contacted or declined. Declining needs a reason.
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
  elsif p_status = 'declined' then
    update public.registration_requests
    set status = 'declined', decline_reason = app.clean_text(p_reason, 'Reason', 5, 300),
        decided_by = (select auth.uid()), decided_at = now()
    where id = v.id;
  else
    raise exception 'VALIDATION: This status is not available.' using errcode = '22023';
  end if;
  perform app.write_audit_log(null, 'registration.' || p_status, 'registration_requests', v.id,
    jsonb_build_object('status', v.status), jsonb_build_object('status', p_status, 'reference', v.reference));
end;
$$;

-- Creates the school, its setup items and session, and two prepared invitations, all or nothing.
-- The request row is locked first, so a second click waits and then gets the same school.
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

  v_school := app.create_school(gen_random_uuid(), v.school_name, v.board, v.city, v.state, null, v.udise_code, app.today());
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
  perform app.write_audit_log(v_school.id, 'registration.approved', 'registration_requests', v.id,
    jsonb_build_object('status', v.status), jsonb_build_object('status', 'approved', 'reference', v.reference));
  return v_school.id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Public wrappers. The two functions open to visitors run with the owner's rights, so
-- visitors need no access to schema app. Each does one thing and returns no record.
-- -----------------------------------------------------------------------------
create or replace function public.rpc_submit_registration(p_id uuid, p_details jsonb)
returns text language sql security definer set search_path = '' as $$
  select app.submit_registration(p_id, p_details);
$$;

-- The demo video link for the public home page, or null. Set it in settings under public_site.
create or replace function public.rpc_public_video_url()
returns text language sql stable security definer set search_path = '' as $$
  select value ->> 'demo_video_url' from public.settings
  where key = 'public_site' and value ->> 'demo_video_url' like 'https://%';
$$;

create or replace function public.rpc_add_registration_note(p_id uuid, p_text text)
returns void language sql security invoker set search_path = '' as $$
  select app.add_registration_note(p_id, p_text);
$$;

create or replace function public.rpc_set_registration_status(p_id uuid, p_status text, p_reason text default null)
returns void language sql security invoker set search_path = '' as $$
  select app.set_registration_status(p_id, p_status, p_reason);
$$;

create or replace function public.rpc_approve_registration(p_id uuid, p_is_different_school boolean default false)
returns uuid language sql security invoker set search_path = '' as $$
  select app.approve_registration(p_id, p_is_different_school);
$$;

revoke execute on all functions in schema app from public;
grant execute on function app.add_registration_note(uuid, text) to authenticated, service_role;
grant execute on function app.set_registration_status(uuid, text, text) to authenticated, service_role;
grant execute on function app.approve_registration(uuid, boolean) to authenticated, service_role;

revoke all on function public.rpc_submit_registration(uuid, jsonb) from public;
revoke all on function public.rpc_public_video_url() from public;
revoke all on function public.rpc_add_registration_note(uuid, text) from public, anon;
revoke all on function public.rpc_set_registration_status(uuid, text, text) from public, anon;
revoke all on function public.rpc_approve_registration(uuid, boolean) from public, anon;
grant execute on function public.rpc_submit_registration(uuid, jsonb) to anon, authenticated;
grant execute on function public.rpc_public_video_url() to anon, authenticated;
grant execute on function public.rpc_add_registration_note(uuid, text) to authenticated;
grant execute on function public.rpc_set_registration_status(uuid, text, text) to authenticated;
grant execute on function public.rpc_approve_registration(uuid, boolean) to authenticated;
