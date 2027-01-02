-- =============================================================================
-- FTSI OS Migration 0015: The Memorandum of Understanding (MOU)
--
-- Wording: an administrator writes and approves it. An MOU can be prepared from a draft
-- wording, but it cannot be sent to a school until the wording is approved.
-- Steps: draft, review (with the Principal), changes or agreed, signed. Both sides sign the
-- printed copy and the signed PDF is stored in a private bucket. A signed MOU never changes.
-- A renewal is the next version. An MOU holds commercial terms, so at the school only the
-- Principal reads it. Mentors, Coordinators and teachers see only that it is signed.
-- =============================================================================

create table public.mou_templates (
  id uuid primary key default gen_random_uuid(),
  version int not null unique check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'approved', 'retired')),
  body text not null check (char_length(body) between 200 and 20000),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check ((status = 'draft') = (approved_at is null))
);
create unique index idx_mou_templates_one_draft on public.mou_templates (status) where status = 'draft';
create unique index idx_mou_templates_one_approved on public.mou_templates (status) where status = 'approved';
create index idx_mou_templates_approved_by on public.mou_templates (approved_by);

create table public.mous (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  template_id uuid not null references public.mou_templates(id),
  number text not null unique generated always as ('MOU-' || upper(left(replace(id::text, '-', ''), 8))) stored,
  version int not null check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'review', 'changes', 'agreed', 'signed', 'cancelled')),
  starts_on date not null,
  ends_on date not null,
  pillars int[] not null check (cardinality(pillars) between 1 and 6 and pillars <@ array[1, 2, 3, 4, 5, 6]),
  commercial_terms text not null,
  ftsi_name text not null,
  ftsi_title text not null,
  school_name text not null,
  school_title text not null,
  -- The full text with the school's details filled in. Fixed once it is sent.
  body text not null,
  change_request text,
  agreed_by uuid references public.profiles(id),
  agreed_at timestamptz,
  signed_on date,
  history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  unique (school_id, version),
  check (ends_on > starts_on),
  check (status <> 'signed' or (signed_on is not null and agreed_at is not null))
);
create unique index idx_mous_one_open on public.mous (school_id) where status in ('draft', 'review', 'changes', 'agreed');
create index idx_mous_template on public.mous (template_id);
create index idx_mous_agreed_by on public.mous (agreed_by);

create table public.mou_files (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  mou_id uuid not null,
  -- school_copy: signed by the school. final: signed by both sides.
  kind text not null check (kind in ('school_copy', 'final')),
  path text not null unique,
  name text not null,
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  foreign key (school_id, mou_id) references public.mous(school_id, id)
);
create index idx_mou_files_mou on public.mou_files (school_id, mou_id);
create index idx_mou_files_created_by on public.mou_files (created_by);

do $$
declare
  t text;
begin
  foreach t in array array['mou_templates', 'mous', 'mou_files'] loop
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function app.set_updated_at();', t, t);
    execute format('alter table public.%I enable row level security;', t);
    execute format('revoke all on public.%I from public, anon, authenticated;', t);
    execute format('grant select on public.%I to authenticated;', t);
    execute format('grant all on public.%I to service_role;', t);
  end loop;
end $$;
create policy mou_templates_read on public.mou_templates for select to authenticated
  using ((select app.has_internal_role(array['admin', 'programme', 'ops'])));
-- The Principal sees an MOU from the moment it is sent, never an office draft.
create policy mous_read on public.mous for select to authenticated
  using (
    (select app.has_internal_role(array['admin', 'programme', 'ops']))
    or (status in ('review', 'changes', 'agreed', 'signed') and app.has_school_role(school_id, array['principal']))
  );
create policy mou_files_read on public.mou_files for select to authenticated
  using (
    (select app.has_internal_role(array['admin', 'programme', 'ops']))
    or app.has_school_role(school_id, array['principal'])
  );

-- A signed or cancelled MOU is a record. Nothing may change it, whichever function tries.
create or replace function app.keep_closed_mou()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status in ('signed', 'cancelled') then
    raise exception 'RULE_BLOCKED: This MOU is closed and cannot be changed.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger trg_mous_keep_closed before update or delete on public.mous for each row execute function app.keep_closed_mou();

