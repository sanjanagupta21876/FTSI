-- =============================================================================
-- FTSI OS pgTAP: school self-registration
-- Run with: npx supabase test db   (local Supabase, everything is rolled back)
-- =============================================================================

begin;
create extension if not exists pgtap with schema extensions;
select plan(61);

create schema tests;
create table tests.people (key text primary key, id uuid not null default gen_random_uuid());
insert into tests.people (key) values ('admin'), ('programme'), ('ops');
create function tests.who(p text) returns uuid language sql stable as $$ select id from tests.people where key = p $$;
create function tests.login(p text, p_aal text default 'aal2') returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', tests.who(p), 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
-- A day about p days from now that is not a Sunday.
create function tests.day(p int) returns date language sql stable as $$
  select d + case when extract(dow from d) = 0 then 1 else 0 end from (select (now() at time zone 'Asia/Kolkata')::date + p as d) x;
$$;
-- A valid form. p changes single answers.
create function tests.profile(p jsonb default '{}') returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'address', '12 Station Road', 'pinCode', '411001', 'website', '', 'schoolEmail', 'office@valley-test.example', 'schoolPhone', '020 0000 0000', 'category', 'private',
    'affiliationNo', '', 'medium', 'English', 'establishedYear', null, 'nonTeachingCount', 12, 'sectionCount', 14,
    'studentGroups', jsonb_build_object('middle', 300, 'secondary', 200, 'senior', 140), 'computerLabs', 1, 'scienceLabs', 3, 'smartClassrooms', 6,
    'internet', 'some', 'innovationLab', 'atl', 'digitalTools', '', 'otherFacilities', '', 'initiatives', jsonb_build_array('ai', 'stem'),
    'pillars', jsonb_build_array(1, 2), 'topPillar', 2, 'expectations', '', 'improve', 'Teacher training',
    'survey', jsonb_build_object('digital', 'partly', 'teachers', 'no', 'students', 'no', 'labs', 'yes', 'cyber', 'partly', 'leadership', 'yes', 'partners', 'no')
  ) || p;
