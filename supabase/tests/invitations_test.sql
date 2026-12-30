-- FTSI OS pgTAP: invitations, joining and the school's first setup.
begin;
\ir fixtures.psql
select plan(43);

insert into tests.people (key) values ('newcomer'), ('stranger');
insert into auth.users (id, email) select id, key || '@isolation-test.example' from tests.people where key in ('newcomer', 'stranger');
create function tests.token(p text) returns text language sql immutable as $$ select rpad(p, 43, 'x') $$;
create function tests.invite(p_role text, p_school text, p_email text, p_token text) returns uuid language sql as $$
  select public.rpc_create_invitation(p_role, tests.school(p_school), p_email || '@isolation-test.example', 'Test ' || p_email,
    encode(extensions.digest(tests.token(p_token), 'sha256'), 'hex'));
$$;
grant select on all tables in schema tests to authenticated;

set local role authenticated;

-- ------------------------------------------------------------- who may invite
select tests.login('coordinator_a', 'aal1');
select lives_ok($$ select tests.invite('teacher', 'a', 'newcomer', 'good') $$, 'the Coordinator invites a teacher');
select lives_ok($$ select tests.invite('pillar_lead', 'a', 'second', 'second') $$, 'and a pillar lead');
select throws_ok($$ select tests.invite('principal', 'a', 'boss', 't3') $$, '42501', null, 'a Coordinator cannot invite a Principal');
select throws_ok($$ select tests.invite('coordinator', 'a', 'boss', 't3') $$, '42501', null, 'nor another Coordinator');
select throws_ok($$ select tests.invite('ops', 'a', 'boss', 't3') $$, '42501', null, 'nor FTSI staff');
select throws_ok($$ select tests.invite('mentor', null, 'boss', 't3') $$, '42501', null, 'nor a mentor');
select throws_ok($$ select tests.invite('teacher', 'b', 'boss', 't3') $$, '42501', null, 'nor anyone to another school');
select throws_ok($$ select tests.invite('teacher', 'a', 'newcomer', 't3') $$, '23514', null, 'the same address is not invited twice for one role');
select throws_ok($$ select tests.invite('teacher', 'a', 'teacher_a', 't3') $$, '23514', null, 'nor someone who already has the role');
select throws_ok($$ select public.rpc_create_invitation('teacher', tests.school('a'), 'x@isolation-test.example', 'Test Person', 'not-a-hash') $$, '22023', null, 'only a hash is accepted');
select is((select count(*)::int from public.invitations where token_hash = tests.token('good')), 0, 'the link itself is never stored');
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.invite('teacher', 'a', 'boss', 't3') $$, '42501', null, 'a teacher cannot invite');
select tests.login('mentor_a');
select throws_ok($$ select tests.invite('teacher', 'a', 'boss', 't3') $$, '42501', null, 'a mentor cannot invite');
select tests.login('ops', 'aal1');
select throws_ok($$ select tests.invite('mentor', null, 'boss', 't3') $$, '42501', null, 'Operations without two-step sign-in cannot invite');
select tests.login('ops');
select lives_ok($$ select tests.invite('mentor', null, 'stranger', 'mentor') $$, 'Operations invites a mentor');
select throws_ok($$ select tests.invite('admin', null, 'boss', 't3') $$, '42501', null, 'Operations cannot invite an administrator');
select throws_ok($$ select tests.invite('principal', 'a', 'boss', 't3') $$, '23514', null, 'a school has one Principal');

-- ------------------------------------------------------------------- the link
reset role;
set local role anon;
select is(public.rpc_read_invitation(tests.token('good')) ->> 'state', 'open', 'a visitor with the link can open it');
select is(public.rpc_read_invitation(tests.token('good')) ->> 'schoolName', 'Test School A', 'and sees the school');
select is(public.rpc_read_invitation(tests.token('goof')) ->> 'state', 'unknown', 'a changed link is refused');
select is(public.rpc_read_invitation(tests.token('goof')) ->> 'email', null, 'and shows nothing about anyone');
reset role;
set local role authenticated;

