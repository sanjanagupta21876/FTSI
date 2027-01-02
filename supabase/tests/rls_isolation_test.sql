-- =============================================================================
-- FTSI OS pgTAP: cross-school isolation, roles and the live workflow functions
-- Two schools, two mentors and one person per role, all fictional.
-- Run with: npx supabase test db   (local Supabase, everything is rolled back)
-- =============================================================================

begin;
create extension if not exists pgtap with schema extensions;
select plan(77);

-- ----------------------------------------------------------------- structure
select is(
  (select count(*)::int from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'),
  58, 'public schema contains the 45 Release 1 tables, and the thirteen added since');
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and rowsecurity = false),
  0, 'every public table has Row Level Security enabled');
select has_trigger('public', 'audit_log', 'trg_audit_log_immutable', 'audit_log is append-only');
select has_trigger('public', 'pillar_leads', 'trg_pillar_leads_max_two', 'pillar_leads enforces two pillars per person');
select is((select count(*)::int from public.pillars), 6, 'six FTSI pillars are seeded');
select is(
  (select count(*)::int from information_schema.table_privileges
   where table_schema = 'public' and grantee in ('anon', 'authenticated') and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')
     and table_name in (select tablename from pg_tables where schemaname = 'public')),
  0, 'no table accepts a direct write from the browser');
select is(
  (select count(*)::int from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'v') and has_table_privilege('anon', oid, 'SELECT')),
  0, 'a visitor who is not signed in can read no table or view');
select is(
  (select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname like 'rpc\_%' and has_function_privilege('anon', oid, 'EXECUTE')
     and proname not in ('rpc_submit_registration', 'rpc_public_video_url', 'rpc_read_invitation', 'rpc_registration_status', 'rpc_answer_registration')),
  0, 'a visitor who is not signed in can call only the registration form and its status, the video link and the invitation check');
select is(
  (select count(*)::int from pg_proc where pronamespace = 'app'::regnamespace
   and proname in ('write_audit_log', 'write_session', 'notify', 'notify_internal', 'notify_school_role', 'sync_onboarding', 'recount_students', 'require_team_editor', 'require_staff', 'current_session')
   and has_function_privilege('authenticated', oid, 'EXECUTE')),
  0, 'internal helpers cannot be called directly');

-- --------------------------------------------------------------------- people
create schema tests;
create table tests.people (key text primary key, id uuid not null default gen_random_uuid());
insert into tests.people (key) values
  ('admin'), ('programme'), ('ops'), ('mentor_a'), ('mentor_b'),
  ('principal_a'), ('coordinator_a'), ('lead_a'), ('teacher_a'), ('principal_b'), ('coordinator_b');
create table tests.schools (key text primary key, id uuid not null default gen_random_uuid());
insert into tests.schools (key) values ('a'), ('b');

create function tests.who(p text) returns uuid language sql stable as $$ select id from tests.people where key = p $$;
create function tests.school(p text) returns uuid language sql stable as $$ select id from tests.schools where key = p $$;
create function tests.login(p text, p_aal text default 'aal2') returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', tests.who(p), 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
-- Rows of one school that the signed-in person can see, over every table with a school_id.
-- Notifications belong to a person, not a school, so they are left out.
create function tests.visible(p_school uuid) returns bigint language plpgsql as $$
declare t text; n bigint; total bigint := 0;
begin
  for t in select table_name from information_schema.columns where table_schema = 'public' and column_name = 'school_id' and table_name <> 'notifications' loop
    execute format('select count(*) from public.%I where school_id = $1', t) into n using p_school;
    total := total + n;
  end loop;
  return total;
end $$;
grant usage on schema tests to authenticated;
grant select on all tables in schema tests to authenticated;

insert into auth.users (id, email) select id, key || '@isolation-test.example' from tests.people;
insert into public.profiles (id, full_name, email) select id, 'Test ' || key, key || '@isolation-test.example' from tests.people;
insert into public.internal_roles (user_id, role)
select id, case when key like 'mentor%' then 'mentor' else key end from tests.people where key in ('admin', 'programme', 'ops', 'mentor_a', 'mentor_b');

set local role authenticated;

-- ------------------------------------------------------ registering a school
select tests.login('ops', 'aal1');
select throws_ok($$ select public.rpc_register_school(tests.school('a'), 'Test School A', 'CBSE', 'Testpur', 'Teststate', 'TEST-ISO-A', 12) $$,
  '42501', null, 'Operations without two-step sign-in cannot register a school');
