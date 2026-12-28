-- =============================================================================
-- FTSI OS Migration 0005: Public RPC wrappers for authenticated mutations
-- Keeps private RLS helper & audit functions hidden inside schema `app`, while
-- allowing the Next.js server actions to call protected transitions via
-- supabase.rpc('<name>', ...) on a default Supabase cloud project without
-- manually exposing the private `app` schema in PostgREST.
-- =============================================================================

create or replace function public.rpc_create_school(
  p_id uuid,
  p_name text,
  p_board text,
  p_city text,
  p_state text,
  p_address text default null,
  p_udise_code text default null,
  p_registered_on date default current_date
)
returns public.schools
language sql
security invoker
set search_path = ''
as $$
  select app.create_school(p_id, p_name, p_board, p_city, p_state, p_address, p_udise_code, p_registered_on);
$$;

create or replace function public.rpc_activate_school(p_school_id uuid)
returns public.schools
language sql
security invoker
set search_path = ''
as $$
  select app.activate_school(p_school_id);
$$;

create or replace function public.rpc_update_my_profile(
  p_full_name text,
  p_phone text default null,
  p_digest_enabled boolean default true
)
returns public.profiles
language sql
security invoker
set search_path = ''
as $$
  select app.update_my_profile(p_full_name, p_phone, p_digest_enabled);
$$;

create or replace function public.rpc_mark_notification_read(p_notification_id uuid)
returns public.notifications
language sql
security invoker
set search_path = ''
as $$
  select app.mark_notification_read(p_notification_id);
$$;

create or replace function public.rpc_end_school_membership(
  p_membership_id uuid,
  p_ends_on date default current_date
)
returns public.school_memberships
language sql
security invoker
set search_path = ''
as $$
  select app.end_school_membership(p_membership_id, p_ends_on);
$$;

create or replace function public.rpc_grant_support_access(
  p_school_id uuid,
  p_user_id uuid,
  p_reason text,
  p_hours int default 4
)
returns public.support_grants
language sql
security invoker
set search_path = ''
as $$
  select app.grant_support_access(p_school_id, p_user_id, p_reason, p_hours);
$$;

revoke all on function public.rpc_create_school(uuid, text, text, text, text, text, text, date) from public, anon;
revoke all on function public.rpc_activate_school(uuid) from public, anon;
revoke all on function public.rpc_update_my_profile(text, text, boolean) from public, anon;
revoke all on function public.rpc_mark_notification_read(uuid) from public, anon;
revoke all on function public.rpc_end_school_membership(uuid, date) from public, anon;
revoke all on function public.rpc_grant_support_access(uuid, uuid, text, int) from public, anon;

grant execute on function public.rpc_create_school(uuid, text, text, text, text, text, text, date) to authenticated;
grant execute on function public.rpc_activate_school(uuid) to authenticated;
grant execute on function public.rpc_update_my_profile(text, text, boolean) to authenticated;
grant execute on function public.rpc_mark_notification_read(uuid) to authenticated;
grant execute on function public.rpc_end_school_membership(uuid, date) to authenticated;
grant execute on function public.rpc_grant_support_access(uuid, uuid, text, int) to authenticated;