$$;
create function tests.form(p jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object(
    'school_name', 'Test Valley School', 'board', 'CBSE', 'city', 'Testpur', 'state', 'Teststate', 'udise_code', '99010100101',
    'lowest_class', 6, 'highest_class', 12, 'student_count', 640, 'teacher_count', 32,
    'principal_name', 'Test Principal', 'principal_email', 'principal@valley-test.example',
    'coordinator_name', 'Test Coordinator', 'coordinator_email', 'Office@Valley-Test.example', 'coordinator_phone', '+91 90000 00000',
    'principal_agrees', true, 'audit_date_1', tests.day(7), 'audit_date_2', tests.day(14), 'note', 'After 11 am please', 'profile', tests.profile()
  ) || p;
$$;
grant usage on schema tests to anon, authenticated;
grant select on tests.people to authenticated;
insert into auth.users (id, email) select id, key || '@registration-test.example' from tests.people;
insert into public.profiles (id, full_name, email) select id, 'Test ' || key, key || '@registration-test.example' from tests.people;
insert into public.internal_roles (user_id, role) select id, key from tests.people;

-- ------------------------------------------------------------------ a visitor
set local role anon;
select is(public.rpc_submit_registration('a1b2c3d4-0000-4000-8000-000000000001', tests.form()), 'FTSI-A1B2C3D4', 'a visitor registers and gets a reference');
select is(public.rpc_submit_registration('a1b2c3d4-0000-4000-8000-000000000001', tests.form()), 'FTSI-A1B2C3D4', 'sending the same form again gives the same reference');
select throws_ok($$ select * from public.registration_requests $$, '42501', null, 'a visitor cannot read requests');
select throws_ok($$ insert into public.registration_requests (id) values (gen_random_uuid()) $$, '42501', null, 'or write to the table');
select throws_ok($$ select public.rpc_approve_registration('a1b2c3d4-0000-4000-8000-000000000001') $$, '42501', null, 'or approve');
select throws_ok($$ select app.submit_registration(gen_random_uuid(), tests.form()) $$, '42501', null, 'or reach the private functions');
select throws_ok(format('select public.rpc_submit_registration(gen_random_uuid(), tests.form(%L))', bad), '22023', null, 'refused: ' || why)
from (values
  ('{"school_name": ""}', 'no school name'),
  ('{"udise_code": "123"}', 'a short UDISE code'),
  ('{"lowest_class": 11, "highest_class": 6}', 'classes the wrong way round'),
  ('{"student_count": -4}', 'a negative count'),
  ('{"student_count": 0}', 'no students'),
  ('{"teacher_count": "many"}', 'a word instead of a number'),
  ('{"coordinator_email": "office"}', 'an invalid email address'),
  ('{"coordinator_phone": "12345"}', 'a short phone number'),
  ('{"principal_agrees": false}', 'no agreement from the Principal'),
  ('{"audit_date_1": "2020-01-06"}', 'a date in the past'),
  ('{"audit_date_1": "2027-02-31"}', 'a date that does not exist'),
  ('{"note": "Call 9876543210"}', 'a phone number in the note')
) as x(bad, why);
select throws_ok($$ select public.rpc_submit_registration(gen_random_uuid(), tests.form(jsonb_build_object('audit_date_2', tests.day(7)))) $$, '22023', null, 'refused: the same date twice');
select throws_ok(format('select public.rpc_submit_registration(gen_random_uuid(), tests.form(jsonb_build_object(''profile'', tests.profile(%L))))', bad), '22023', null, 'refused: ' || why)
from (values
  ('{"pinCode": "0123"}', 'a wrong PIN code'),
  ('{"website": "javascript:alert(1)"}', 'an unsafe website'),
  ('{"category": "palace"}', 'an unknown school category'),
  ('{"studentGroups": {"middle": 600, "senior": 100}}', 'groups larger than the school'),
  ('{"pillars": []}', 'no pillar'),
  ('{"topPillar": 5}', 'a first pillar that was not chosen'),
  ('{"survey": {"digital": "yes"}}', 'an unfinished survey'),
  ('{"computerLabs": -1}', 'a negative number of labs')
) as x(bad, why);
select lives_ok($$ select public.rpc_submit_registration('a1b2c3d5-0000-4000-8000-000000000002', tests.form('{"udise_code": ""}')) $$, 'the UDISE code is optional');
select lives_ok($$ select public.rpc_submit_registration('a1b2c3d6-0000-4000-8000-000000000003', tests.form('{"udise_code": "", "school_name": "Test Hill School"}')) $$, 'a third request from one address is accepted');
select throws_ok($$ select public.rpc_submit_registration(gen_random_uuid(), tests.form()) $$, '23514', null, 'a fourth on the same day is not');

-- ----------------------------------------------------------- the FTSI office
set local role authenticated;
select tests.login('programme');
select is((select count(*)::int from public.registration_requests), 0, 'the Programme Director cannot read requests');
select throws_ok($$ select public.rpc_approve_registration('a1b2c3d4-0000-4000-8000-000000000001') $$, '42501', null, 'or approve them');
select tests.login('ops', 'aal1');
select is((select count(*)::int from public.registration_requests), 0, 'Operations needs two-step sign-in to read them');
select tests.login('ops');
select is((select count(*)::int from public.registration_requests), 3, 'Operations reads every request');
select is((select count(*)::int from public.notifications where event = 'registration_new'), 3, 'and was told about each one');
select lives_ok($$ select public.rpc_add_registration_note('a1b2c3d4-0000-4000-8000-000000000001', 'Spoke to the office') $$, 'Operations adds a note');
select lives_ok($$ select public.rpc_set_registration_status('a1b2c3d4-0000-4000-8000-000000000001', 'contacted') $$, 'and marks the school contacted');
select throws_ok($$ select public.rpc_set_registration_status('a1b2c3d6-0000-4000-8000-000000000003', 'declined', '') $$, '22023', null, 'declining needs a reason');
select lives_ok($$ select public.rpc_set_registration_status('a1b2c3d6-0000-4000-8000-000000000003', 'declined', 'Outside this year''s region') $$, 'Operations declines with a reason');
select throws_ok($$ select public.rpc_approve_registration('a1b2c3d6-0000-4000-8000-000000000003') $$, '23514', null, 'a declined request cannot be approved');

select lives_ok($$ select public.rpc_set_registration_status('a1b2c3d4-0000-4000-8000-000000000001', 'clarification', 'How many devices are in the lab?') $$, 'Operations asks the school a question');

-- ------------------------------------------------- the school follows its registration
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select is(public.rpc_registration_status('FTSI-A1B2C3D4', 'principal@valley-test.example') ->> 'question', 'How many devices are in the lab?', 'the school sees the question');
select is(public.rpc_registration_status(' ftsi-a1b2c3d4 ', 'OFFICE@valley-test.example') ->> 'status', 'clarification', 'with either work email address');
select is(public.rpc_registration_status('FTSI-A1B2C3D4', 'someone@else.example'), null, 'another address sees nothing');
select is(public.rpc_registration_status('FTSI-FFFFFFFF', 'principal@valley-test.example'), null, 'nor does a wrong reference');
select ok(not public.rpc_registration_status('FTSI-A1B2C3D6', 'principal@valley-test.example') ?| array['reason', 'decline_reason', 'notes'], 'the office''s own words stay in the office');
select throws_ok($$ select public.rpc_answer_registration('FTSI-A1B2C3D4', 'someone@else.example', 'Forty devices') $$, '23514', null, 'nobody else can answer');
select throws_ok($$ select public.rpc_answer_registration('FTSI-A1B2C3D5', 'principal@valley-test.example', 'Forty devices') $$, '23514', null, 'there is nothing to answer without a question');
select throws_ok($$ select public.rpc_answer_registration('FTSI-A1B2C3D4', 'principal@valley-test.example', 'Call 9876543210') $$, '22023', null, 'an answer holds no phone number');
select lives_ok($$ select public.rpc_answer_registration('FTSI-A1B2C3D4', 'principal@valley-test.example', 'Forty devices') $$, 'the school answers');
select throws_ok($$ select public.rpc_answer_registration('FTSI-A1B2C3D4', 'principal@valley-test.example', 'Fifty devices') $$, '23514', null, 'once');
select throws_ok($$ select app.find_registration('FTSI-A1B2C3D4', 'principal@valley-test.example') $$, '42501', null, 'the record itself stays closed');
reset role;
set local role authenticated;
select tests.login('ops');
select is((select count(*)::int from public.notifications where event = 'registration_answered'), 1, 'Operations is told');
select is((select array_agg(e ->> 'kind' order by n) from public.registration_requests, jsonb_array_elements(history) with ordinality as x(e, n) where reference = 'FTSI-A1B2C3D4'), array['contacted', 'question', 'answer'], 'every step is kept in order');

select is(public.rpc_approve_registration('a1b2c3d4-0000-4000-8000-000000000001'), public.rpc_approve_registration('a1b2c3d4-0000-4000-8000-000000000001'), 'approving twice gives the same school');
select results_eq(
  $$ select s.status, (select count(*)::int from public.onboarding_items where school_id = s.id), (select count(*)::int from public.academic_sessions where school_id = s.id)
     from public.schools s where s.name = 'Test Valley School' $$,
  $$ values ('onboarding', 8, 1) $$, 'there is one school, in onboarding, with its setup items and session');
select is((select profile ->> 'pinCode' || ' ' || (profile -> 'survey' ->> 'cyber') || ' ' || address from public.schools where name = 'Test Valley School'), '411001 partly 12 Station Road', 'the answers move to the school');
select is(public.rpc_registration_status('FTSI-A1B2C3D4', 'principal@valley-test.example') ->> 'isInvited', 'false', 'the school is not told of an invitation before it is sent');
select results_eq(
  $$ select role, email from public.invitations where sent_at is null and school_id = (select id from public.schools where name = 'Test Valley School') order by role $$,
  $$ values ('coordinator', 'office@valley-test.example'), ('principal', 'principal@valley-test.example') $$, 'two invitations are prepared and not sent');
select throws_ok($$ select public.rpc_approve_registration('a1b2c3d5-0000-4000-8000-000000000002') $$, '23514', null, 'the same name and city needs a confirmation');
select lives_ok($$ select public.rpc_approve_registration('a1b2c3d5-0000-4000-8000-000000000002', true) $$, 'and is accepted with one');

reset role;
select * from finish();
rollback;
