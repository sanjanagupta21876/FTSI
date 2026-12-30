-- =============================================================================
-- FTSI OS Migration 0008: Commands, invitations and the school's first setup
--
-- Commands: a screen sends a command name and its details. app.run() finds the function
-- app.cmd_<name>(jsonb), which checks the role, the school and the rules, writes the audit
-- log and returns the sentence shown to the person. Only cmd_ functions can be reached.
-- =============================================================================

create or replace function app.run(p_name text, p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := 'cmd_' || lower(regexp_replace(coalesce(p_name, ''), '([A-Z])', '_\1', 'g'));
  v_message text;
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED: Sign in required' using errcode = '28000';
  end if;
  if v_name !~ '^cmd_[a-z_]+$' or to_regprocedure('app.' || v_name || '(jsonb)') is null or jsonb_typeof(p) is distinct from 'object' then
    raise exception 'NOT_FOUND: Unknown command' using errcode = 'P0002';
  end if;
  execute format('select app.%I($1)', v_name) into v_message using p;
  return v_message;
end;
$$;

create or replace function public.rpc_run(p_name text, p jsonb)
returns text language sql security invoker set search_path = '' as $$
  select app.run(p_name, p);
$$;

-- Does the signed-in person hold this role for this school today?
create or replace function app.holds_role(p_role text, p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_role
    when 'mentor' then app.is_school_mentor(p_school_id)
    when 'principal' then app.can_act_as_principal(p_school_id)
    when 'coordinator' then app.has_school_role(p_school_id, array['coordinator'])
    when 'pillar_lead' then app.has_school_role(p_school_id, array['pillar_lead'])
    when 'teacher' then app.has_school_role(p_school_id, array['teacher'])
    when 'admin' then app.has_internal_role(array['admin'])
    when 'programme' then app.has_internal_role(array['programme'])
    when 'ops' then app.has_internal_role(array['ops'])
    else false
  end;
$$;

-- Every school command starts here. The role comes from the screen and is checked against the
-- records. A school the person cannot reach looks the same as one that does not exist. The row
-- lock makes two people's changes to one school wait for each other.
create or replace function app.act(p jsonb, p_school_id uuid, p_allowed text[], p_statuses text[] default array['active'])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := p ->> 'actingRole';
  v_status text;
begin
  if p_school_id is null or v_role is null or not v_role = any (p_allowed) or not app.holds_role(v_role, p_school_id) then
    raise exception 'FORBIDDEN: Not permitted for this school' using errcode = '42501';
  end if;
  select status into v_status from public.schools where id = p_school_id for no key update;
  if v_status is null then
    raise exception 'NOT_FOUND: School not found' using errcode = 'P0002';
  end if;
  if not v_status = any (p_statuses) then
    raise exception 'RULE_BLOCKED: %', case v_status
      when 'paused' then 'This school is paused. Reactivate it before making changes.'
      when 'closed' then 'This school is closed. Its records are read-only.'
      else 'Activate the school first.' end using errcode = '23514';
  end if;
  return v_role;
end;
$$;

-- Small helpers for commands.
create or replace function app.block(p_message text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  raise exception 'RULE_BLOCKED: %', p_message using errcode = '23514';
end;
$$;

create or replace function app.missing(p_label text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  raise exception 'RULE_BLOCKED: % not found.', p_label using errcode = '23514';
end;
$$;

create or replace function app.opt_text(p_value text, p_label text, p_max int default 600)
returns text language sql immutable set search_path = '' as $$
  select nullif(app.clean_text(p_value, p_label, 0, p_max), '');
$$;

create or replace function app.check_date(p_value text, p_label text)
returns date language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(p_value, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'VALIDATION: % is not a valid date.', p_label using errcode = '22023';
  end if;
  return p_value::date;
exception when datetime_field_overflow or invalid_datetime_format then
  raise exception 'VALIDATION: % is not a valid date.', p_label using errcode = '22023';
end;
$$;

create or replace function app.say_date(p_date date)
returns text language sql immutable set search_path = '' as $$
  select to_char(p_date, 'DD Mon YYYY');
$$;

create or replace function app.pillar_id(p_number int)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  v uuid;
begin
  select id into v from public.pillars where number = p_number;
  if v is null then
    perform app.missing('Pillar');
  end if;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Invitations. The link holds a random token. Only its hash is stored, so a copy of the
-- database cannot be used to join. A link works once and for seven days.
-- -----------------------------------------------------------------------------
create or replace function app.hash_token(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;

-- Admin invites anyone. Operations invites mentors and school staff. A Coordinator invites pillar
-- leads and teachers to their own school. The same rule is in src/lib/auth/permissions.ts.
create or replace function app.can_invite(p_role text, p_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.has_internal_role(array['admin'])
    or (p_role not in ('admin', 'programme', 'ops') and app.has_internal_role(array['ops']))
    or (p_role in ('pillar_lead', 'teacher') and p_school_id is not null
        and app.has_school_role(p_school_id, array['coordinator'])
        and exists (select 1 from public.schools where id = p_school_id and status in ('onboarding', 'active')));
$$;

create or replace function app.check_seat(p_role text, p_school_id uuid, p_email text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_role in ('principal', 'coordinator') and exists (
    select 1 from public.school_memberships where school_id = p_school_id and role = p_role and status = 'active'
  ) then
    perform app.block('This school already has an active ' || case p_role when 'principal' then 'Principal.' else 'FTSI Coordinator.' end);
  end if;
  if exists (
    select 1 from public.profiles p
    left join public.school_memberships m on m.user_id = p.id and m.status = 'active' and m.school_id = p_school_id and m.role = p_role
    left join public.internal_roles r on r.user_id = p.id and r.is_active and r.ends_on is null and r.role = p_role and p_school_id is null
    where lower(p.email) = p_email and (m.id is not null or r.id is not null)
  ) then
    perform app.block('This person already has this role.');
  end if;
end;
$$;

create or replace function app.create_invitation(p_role text, p_school_id uuid, p_email text, p_full_name text, p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invitations;
  v_email text;
begin
  if not coalesce(app.can_invite(p_role, p_school_id), false) then
    raise exception 'FORBIDDEN: Not permitted to invite this role' using errcode = '42501';
  end if;
  if p_role in ('admin', 'programme', 'ops', 'mentor') then
    p_school_id := null;
  elsif not exists (select 1 from public.schools where id = p_school_id and status <> 'closed') then
    perform app.missing('School');
  end if;
  v_email := app.clean_email(p_email, 'email address');
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'VALIDATION: Refresh the page and try again.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('invitation:' || v_email));
  perform app.check_seat(p_role, p_school_id, v_email);
  if exists (
    select 1 from public.invitations
    where lower(email) = v_email and role = p_role and school_id is not distinct from p_school_id
      and accepted_at is null and revoked_at is null and expires_at > now()
  ) then
    perform app.block('An invitation for this address is already waiting. Send it again from the list.');
  end if;
  insert into public.invitations (school_id, email, full_name, role, token_hash, expires_at, sent_at, created_by)
  values (p_school_id, v_email, app.clean_text(p_full_name, 'Full name', 3, 80), p_role, p_token_hash,
          now() + interval '7 days', now(), (select auth.uid()))
  returning * into v;
  perform app.write_audit_log(p_school_id, 'invitation.created', 'invitations', v.id, null, jsonb_build_object('role', p_role));
  return v.id;
end;
$$;

-- Sends a prepared, expired or lost invitation with a new link. The old link stops working.
create or replace function app.resend_invitation(p_id uuid, p_token_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invitations;
begin
  select * into v from public.invitations where id = p_id for update;
  if not found or not coalesce(app.can_invite(v.role, v.school_id), false) then
    raise exception 'FORBIDDEN: Not permitted' using errcode = '42501';
  end if;
  if v.accepted_at is not null then
    perform app.block('This invitation has already been used.');
  end if;
  if v.revoked_at is not null then
    perform app.block('This invitation was cancelled. Invite the person again.');
  end if;
  if coalesce(p_token_hash, '') !~ '^[0-9a-f]{64}$' then
    raise exception 'VALIDATION: Refresh the page and try again.' using errcode = '22023';
  end if;
  perform app.check_seat(v.role, v.school_id, lower(v.email));
  update public.invitations set token_hash = p_token_hash, expires_at = now() + interval '7 days', sent_at = now() where id = p_id;
  perform app.write_audit_log(v.school_id, 'invitation.sent', 'invitations', p_id, null, jsonb_build_object('role', v.role));
end;
$$;

create or replace function app.cmd_revoke_invitation(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invitations;
begin
  select * into v from public.invitations where id = (p ->> 'id')::uuid for update;
  if not found or not coalesce(app.can_invite(v.role, v.school_id), false) then
    raise exception 'FORBIDDEN: Not permitted' using errcode = '42501';
  end if;
  if v.accepted_at is not null or v.revoked_at is not null then
    perform app.block('Only a waiting invitation can be cancelled.');
  end if;
  update public.invitations set revoked_at = now() where id = v.id;
  perform app.write_audit_log(v.school_id, 'invitation.revoked', 'invitations', v.id, null, jsonb_build_object('role', v.role));
  return 'Invitation cancelled.';
end;
$$;

-- What the accept page may show to the person who holds the link.
create or replace function public.rpc_read_invitation(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case
      when i.accepted_at is not null then jsonb_build_object('state', 'used')
      when i.revoked_at is not null then jsonb_build_object('state', 'cancelled')
      when i.expires_at <= now() then jsonb_build_object('state', 'expired')
      else jsonb_build_object('state', 'open', 'email', i.email, 'fullName', i.full_name, 'role', i.role,
        'schoolName', s.name, 'hasAccount', exists (select 1 from auth.users u where lower(u.email) = lower(i.email)))
    end
    from public.invitations i
    left join public.schools s on s.id = i.school_id
    where i.token_hash = app.hash_token(p_token) and i.sent_at is not null
  ), jsonb_build_object('state', 'unknown'));
$$;

-- Called by the invited person after signing in. The profile and the role are created together.
create or replace function app.accept_invitation(p_token text, p_full_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.invitations;
  v_uid uuid := (select auth.uid());
  v_email text;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED: Sign in required' using errcode = '28000';
  end if;
  select * into v from public.invitations where token_hash = app.hash_token(p_token) for update;
  if not found or v.sent_at is null then
    perform app.block('This invitation link is not correct. Ask for a new one.');
  elsif v.accepted_at is not null then
    perform app.block('This invitation has already been used. Sign in instead.');
  elsif v.revoked_at is not null then
    perform app.block('This invitation was cancelled. Ask for a new one.');
  elsif v.expires_at <= now() then
    perform app.block('This invitation has expired. Ask for a new one.');
  end if;
  select lower(email) into v_email from auth.users where id = v_uid;
  if v_email is distinct from lower(v.email) then
    perform app.block('This invitation is for a different email address. Sign in with the address that was invited.');
  end if;
  perform app.check_seat(v.role, v.school_id, v_email);

  insert into public.profiles (id, full_name, email, created_by)
  values (v_uid, app.clean_text(coalesce(nullif(trim(p_full_name), ''), v.full_name), 'Full name', 3, 80), v_email, v.created_by)
  on conflict (id) do update set is_active = true;
  if v.school_id is null then
    insert into public.internal_roles (user_id, role, starts_on, created_by) values (v_uid, v.role, app.today(), v.created_by);
  else
    insert into public.school_memberships (school_id, user_id, role, starts_on, created_by)
    values (v.school_id, v_uid, v.role, least(app.today(), current_date), v.created_by);
  end if;
  update public.invitations set accepted_at = now() where id = v.id;
  perform app.write_audit_log(v.school_id, 'invitation.accepted', 'invitations', v.id, null, jsonb_build_object('role', v.role));
  perform app.notify(v.created_by, v.school_id, 'invitation_accepted',
    coalesce(v.full_name, 'The person you invited') || ' has joined',
    case when v.school_id is null then '/admin/users' else '/school/' || v.school_id || '/team' end);
  return jsonb_build_object('role', v.role, 'schoolId', v.school_id);
end;
$$;

create or replace function public.rpc_create_invitation(p_role text, p_school_id uuid, p_email text, p_full_name text, p_token_hash text)
returns uuid language sql security invoker set search_path = '' as $$
  select app.create_invitation(p_role, p_school_id, p_email, p_full_name, p_token_hash);
$$;
create or replace function public.rpc_resend_invitation(p_id uuid, p_token_hash text)
returns void language sql security invoker set search_path = '' as $$
  select app.resend_invitation(p_id, p_token_hash);
$$;
create or replace function public.rpc_accept_invitation(p_token text, p_full_name text default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select app.accept_invitation(p_token, p_full_name);
$$;

-- Ending access, from the People page. An open activity must be finished or cancelled first.
create or replace function app.cmd_end_membership(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.school_memberships;
  v_open int;
begin
  if not app.has_internal_role(array['admin', 'ops']) then
    raise exception 'FORBIDDEN: Not permitted' using errcode = '42501';
  end if;
  select * into v from public.school_memberships where id = (p ->> 'membershipId')::uuid for update;
  if not found then
    perform app.missing('Membership');
  end if;
  if v.status <> 'active' then
    perform app.block('This membership has already ended.');
  end if;
  select count(*) into v_open from public.activities
  where school_id = v.school_id and teacher_id = v.user_id and status not in ('accepted', 'cancelled');
  if v_open > 0 then
    perform app.block('This person still owns ' || v_open || ' open ' || case v_open when 1 then 'activity' else 'activities' end || '. Complete or cancel them first.');
  end if;
  update public.school_memberships set status = 'ended', ends_on = greatest(starts_on, app.today()) where id = v.id;
  perform app.write_audit_log(v.school_id, 'membership.ended', 'school_memberships', v.id, to_jsonb(v),
    jsonb_build_object('reason', app.clean_text(p ->> 'reason', 'Reason', 5, 300)));
  return 'Access ended.';
end;
$$;

-- -----------------------------------------------------------------------------
-- The school's own setup steps
-- -----------------------------------------------------------------------------
alter table public.schools add column launch_on date;

create or replace function app.complete_item(p_school_id uuid, p_key text, p_done boolean default true)
returns void language sql security definer set search_path = '' as $$
  update public.onboarding_items
  set status = case when p_done then 'completed' else 'pending' end,
      completed_by = case when p_done then (select auth.uid()) end,
      completed_at = case when p_done then now() end
  where school_id = p_school_id and key = p_key and (status = 'completed') <> p_done;
$$;

create or replace function app.cmd_set_launch_date(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator', 'ops'], array['onboarding', 'active']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_date date := app.check_date(p ->> 'launchOn', 'Launch meeting date');
begin
  if v_date not between v_session.starts_on and v_session.ends_on then
    perform app.block('Choose a date inside the ' || v_session.label || ' session.');
  end if;
  update public.schools set launch_on = v_date where id = v_school;
  perform app.complete_item(v_school, 'launch_date_set');
  perform app.write_audit_log(v_school, 'launch.set', 'schools', v_school, null, jsonb_build_object('launch_on', v_date));
  if v_role <> 'principal' then
    perform app.notify_school_role(v_school, 'principal', 'launch_set', 'Launch meeting on ' || app.say_date(v_date), '/school/' || v_school);
  end if;
  return 'Launch meeting date saved.';
end;
$$;

create or replace function app.cmd_acknowledge_policy(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
begin
  perform app.act(p, v_school, array['principal', 'coordinator'], array['onboarding', 'active']);
  perform app.complete_item(v_school, 'policy_acknowledged');
  perform app.write_audit_log(v_school, 'onboarding.updated', 'onboarding_items', null, null, jsonb_build_object('key', 'policy_acknowledged'));
  return 'Thank you. This step is complete.';
end;
$$;

-- The team and class steps reuse the functions of migration 0006, which check the person and the school.
create or replace function app.cmd_add_class_section(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.class_sections;
begin
  v := app.add_class_section((p ->> 'schoolId')::uuid, (p ->> 'grade')::int, p ->> 'section', (p ->> 'girls')::int, (p ->> 'boys')::int);
  return 'Grade ' || v.grade || v.section || ' added.';
end;
$$;

create or replace function app.cmd_remove_class_section(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.class_sections;
begin
  v := app.remove_class_section((p ->> 'schoolId')::uuid, (p ->> 'id')::uuid);
  return 'Grade ' || v.grade || v.section || ' removed.';
end;
$$;

create or replace function app.cmd_set_pillar_lead(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform app.set_pillar_lead((p ->> 'schoolId')::uuid, (p ->> 'pillarNumber')::int, (p ->> 'userId')::uuid);
  return case when p ->> 'userId' is null then 'Pillar lead removed.' else 'Pillar lead saved.' end;
end;
$$;

create or replace function app.cmd_save_club(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
begin
  perform app.save_club((p ->> 'schoolId')::uuid, (p ->> 'id')::uuid, p ->> 'name', (p ->> 'championId')::uuid, p ->> 'meetingDay');
  return case when p ->> 'id' is null then 'Club added.' else 'Club saved.' end;
end;
$$;

-- FTSI staff may correct a school at any time. Its Principal and Coordinator may do so during setup.
create or replace function app.cmd_update_school(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_before jsonb;
begin
  if app.has_internal_role(array['ops', 'admin']) then
    perform app.update_school(v_school, p ->> 'name', p ->> 'board', p ->> 'city', p ->> 'state', (p ->> 'teacherCount')::int);
    return 'School details saved.';
  end if;
  perform app.act(p, v_school, array['principal', 'coordinator'], array['onboarding', 'active']);
  if (select status from public.schools where id = v_school) <> 'onboarding' then
    perform app.block('Setup is complete. Ask FTSI to correct the school details.');
  end if;
  select to_jsonb(s) into v_before from public.schools s where id = v_school;
  update public.schools
  set name = app.clean_text(p ->> 'name', 'School name', 3, 120), board = app.clean_text(p ->> 'board', 'Board', 2, 40),
      city = app.clean_text(p ->> 'city', 'City', 2, 60), state = app.clean_text(p ->> 'state', 'State', 2, 60)
  where id = v_school;
  update public.academic_sessions
  set teacher_count = app.check_count((p ->> 'teacherCount')::int, 'Number of teachers', 1000)
  where school_id = v_school and status = 'active';
  perform app.write_audit_log(v_school, 'school.updated', 'schools', v_school, v_before,
    (select to_jsonb(s) from public.schools s where id = v_school));
  return 'School details saved.';
end;
$$;

-- Blocked dates can be entered during setup and while the school is active.
create or replace function app.cmd_add_blocked_date(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school uuid := (p ->> 'schoolId')::uuid;
  v_role text := app.act(p, v_school, array['principal', 'coordinator'], array['onboarding', 'active']);
  v_session public.academic_sessions := app.current_session(v_school);
  v_from date := app.check_date(p ->> 'startsOn', 'Start date');
  v_to date := app.check_date(p ->> 'endsOn', 'End date');
  v_label text := app.clean_text(p ->> 'label', 'Label', 3, 80);
  v_id uuid;
  v_clashes int;
begin
  if v_to < v_from then
    perform app.block('The end date must be on or after the start date.');
  end if;
  if v_from < v_session.starts_on or v_to > v_session.ends_on then
    perform app.block('Dates must fall inside the ' || v_session.label || ' session.');
  end if;
  insert into public.blocked_dates (school_id, session_id, starts_on, ends_on, kind, label, created_by)
  values (v_school, v_session.id, v_from, v_to, p ->> 'kind', v_label, (select auth.uid()))
  returning id into v_id;
  perform app.write_audit_log(v_school, 'calendar.blocked', 'blocked_dates', v_id, null, jsonb_build_object('label', v_label));
  select count(*) into v_clashes from public.activities
  where school_id = v_school and status in ('submitted', 'approved') and planned_on between v_from and v_to;
  return 'Dates blocked.' || case v_clashes
    when 0 then ''
    when 1 then ' 1 planned activity falls inside this period.'
    else ' ' || v_clashes || ' planned activities fall inside this period.' end;
end;
$$;

create or replace function app.cmd_remove_blocked_date(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.blocked_dates;
  v_role text;
begin
  select * into v from public.blocked_dates where id = (p ->> 'id')::uuid;
  v_role := app.act(p, v.school_id, array['principal', 'coordinator'], array['onboarding', 'active']);
  delete from public.blocked_dates where id = v.id;
  perform app.write_audit_log(v.school_id, 'calendar.unblocked', 'blocked_dates', v.id, to_jsonb(v), null);
  return 'Blocked dates removed.';
end;
$$;

create or replace function app.cmd_mark_notifications_read(p jsonb)
returns text language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and read_at is null and (p ->> 'id' is null or id = (p ->> 'id')::uuid);
  return 'Marked as read.';
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants for this and the later command migrations: helpers stay private.
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema app from public;
grant execute on function app.run(text, jsonb) to authenticated, service_role;
grant execute on function app.create_invitation(text, uuid, text, text, text) to authenticated, service_role;
grant execute on function app.resend_invitation(uuid, text) to authenticated, service_role;
grant execute on function app.accept_invitation(text, text) to authenticated, service_role;
revoke all on function public.rpc_run(text, jsonb) from public, anon;
revoke all on function public.rpc_create_invitation(text, uuid, text, text, text) from public, anon;
revoke all on function public.rpc_resend_invitation(uuid, text) from public, anon;
revoke all on function public.rpc_accept_invitation(text, text) from public, anon;
revoke all on function public.rpc_read_invitation(text) from public;
grant execute on function public.rpc_run(text, jsonb) to authenticated;
grant execute on function public.rpc_create_invitation(text, uuid, text, text, text) to authenticated;
grant execute on function public.rpc_resend_invitation(uuid, text) to authenticated;
grant execute on function public.rpc_accept_invitation(text, text) to authenticated;
grant execute on function public.rpc_read_invitation(text) to anon, authenticated;