select tests.login('programme');
select throws_ok($$ select public.rpc_register_school(tests.school('a'), 'Test School A', 'CBSE', 'Testpur', 'Teststate', 'TEST-ISO-A', 12) $$,
  '42501', null, 'the Programme Director cannot register a school');
select tests.login('ops');
select lives_ok($$ select public.rpc_register_school(tests.school('a'), 'Test School A', 'CBSE', 'Testpur', 'Teststate', 'TEST-ISO-A', 12) $$, 'Operations registers school A');
select lives_ok($$ select public.rpc_register_school(tests.school('b'), 'Test School B', 'ICSE', 'Testpur', 'Teststate', 'TEST-ISO-B', 9) $$, 'Operations registers school B');
select lives_ok($$ select public.rpc_register_school(tests.school('a'), 'Test School A', 'CBSE', 'Testpur', 'Teststate', 'TEST-ISO-A', 12) $$, 'sending the same registration twice is safe');
select is((select count(*)::int from public.academic_sessions where school_id = tests.school('a')), 1, 'registering opens exactly one session');
select throws_ok($$ select public.rpc_register_school(gen_random_uuid(), 'Copy School', 'CBSE', 'Testpur', 'Teststate', 'test-iso-a', 1) $$,
  '23505', null, 'a school code can be used once, whatever its letter case');
select throws_ok($$ select public.rpc_update_school(tests.school('a'), 'Call 9876543210', 'CBSE', 'Testpur', 'Teststate', 12) $$,
  '22023', null, 'a phone number in a text field is refused');
select is((select status from public.onboarding_items where school_id = tests.school('a') and key = 'session_opened'), 'completed', 'the session setup item completes by itself');
select throws_ok($$ select public.rpc_set_onboarding_item((select id from public.onboarding_items where school_id = tests.school('a') and key = 'mentor_assigned'), true) $$,
  '23514', null, 'an item the system verifies cannot be ticked by hand');
select lives_ok($$ select public.rpc_set_academic_session(tests.school('a'), extract(year from now() at time zone 'Asia/Kolkata' - interval '3 months')::int + 1) $$, 'Operations moves school A to the next session');
select throws_ok($$ select public.rpc_set_academic_session(tests.school('a'), 2001) $$, '22023', null, 'an old session is refused');
select lives_ok($$ select public.rpc_set_academic_session(tests.school('a'), extract(year from now() at time zone 'Asia/Kolkata' - interval '3 months')::int) $$, 'and back to this session');

reset role;
insert into public.school_memberships (school_id, user_id, role)
select tests.school(right(key, 1)), id, case when key = 'lead_a' then 'pillar_lead' else split_part(key, '_', 1) end
from tests.people where key ~ '^(principal|coordinator|lead|teacher)_';
set local role authenticated;

-- ------------------------------------------------------------ team, school A
select tests.login('coordinator_a', 'aal1');
select is((select status from public.onboarding_items where school_id = tests.school('a') and key = 'coordinator_assigned'), 'completed', 'the Coordinator setup item completes by itself');
select lives_ok($$ select public.rpc_add_class_section(tests.school('a'), 6, 'a', 20, 18) $$, 'the Coordinator adds a class');
select lives_ok($$ select public.rpc_add_class_section(tests.school('a'), 7, 'B', 15, 17) $$, 'and another');
select is((select student_count from public.academic_sessions where school_id = tests.school('a')), 70, 'the student total follows the classes');
select throws_ok($$ select public.rpc_add_class_section(tests.school('a'), 6, 'A', 1, 1) $$, '23505', null, 'the same class cannot be added twice');
select throws_ok($$ select public.rpc_add_class_section(tests.school('a'), 6, 'C', -1, 1) $$, '22023', null, 'a negative count is refused');
select lives_ok($$ select public.rpc_remove_class_section(tests.school('a'), (select id from public.class_sections where grade = 7)) $$, 'the Coordinator removes a class');
select is((select student_count from public.academic_sessions where school_id = tests.school('a')), 38, 'and the total follows again');
select lives_ok($$ select public.rpc_set_pillar_lead(tests.school('a'), 1, tests.who('lead_a')) $$, 'the Coordinator sets a pillar lead');
select lives_ok($$ select public.rpc_set_pillar_lead(tests.school('a'), 2, tests.who('lead_a')) $$, 'the same person leads a second pillar');
select throws_ok($$ select public.rpc_set_pillar_lead(tests.school('a'), 3, tests.who('lead_a')) $$, '23514', null, 'but not a third');
select throws_ok($$ select public.rpc_set_pillar_lead(tests.school('a'), 3, tests.who('coordinator_b')) $$, '22023', null, 'a person from another school cannot lead a pillar');
select lives_ok($$ select public.rpc_set_pillar_lead(tests.school('a'), 2, null) $$, 'a pillar lead can be removed');
select lives_ok($$ select public.rpc_save_club(tests.school('a'), null, 'Robotics Club', tests.who('teacher_a'), 'Friday') $$, 'the Coordinator adds a club');
select lives_ok($$ select public.rpc_save_club(tests.school('a'), (select id from public.club_chapters), 'Coding Club', tests.who('teacher_a'), 'Monday') $$, 'and edits it');
select is((select name || ' ' || meeting_day from public.club_chapters), 'Coding Club Monday', 'the edit is saved on the same club');
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select public.rpc_add_class_section(tests.school('a'), 8, 'A', 1, 1) $$, '42501', null, 'a Teacher cannot add a class');
select throws_ok($$ select public.rpc_set_pillar_lead(tests.school('a'), 3, tests.who('teacher_a')) $$, '42501', null, 'a Teacher cannot set a pillar lead');