-- -----------------------------------------------------------------------------
-- Wording
-- -----------------------------------------------------------------------------
-- The MOU's text with this school's details. The same rule is in src/lib/workspace/mou.ts.
create or replace function app.render_mou(p public.mous, p_body text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.schools;
  v text := p_body;
  r record;
begin
  select * into s from public.schools where id = p.school_id;
  for r in
    select * from (values
      ('mou_number', 'MOU-' || upper(left(replace(p.id::text, '-', ''), 8))),
      ('school_name', s.name),
      ('school_address', concat_ws(', ', nullif(s.address, ''), s.city, s.state || coalesce(' ' || (s.profile ->> 'pinCode'), ''))),
      ('start_date', app.say_date(p.starts_on)),
      ('end_date', app.say_date(p.ends_on)),
      ('services', (select string_agg('- Pillar ' || n.number || ': ' || n.name, E'\n' order by n.number) from public.pillars n where n.number = any (p.pillars))),
      ('commercial_terms', p.commercial_terms),
      ('school_signatory', p.school_name || ', ' || p.school_title),
      ('ftsi_signatory', p.ftsi_name || ', ' || p.ftsi_title)
    ) as x(key, value)
  loop
    v := replace(v, '{{' || r.key || '}}', r.value);
  end loop;
  return v;
end;
$$;

-- These commands are for the office and name no school.
create or replace function app.act_office(p jsonb, p_allowed text[])
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := p ->> 'actingRole';
begin
  if v_role is null or not v_role = any (p_allowed) or not app.has_internal_role(array[v_role]) then
    raise exception 'FORBIDDEN: Not permitted' using errcode = '42501';
  end if;
  return v_role;
end;
$$;

-- Changes the draft wording, or starts the next version when there is none.
create or replace function app.cmd_save_mou_wording(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin']);
  v_body text := trim(replace(coalesce(p ->> 'body', ''), E'\r', ''));
  v_id uuid;
  k text;
begin
  if char_length(v_body) not between 200 and 20000 then
    perform app.block('The wording needs between 200 and 20,000 characters.');
  end if;
  foreach k in array array['school_name', 'start_date', 'end_date', 'services', 'commercial_terms', 'school_signatory', 'ftsi_signatory'] loop
    if position('{{' || k || '}}' in v_body) = 0 then
      perform app.block('Keep {{' || k || '}} in the wording. The system fills it in for each school.');
    end if;
  end loop;
  perform pg_advisory_xact_lock(hashtext('mou_templates'));
  update public.mou_templates set body = v_body where status = 'draft' returning id into v_id;
  if v_id is null then
    insert into public.mou_templates (version, body, created_by)
    values ((select coalesce(max(version), 0) + 1 from public.mou_templates), v_body, (select auth.uid())) returning id into v_id;
  end if;
  perform app.write_audit_log(null, 'mou_wording.saved', 'mou_templates', v_id, null, null);
  return 'Draft wording saved.';
end;
$$;

create or replace function app.cmd_approve_mou_wording(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin']);
  v public.mou_templates;
begin
  perform pg_advisory_xact_lock(hashtext('mou_templates'));
  select * into v from public.mou_templates where status = 'draft';
  if not found then
    perform app.block('There is no draft wording to approve.');
  end if;
  if (p ->> 'isApprovedByMerapath')::boolean is distinct from true then
    perform app.block('Confirm that Merapath has approved this wording.');
  end if;
  if v.body ~ '\[[^\]]*\]' then
    perform app.block('Some parts are still in square brackets. Decide them and save the wording first.');
  end if;
  update public.mou_templates set status = 'retired' where status = 'approved';
  update public.mou_templates set status = 'approved', approved_by = (select auth.uid()), approved_at = now() where id = v.id;
  perform app.write_audit_log(null, 'mou_wording.approved', 'mou_templates', v.id, null, jsonb_build_object('version', v.version));
  return 'Wording version ' || v.version || ' approved. New MOUs use it.';
end;
$$;

-- -----------------------------------------------------------------------------
-- One school's MOU
-- -----------------------------------------------------------------------------
create or replace function app.add_mou_event(p_id uuid, p_text text)
returns void language sql security definer set search_path = '' as $$
  update public.mous set history = history || jsonb_build_object('at', now(), 'by', (select auth.uid()), 'text', p_text) where id = p_id;
$$;

create or replace function app.lock_mou(p_id text)
returns public.mous language plpgsql security definer set search_path = '' as $$
declare
  v public.mous;
begin
  select * into v from public.mous where id = p_id::uuid for update;
  if not found then
    raise exception 'FORBIDDEN: Not permitted' using errcode = '42501';
  end if;
  return v;
end;
$$;

create or replace function app.cmd_save_mou(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin', 'ops']);
  v_school uuid := (p ->> 'schoolId')::uuid;
  v public.mous;
  v_last public.mous;
  v_template public.mou_templates;
  v_from date := app.check_date(p ->> 'startsOn', 'Start date');
  v_to date := app.check_date(p ->> 'endsOn', 'End date');
  v_pillars int[];
  v_new boolean := false;
begin
  perform app.act(p, v_school, array['admin', 'ops'], array['onboarding', 'active']);
  if v_to <= v_from or v_to > v_from + 1830 then
    perform app.block('The MOU must end after it starts, and within five years.');
  end if;
  select coalesce(array_agg(distinct x::int order by x::int), '{}') into v_pillars
  from jsonb_array_elements_text(case when jsonb_typeof(p -> 'pillars') = 'array' then p -> 'pillars' else '[]' end) as x where x ~ '^[1-6]$';
  if cardinality(v_pillars) = 0 then
    perform app.block('Choose at least one pillar.');
  end if;
  select * into v_template from public.mou_templates where status in ('approved', 'draft') order by status limit 1;
  if not found then
    perform app.block('Write the MOU wording first.');
  end if;
  select * into v_last from public.mous where school_id = v_school and status = 'signed' order by version desc limit 1;
  if v_last.id is not null and v_from <= v_last.ends_on then
    perform app.block('The signed MOU runs until ' || app.say_date(v_last.ends_on) || '. Start the renewal after that day.');
  end if;

  select * into v from public.mous where school_id = v_school and status in ('draft', 'review', 'changes', 'agreed') for update;
  if v.id is null then
    v_new := true;
    v.id := gen_random_uuid();
    v.version := (select coalesce(max(version), 0) + 1 from public.mous where school_id = v_school);
  elsif v.status not in ('draft', 'changes') then
    perform app.block('This MOU is with the school. Cancel it before preparing another one.');
  end if;
  v.school_id := v_school;
  v.starts_on := v_from;
  v.ends_on := v_to;
  v.pillars := v_pillars;
  v.commercial_terms := app.clean_text(p ->> 'commercialTerms', 'Commercial terms', 5, 2000);
  v.ftsi_name := app.clean_text(p ->> 'ftsiName', 'Name of the person signing for Merapath', 3, 80);
  v.ftsi_title := app.clean_text(p ->> 'ftsiTitle', 'Their position', 2, 80);
  v.school_name := app.clean_text(p ->> 'schoolName', 'Name of the person signing for the school', 3, 80);
  v.school_title := app.clean_text(p ->> 'schoolTitle', 'Their position', 2, 80);
  v.body := app.render_mou(v, v_template.body);
  if v_new then
    insert into public.mous (id, school_id, template_id, version, starts_on, ends_on, pillars, commercial_terms, ftsi_name, ftsi_title, school_name, school_title, body, created_by)
    values (v.id, v_school, v_template.id, v.version, v_from, v_to, v_pillars, v.commercial_terms, v.ftsi_name, v.ftsi_title, v.school_name, v.school_title, v.body, (select auth.uid()));
    perform app.add_mou_event(v.id, 'Prepared');
  else
    -- After a request the draft goes back to the office, so the Principal never sees half-made changes.
    update public.mous
    set status = 'draft', template_id = v_template.id, starts_on = v_from, ends_on = v_to, pillars = v_pillars, commercial_terms = v.commercial_terms,
        ftsi_name = v.ftsi_name, ftsi_title = v.ftsi_title, school_name = v.school_name, school_title = v.school_title, body = v.body
    where id = v.id;
  end if;
  perform app.write_audit_log(v_school, case when v_new then 'mou.prepared' else 'mou.updated' end, 'mous', v.id, null, jsonb_build_object('version', v.version));
  return 'MOU saved. Read it, then send it to the Principal.';
end;
$$;

create or replace function app.cmd_send_mou(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin', 'ops']);
  v public.mous := app.lock_mou(p ->> 'id');
  v_template public.mou_templates;
begin
  perform app.act(p, v.school_id, array['admin', 'ops'], array['onboarding', 'active']);
  if v.status <> 'draft' then
    perform app.block('Only a draft can be sent.');
  end if;
  select * into v_template from public.mou_templates where status = 'approved';
  if not found then
    perform app.block('The MOU wording is not approved yet. An administrator approves it under Wording.');
  end if;
  if not exists (select 1 from public.school_memberships where school_id = v.school_id and role = 'principal' and status = 'active') then
    perform app.block('The Principal has not joined yet. Send the Principal''s invitation first.');
  end if;
  update public.mous set status = 'review', template_id = v_template.id, body = app.render_mou(v, v_template.body), change_request = null where id = v.id;
  perform app.add_mou_event(v.id, 'Sent to the Principal');
  perform app.write_audit_log(v.school_id, 'mou.sent', 'mous', v.id, null, jsonb_build_object('version', v.version));
  perform app.notify_school_role(v.school_id, 'principal', 'mou_sent', 'The MOU is ready for you to read', '/school/' || v.school_id || '/mou', 'high');
  return 'MOU sent to the Principal.';
end;
$$;

create or replace function app.cmd_decide_mou(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mous := app.lock_mou(p ->> 'id');
  v_role text := app.act(p, v.school_id, array['principal'], array['onboarding', 'active']);
  v_agree boolean := (p ->> 'agree')::boolean;
  v_note text;
  v_name text := (select name from public.schools where id = v.school_id);
begin
  if v.status <> 'review' then
    perform app.block('This MOU is not waiting for your answer.');
  end if;
  if v_agree is true then
    update public.mous set status = 'agreed', agreed_by = (select auth.uid()), agreed_at = now() where id = v.id;
    perform app.add_mou_event(v.id, 'The Principal agreed to the text');
  else
    v_note := app.clean_text(p ->> 'note', 'What to change', 5, 600);
    update public.mous set status = 'changes', change_request = v_note where id = v.id;
    perform app.add_mou_event(v.id, 'The Principal asked for a change: ' || v_note);
  end if;
  perform app.write_audit_log(v.school_id, case when v_agree is true then 'mou.agreed' else 'mou.change_requested' end, 'mous', v.id, null, null);
  perform app.notify_internal('ops', v.school_id, 'mou_answered', v_name || case when v_agree is true then ' agreed to the MOU' else ' asked for a change to the MOU' end, '/admin/mous/' || v.school_id);
  return case when v_agree is true then 'Thank you. Now print, sign and upload the MOU.' else 'Your request is sent to FTSI.' end;
end;
$$;

-- -----------------------------------------------------------------------------
-- Signed copies. The browser uploads to the private bucket `mou`, then names the file here.
-- Path: <school id>/<MOU id>/<random name>.pdf
-- -----------------------------------------------------------------------------
create or replace function app.may_store_mou_file(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mous m
    where m.status = 'agreed'
      and p_path ~ ('^' || m.school_id || '/' || m.id || '/[0-9a-f-]{36}\.pdf$')
      and (app.has_internal_role(array['admin', 'ops']) or app.has_school_role(m.school_id, array['principal']))
  );
$$;
create or replace function app.may_read_mou_file(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mou_files f
    where f.path = p_path
      and (app.has_internal_role(array['admin', 'programme', 'ops']) or app.has_school_role(f.school_id, array['principal']))
  );
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mou', 'mou', false, 10485760, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy mou_store on storage.objects for insert to authenticated with check (bucket_id = 'mou' and app.may_store_mou_file(name));
-- An upload reads its own new row back, before the copy is named in mou_files.
create policy mou_read on storage.objects for select to authenticated using (bucket_id = 'mou' and (app.may_read_mou_file(name) or app.may_store_mou_file(name)));
-- No update or delete policy: a stored copy cannot be replaced or removed from the app.

create or replace function app.cmd_file_mou(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.mous := app.lock_mou(p ->> 'id');
  v_role text := app.act(p, v.school_id, array['principal', 'admin', 'ops'], array['onboarding', 'active']);
  v_kind text := p ->> 'kind';
  v_path text := p ->> 'path';
  v_size bigint;
  v_signed date;
  v_name text := (select name from public.schools where id = v.school_id);
begin
  if v.status <> 'agreed' then
    perform app.block('A signed copy can be added after the Principal agrees to the text.');
  end if;
  if v_kind is distinct from 'final' and v_kind is distinct from 'school_copy' or (v_kind = 'final' and v_role = 'principal') then
    raise exception 'FORBIDDEN: Not permitted' using errcode = '42501';
  end if;
  select coalesce((metadata ->> 'size')::bigint, 1) into v_size from storage.objects where bucket_id = 'mou' and name = v_path;
  if v_size is null or not app.may_store_mou_file(v_path) then
    perform app.block('The file did not arrive. Choose it again.');
  end if;
  if v_kind = 'final' then
    v_signed := app.check_date(p ->> 'signedOn', 'Signing date');
    if v_signed > app.today() or v_signed < v.agreed_at::date - 1 then
      perform app.block('The signing date must be between the day the Principal agreed and today.');
    end if;
  end if;
  insert into public.mou_files (school_id, mou_id, kind, path, name, size_bytes, created_by)
  values (v.school_id, v.id, v_kind, v_path, app.clean_text(p ->> 'name', 'File name', 1, 200), v_size, (select auth.uid()));

  if v_kind = 'school_copy' then
    perform app.add_mou_event(v.id, 'The school uploaded its signed copy');
    perform app.write_audit_log(v.school_id, 'mou.school_copy_added', 'mous', v.id, null, null);
    perform app.notify_internal('ops', v.school_id, 'mou_school_signed', v_name || ' uploaded its signed MOU', '/admin/mous/' || v.school_id);
    return 'Your signed copy is uploaded. FTSI signs next.';
  end if;
  perform app.add_mou_event(v.id, 'Signed by both sides on ' || app.say_date(v_signed));
  update public.mous set status = 'signed', signed_on = v_signed where id = v.id;
  perform app.complete_item(v.school_id, 'agreement_signed');
  perform app.write_audit_log(v.school_id, 'mou.signed', 'mous', v.id, null, jsonb_build_object('signed_on', v_signed, 'version', v.version));
  perform app.notify_school_role(v.school_id, 'principal', 'mou_signed', 'The signed MOU is ready to download', '/school/' || v.school_id || '/mou');
  perform app.notify_school_role(v.school_id, 'coordinator', 'mou_signed', 'The MOU is signed', '/school/' || v.school_id);
  return 'The MOU is signed and stored.';
end;
$$;

create or replace function app.cmd_cancel_mou(p jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app.act_office(p, array['admin', 'ops']);
  v public.mous := app.lock_mou(p ->> 'id');
  v_reason text := app.clean_text(p ->> 'reason', 'Reason', 5, 300);
begin
  if v.status in ('signed', 'cancelled') then
    perform app.block('This MOU is closed and cannot be changed.');
  end if;
  perform app.add_mou_event(v.id, 'Cancelled: ' || v_reason);
  update public.mous set status = 'cancelled' where id = v.id;
  perform app.write_audit_log(v.school_id, 'mou.cancelled', 'mous', v.id, null, jsonb_build_object('reason', v_reason));
  if v.status <> 'draft' then
    perform app.notify_school_role(v.school_id, 'principal', 'mou_cancelled', 'FTSI cancelled the MOU. A new one will follow.', '/school/' || v.school_id || '/mou');
  end if;
  return 'MOU cancelled.';
end;
$$;

-- The signed MOU completes its setup item, so nobody ticks it by hand any more.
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
  if v.key not in ('launch_date_set', 'policy_acknowledged') then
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

-- -----------------------------------------------------------------------------
-- A first draft of the wording. It is NOT legal advice and NOT approved: the parts in square
-- brackets are for Merapath to decide. src/lib/workspace/mou.ts holds the same text.
-- -----------------------------------------------------------------------------
insert into public.mou_templates (version, body) values (1, $mou$# Memorandum of Understanding

MOU number {{mou_number}}

This Memorandum of Understanding is between Merapath Education Limited ("Merapath"), which runs the Future Tech School Initiative ("FTSI"), and {{school_name}}, {{school_address}} ("the School").

## 1. Purpose

Merapath and the School will work together to help the School become a future-ready school through FTSI. The School owns and leads its own change. Merapath gives the framework, training, mentoring, coordination and review that support it.

## 2. Period

This MOU starts on {{start_date}} and ends on {{end_date}}. Both sides may renew it in writing.

## 3. Services

Merapath will support the School in these areas:

{{services}}

## 4. What the School does

- Names an FTSI Coordinator and a lead for each pillar.
- Takes part in the readiness audit and agrees a year plan.
- Arranges people, rooms, devices and time for the planned activities.
- Files activity reports and keeps evidence on time.
- Gets written consent from parents or guardians where it is needed.

## 5. What Merapath does

- Assigns one named FTSI Mentor to the School.
- Gives plans, templates and guidance for each pillar.
- Runs the named trainings, audits and sessions in the year plan.
- Reviews reports and evidence and prepares quarterly scorecards with the School.

## 6. Commercial terms

{{commercial_terms}}

## 7. Student privacy

The School enters only totals and links in the FTSI platform. It does not enter student names, contact details or photographs. Student photographs and work stay in the School's own storage.

## 8. Confidentiality

Each side keeps the other side's private information confidential and uses it only for FTSI.

[Merapath to add: how long confidentiality lasts, and who owns the training material.]

## 9. Ending this MOU early

[Merapath to add: notice period, and what happens to fees and records.]

## 10. Disagreements

Both sides will first try to settle a disagreement by talking to each other.

[Merapath to add: governing law and place of jurisdiction.]

## 11. Signatures

For Merapath Education Limited: {{ftsi_signatory}}

For {{school_name}}: {{school_signatory}}
$mou$);

revoke execute on all functions in schema app from public;
grant execute on function app.may_store_mou_file(text) to authenticated, service_role;
grant execute on function app.may_read_mou_file(text) to authenticated, service_role;
