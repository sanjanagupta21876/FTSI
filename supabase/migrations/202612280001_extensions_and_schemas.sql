-- =============================================================================
-- FTSI OS Migration 0001: Extensions, private app schema, and shared helpers
-- Blueprint Section 2.2, 5.8, 6.2, 7.4
-- =============================================================================

create extension if not exists pgcrypto;

-- Private schema for RLS helpers and protected workflow transition functions.
-- Nothing in `app` is exposed directly via PostgREST unless explicitly granted.
create schema if not exists app;

-- Standard updated_at trigger function
create or replace function app.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Append-only enforcement for public.audit_log
create or replace function app.prevent_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Table %.% is append-only; % is not allowed', tg_table_schema, tg_table_name, tg_op
    using errcode = '42501';
end;
$$;

-- Keep internal helper usage tightly scoped
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;