-- ------------------------------------------------------------ team, school B
select tests.login('coordinator_b', 'aal1');
select lives_ok($$ select public.rpc_add_class_section(tests.school('b'), 9, 'A', 11, 12) $$, 'school B adds a class');
select lives_ok($$ select public.rpc_set_pillar_lead(tests.school('b'), 1, tests.who('coordinator_b')) $$, 'school B sets a pillar lead');
select lives_ok($$ select public.rpc_save_club(tests.school('b'), null, 'Science Club', tests.who('principal_b'), 'Friday') $$, 'school B adds a club');
select cmp_ok(tests.visible(tests.school('b')), '>', 12::bigint, 'school B sees its own records');

-- ------------------------------------------------------ school A against school B
-- Ids school B owns, as someone who learned them would have them.
reset role;
create table tests.b_ids as select
  (select id from public.class_sections where school_id = tests.school('b')) as class_id,
  (select id from public.club_chapters where school_id = tests.school('b')) as club_id,
  (select id from public.onboarding_items where school_id = tests.school('b') and key = 'agreement_signed') as item_id;
grant select on tests.b_ids to authenticated;
create table tests.b_before as select (select md5(string_agg(c::text, '' order by c.id)) from public.class_sections c where school_id = tests.school('b')) as classes,
  (select md5(string_agg(c::text, '' order by c.id)) from public.club_chapters c where school_id = tests.school('b')) as clubs,
  (select md5(s::text) from public.schools s where id = tests.school('b')) as school;
set local role authenticated;
select tests.login('coordinator_a', 'aal1');
select is(tests.visible(tests.school('b')), 0::bigint, 'the Coordinator of A sees no school B row in any table');
select is((select count(*)::int from public.schools), 1, 'and sees one school, their own');
select is((select count(*)::int from public.school_stage_facts), 1, 'and the stage of one school, their own');
select is((select count(*)::int from public.profiles where id in (tests.who('coordinator_b'), tests.who('principal_b'))), 0, 'and no person from school B');
select throws_ok($$ select public.rpc_add_class_section(tests.school('b'), 10, 'A', 1, 1) $$, '42501', null, 'A cannot add a class to B');
select throws_ok($$ select public.rpc_remove_class_section(tests.school('b'), (select class_id from tests.b_ids)) $$, '42501', null, 'A cannot remove a class of B');
select throws_ok($$ select public.rpc_remove_class_section(tests.school('a'), (select class_id from tests.b_ids)) $$, 'P0002', null, 'nor by naming its own school with the class of B');
select throws_ok($$ select public.rpc_save_club(tests.school('a'), (select club_id from tests.b_ids), 'Taken Club', tests.who('teacher_a'), 'Friday') $$, 'P0002', null, 'A cannot edit a club of B');
select throws_ok($$ select public.rpc_set_pillar_lead(tests.school('b'), 1, tests.who('teacher_a')) $$, '42501', null, 'A cannot set a pillar lead in B');
select throws_ok($$ select public.rpc_update_school(tests.school('b'), 'Taken School', 'CBSE', 'Testpur', 'Teststate', 1) $$, '42501', null, 'A cannot rename B');
select throws_ok($$ select public.rpc_set_onboarding_item((select item_id from tests.b_ids), true) $$, '42501', null, 'A cannot tick a setup item of B');
select throws_ok($$ update public.schools set name = 'Taken School' $$, '42501', null, 'a direct table update is refused');
select throws_ok($$ insert into public.class_sections (school_id, session_id, grade, section) values (tests.school('b'), gen_random_uuid(), 1, 'A') $$, '42501', null, 'a direct table insert is refused');
reset role;
select ok(
  (select md5(string_agg(c::text, '' order by c.id)) from public.class_sections c where school_id = tests.school('b')) = b.classes
  and (select md5(string_agg(c::text, '' order by c.id)) from public.club_chapters c where school_id = tests.school('b')) = b.clubs
  and (select md5(s::text) from public.schools s where id = tests.school('b')) = b.school, 'school B is exactly as it was')