select tests.login('stranger', 'aal1');
select throws_ok($$ select public.rpc_accept_invitation(tests.token('good')) $$, '23514', null, 'someone with a different address cannot use it');
select tests.login('newcomer', 'aal1');
select throws_ok($$ select public.rpc_accept_invitation(tests.token('goof')) $$, '23514', null, 'a changed link cannot be accepted');
select is(public.rpc_accept_invitation(tests.token('good'), 'Test Newcomer') ->> 'role', 'teacher', 'the invited person joins');
select is((select full_name from public.profiles where id = tests.who('newcomer')), 'Test Newcomer', 'the profile is created');
select is((select role from public.school_memberships where user_id = tests.who('newcomer')), 'teacher', 'together with the role');
select throws_ok($$ select public.rpc_accept_invitation(tests.token('good')) $$, '23514', null, 'a link works once');
select is(public.rpc_read_invitation(tests.token('good')) ->> 'state', 'used', 'and says so');

-- ------------------------------------------------ sending again, cancelling, time
select tests.login('coordinator_a', 'aal1');
select lives_ok($$ select public.rpc_resend_invitation((select id from public.invitations where email like 'second@%'), encode(extensions.digest(tests.token('newer'), 'sha256'), 'hex')) $$, 'an invitation is sent again');
select is(public.rpc_read_invitation(tests.token('second')) ->> 'state', 'unknown', 'the earlier link stops working');
select is(public.rpc_read_invitation(tests.token('newer')) ->> 'state', 'open', 'the new one works');
select lives_ok($$ select tests.run('revokeInvitation', 'a', jsonb_build_object('id', (select id from public.invitations where email like 'second@%'))) $$, 'and it can be cancelled');
select is(public.rpc_read_invitation(tests.token('newer')) ->> 'state', 'cancelled', 'a cancelled link says so');
select throws_ok($$ select public.rpc_resend_invitation((select id from public.invitations where email like 'second@%'), repeat('a', 64)) $$, '23514', null, 'a cancelled invitation is not sent again');
reset role;
update public.invitations set expires_at = now() - interval '1 minute' where email like 'stranger@%';
set local role authenticated;
select tests.login('stranger', 'aal1');
select throws_ok($$ select public.rpc_accept_invitation(tests.token('mentor')) $$, '23514', null, 'an expired link is refused');
select is(public.rpc_read_invitation(tests.token('mentor')) ->> 'state', 'expired', 'and says so');

-- --------------------------------------------------------------------- setup
select tests.login('coordinator_a', 'aal1');
select lives_ok($$ select tests.run('setLaunchDate', 'a', jsonb_build_object('launchOn', tests.today())) $$, 'the Coordinator sets the launch date');
select is((select status from public.onboarding_items where school_id = tests.school('a') and key = 'launch_date_set'), 'completed', 'and its setup item completes');
select throws_ok($$ select tests.run('setLaunchDate', 'b', jsonb_build_object('launchOn', tests.today())) $$, '42501', null, 'but not for another school');
select throws_ok($$ select tests.run('addBlockedDate', 'a', '{"startsOn":"2001-01-01","endsOn":"2001-01-02","kind":"exam","label":"Old exams"}') $$, '23514', null, 'dates outside the session are refused');
select throws_ok($$ select tests.run('setLaunchDate', 'a', jsonb_build_object('launchOn', tests.today()), 'ops') $$, '42501', null, 'claiming another role does not help');
select throws_ok($$ select public.rpc_run('writeAuditLog', '{}') $$, 'P0002', null, 'only commands can be called by name');
select throws_ok($$ select tests.run('updateSchool', 'a', '{"name":"New Name","board":"CBSE","city":"Testpur","state":"Teststate","teacherCount":5}') $$, '23514', null, 'an active school asks FTSI to correct its details');

reset role;
select * from finish();
rollback;