from tests.b_before b;
set local role authenticated;

-- -------------------------------------------------------------------- mentors
select tests.login('mentor_a');
select is(tests.visible(tests.school('a')), 0::bigint, 'a mentor sees nothing before an assignment');
select tests.login('ops');
select lives_ok($$ select public.rpc_propose_mentor(tests.school('a'), tests.who('mentor_a'), (now() at time zone 'Asia/Kolkata')::date, 'First mentor') $$, 'Operations proposes a mentor');
select throws_ok($$ select public.rpc_propose_mentor(tests.school('a'), tests.who('mentor_b'), (now() at time zone 'Asia/Kolkata')::date) $$, '23514', null, 'one proposal at a time');
select throws_ok($$ select public.rpc_decide_mentor((select id from public.mentor_assignments where status = 'proposed'), true) $$, '42501', null, 'Operations cannot approve its own proposal');
select tests.login('programme');
select lives_ok($$ select public.rpc_decide_mentor((select id from public.mentor_assignments where status = 'proposed'), true) $$, 'the Programme Director approves');
select tests.login('mentor_a');
select cmp_ok(tests.visible(tests.school('a')), '>', 0::bigint, 'the mentor now sees school A');
select is(tests.visible(tests.school('b')), 0::bigint, 'and still nothing of school B');
select tests.login('mentor_a', 'aal1');
select is(tests.visible(tests.school('a')), 0::bigint, 'and nothing at all without two-step sign-in');

-- A change agreed for next week: the first mentor stays until the day before.
select tests.login('ops');
select public.rpc_propose_mentor(tests.school('a'), tests.who('mentor_b'), (now() at time zone 'Asia/Kolkata')::date + 7, 'Handover');
select tests.login('programme');
select lives_ok($$ select public.rpc_decide_mentor((select id from public.mentor_assignments where status = 'proposed'), true) $$, 'a change can be approved for a later date');
select tests.login('mentor_a');
select cmp_ok(tests.visible(tests.school('a')), '>', 0::bigint, 'the current mentor keeps access until then');
select tests.login('mentor_b');
select is((select count(*)::int from public.schools), 0, 'and the next mentor has no access yet');

-- ------------------------------------------------- activating, settings, pausing
select tests.login('ops');
select throws_ok($$ select public.rpc_activate_school(tests.school('a')) $$, '23514', 'RULE_BLOCKED: 2 mandatory setup items are still open.', 'a school with open setup items cannot be activated');
select throws_ok($$ select public.rpc_set_onboarding_item(id, true) from public.onboarding_items where school_id = tests.school('a') and key = 'agreement_signed' $$, '23514', null, 'nobody ticks the agreement by hand');
select public.rpc_set_onboarding_item(id, true) from public.onboarding_items where school_id = tests.school('a') and key = 'launch_date_set';
reset role;
update public.onboarding_items set status = 'completed' where school_id = tests.school('a') and key = 'agreement_signed';
set local role authenticated;
select lives_ok($$ select public.rpc_activate_school(tests.school('a')) $$, 'and can be once they are done');
select throws_ok($$ select public.rpc_set_school_status(tests.school('a'), 'paused', '') $$, '22023', null, 'pausing needs a reason');
select tests.login('teacher_a', 'aal1');
select is((select count(*)::int from public.settings), 0, 'a Teacher cannot read the settings table');
select is(public.rpc_get_shared_settings() #>> '{programme_version,current}', '2026.2', 'but can read the toolkit version');
select tests.login('ops');
select lives_ok($$ select public.rpc_set_school_status(tests.school('a'), 'paused', 'Building repairs') $$, 'Operations pauses the school');
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select public.rpc_add_class_section(tests.school('a'), 11, 'A', 1, 1) $$, '23514', null, 'a paused school is read-only');

reset role;
select * from finish();
rollback;
