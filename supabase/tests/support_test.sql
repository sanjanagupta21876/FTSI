-- FTSI OS pgTAP: evidence, lab, mentoring, help, notices and the daily job.
begin;
\ir fixtures.psql
select plan(52);

create function tests.evidence(p jsonb default '{}') returns jsonb language sql stable security definer as $$
  select jsonb_build_object('requirementId', (select e.id from public.evidence_requirements e join public.pillars l on l.id = e.pillar_id where l.number = 1 order by e.sort_order limit 1),
    'evidenceOn', tests.today(), 'storage', 'link', 'url', 'https://drive.example.com/x') || p;
$$;
create function tests.ev() returns public.evidence_items language sql stable security definer as $$ select * from public.evidence_items where school_id = tests.school('a') order by created_at limit 1 $$;
create function tests.monday() returns date language sql stable as $$ select date_trunc('week', tests.today())::date $$;
create function tests.visit() returns public.visits language sql stable security definer as $$ select * from public.visits where school_id = tests.school('a') limit 1 $$;
create function tests.notes(p_event text) returns int language sql stable security definer as $$ select count(*)::int from public.notifications where event = p_event $$;
create function tests.act(p text) returns uuid language sql stable security definer as $$ select id from public.activities where title = p $$;

set local role authenticated;
-- ------------------------------------------------------------------ evidence
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('saveEvidence', 'a', tests.evidence('{"url": "http://drive.example.com/x"}')) $$, '23514', null, 'evidence links use https');
select throws_ok($$ select tests.run('saveEvidence', 'a', tests.evidence('{"hasStudentMedia": true}')) $$, '23514', null, 'student media needs consent');
select throws_ok($$ select tests.run('saveEvidence', 'a', tests.evidence('{"hasStudentMedia": true, "consentConfirmed": true, "storage": "held_at_school"}')) $$, '23514', null, 'and a link');
select lives_ok($$ select tests.run('saveEvidence', 'a', tests.evidence()) $$, 'a teacher adds evidence');
select throws_ok($$ select tests.run('reviewEvidence', 'a', jsonb_build_object('id', (tests.ev()).id, 'accept', true)) $$, '42501', null, 'but does not accept it');
select tests.login('mentor_b');
select throws_ok($$ select tests.run('reviewEvidence', 'a', jsonb_build_object('id', (tests.ev()).id, 'accept', true)) $$, '42501', null, 'nor does the mentor of another school');
select tests.login('mentor_a');
select throws_ok($$ select tests.run('reviewEvidence', 'a', jsonb_build_object('id', (tests.ev()).id, 'accept', false, 'note', 'no')) $$, '22023', null, 'a return needs a reason');
select tests.run('reviewEvidence', 'a', jsonb_build_object('id', (tests.ev()).id, 'accept', true));
select is((tests.ev()).status, 'accepted', 'the mentor accepts it');
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('saveEvidence', 'a', tests.evidence(jsonb_build_object('id', (tests.ev()).id))) $$, '23514', null, 'accepted evidence does not change');
select lives_ok($$ select tests.run('reportBrokenLink', 'a', jsonb_build_object('id', (tests.ev()).id)) $$, 'unless its link is reported broken');
select throws_ok($$ select tests.run('reportBrokenLink', 'a', jsonb_build_object('id', (tests.ev()).id)) $$, '23514', null, 'once');
select tests.run('saveEvidence', 'a', tests.evidence(jsonb_build_object('id', (tests.ev()).id, 'url', 'https://drive.example.com/new')));
select ok((tests.ev()).link_broken_at is null, 'the report is cleared');
select is((tests.ev()).status, 'added', 'and the new link is reviewed again');

-- ----------------------------------------------------------------------- lab
select throws_ok($$ select tests.run('saveLabWeek', 'a', jsonb_build_object('weekStartsOn', tests.monday() + 1, 'timetabled', 10, 'used', 5)) $$, '23514', null, 'a lab week starts on Monday');
select throws_ok($$ select tests.run('saveLabWeek', 'a', jsonb_build_object('weekStartsOn', tests.monday(), 'timetabled', 10, 'used', 11)) $$, '23514', null, 'used fits timetabled');
select is(tests.run('saveLabWeek', 'a', jsonb_build_object('weekStartsOn', tests.monday(), 'timetabled', 10, 'used', 5)), 'Lab week saved.', 'the week is saved');
select is(tests.run('saveLabWeek', 'a', jsonb_build_object('weekStartsOn', tests.monday(), 'timetabled', 10, 'used', 6)), 'Lab week updated.', 'and updated, not doubled');
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('saveLabWeek', 'a', jsonb_build_object('weekStartsOn', tests.monday(), 'timetabled', 10, 'used', 6)) $$, '42501', null, 'a teacher does not record lab weeks');

-- ------------------------------------------------------------------- mentor
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('logCheckIn', 'a', jsonb_build_object('heldOn', tests.today(), 'done', 'Two lessons', 'due', 'One report', 'blocked', 'None', 'nextStep', 'Send the report')) $$, '42501', null, 'only the mentor records a check-in');
select tests.login('mentor_a');
select lives_ok($$ select tests.run('logCheckIn', 'a', jsonb_build_object('heldOn', tests.today() - 8, 'done', 'Two lessons', 'due', 'One report', 'blocked', 'None', 'nextStep', 'Send the report')) $$, 'the mentor does');
select lives_ok($$ select tests.run('planVisit', 'a', jsonb_build_object('plannedOn', tests.today())) $$, 'a visit is planned');
select throws_ok($$ select tests.run('planVisit', 'a', jsonb_build_object('plannedOn', tests.today())) $$, '23514', null, 'one a month');
reset role;
insert into public.activities (school_id, session_id, pillar_id, type, title, objective, planned_on, teacher_id, support_level, status)
select school_id, id, app.pillar_id(1), 'ai_lesson', x.t, 'An objective for the test', x.d, tests.who('teacher_a'), 'guide', x.s from public.academic_sessions,
  (values ('Lesson done', tests.today(), 'accepted'), ('Lesson open', tests.today(), 'report_due'), ('Lesson draft', tests.today(), 'draft')) as x(t, d, s) where school_id = tests.school('a');
insert into public.activity_reports (school_id, activity_id, conducted_on, girls, boys, teachers, guests, outcome_text, due_on, status) values (tests.school('a'), tests.act('Lesson done'), tests.today(), 1, 1, 1, 0, 'It went well today', tests.today(), 'accepted');
set local role authenticated;
select throws_ok($$ select tests.run('recordVisit', 'a', jsonb_build_object('id', (tests.visit()).id, 'heldOn', tests.today(), 'observation', 'A good month overall', 'pillarNotes', '[]'::jsonb)) $$, '23514', null, 'a visit needs a pillar note');
select lives_ok($$ select tests.run('recordVisit', 'a', jsonb_build_object('id', (tests.visit()).id, 'heldOn', tests.today(), 'observation', 'A good month overall', 'pillarNotes', '[{"pillarNumber": 1, "mainResult": "Lessons run well", "helpNeeded": "A second projector"}]'::jsonb)) $$, 'the notes are recorded');
select is((select planned_count || ' ' || done_count from public.visit_pillar_notes), '2 1', 'the counts come from the activities');
select throws_ok($$ select tests.run('agreeVisit', 'a', jsonb_build_object('id', (tests.visit()).id)) $$, '42501', null, 'the mentor cannot agree the own notes');
select tests.login('teacher_a', 'aal1');
select is((select count(*)::int from public.visits) + (select count(*)::int from public.check_ins) + (select count(*)::int from public.visit_pillar_notes), 0, 'a teacher cannot read check-ins or visits');
select tests.login('principal_a', 'aal1');
select tests.run('agreeVisit', 'a', jsonb_build_object('id', (tests.visit()).id));
select is((tests.visit()).status, 'closed', 'the Principal agrees them');

-- ------------------------------------------------------ actions and recovery
select tests.login('mentor_a');
select throws_ok($$ select tests.run('createAction', 'a', jsonb_build_object('title', 'Buy a projector', 'ownerId', tests.who('coordinator_b'), 'dueOn', tests.today() + 5, 'sourceType', 'visit')) $$, '22023', null, 'an owner is from the school');
select tests.run('createAction', 'a', jsonb_build_object('title', 'Buy a projector', 'ownerId', tests.who('teacher_a'), 'dueOn', tests.today() + 5, 'sourceType', 'visit', 'pillarNumber', 1));
select tests.login('lead_a', 'aal1');
select throws_ok($$ select tests.run('completeAction', 'a', jsonb_build_object('id', (select id from public.actions))) $$, '42501', null, 'only the owner or the school office closes an action');
select tests.login('teacher_a', 'aal1');
select lives_ok($$ select tests.run('completeAction', 'a', jsonb_build_object('id', (select id from public.actions))) $$, 'the owner closes it');
select tests.login('mentor_a');
select throws_ok($$ select tests.run('createRecovery', 'a', jsonb_build_object('pillarNumber', 1, 'cause', 'Reports are late', 'ownerId', tests.who('teacher_a'), 'dueOn', tests.today() + 31, 'expectedResult', 'All reports on time')) $$, '23514', null, 'a recovery plan takes 30 days at most');
select lives_ok($$ select tests.run('createRecovery', 'a', jsonb_build_object('pillarNumber', 1, 'cause', 'Reports are late', 'ownerId', tests.who('teacher_a'), 'dueOn', tests.today() + 30, 'expectedResult', 'All reports on time')) $$, 'thirty days is fine');
select throws_ok($$ select tests.run('createRecovery', 'a', jsonb_build_object('pillarNumber', 1, 'cause', 'Reports are late', 'ownerId', tests.who('teacher_a'), 'dueOn', tests.today() + 10, 'expectedResult', 'All reports on time')) $$, '23514', null, 'one open plan for a pillar');

-- --------------------------------------------------------------------- help
select throws_ok($$ select tests.run('writeHelp', 'a', '{"pillarNumber": 2, "text": "How can I help you?"}') $$, '23514', null, 'the Coordinator starts a question');
select tests.login('coordinator_a', 'aal1');
select tests.run('writeHelp', 'a', '{"pillarNumber": 2, "text": "Who can teach capsule 2?"}');
select tests.login('mentor_a');
select lives_ok($$ select tests.run('writeHelp', 'a', '{"pillarNumber": 2, "text": "I can join on Friday"}') $$, 'the mentor answers');
select tests.login('teacher_a', 'aal1');
select is((select count(*)::int from public.help_messages), 0, 'teachers do not see the conversation');
select throws_ok($$ select public.rpc_run_daily() $$, '42501', null, 'and cannot start the daily job');

-- ---------------------------------------------------------------- daily job
reset role;
update public.activities set planned_on = tests.today() - 20 where title = 'Lesson open';
insert into public.activity_reports (school_id, activity_id, conducted_on, girls, boys, teachers, guests, outcome_text, due_on, status) values (tests.school('a'), tests.act('Lesson draft'), tests.today(), 1, 1, 1, 0, 'Sent back for changes', tests.today() + 1, 'returned');
update public.activities set status = 'report_due' where title = 'Lesson draft';
update public.recovery_plans set starts_on = tests.today() - 20, due_on = tests.today() - 1;
update public.school_memberships set ends_on = tests.today() - 1 where user_id = tests.who('lead_a');
delete from public.notifications;
select is((app.run_daily() -> 'failedSchools')::text, '[]', 'the daily job runs');
select is(tests.notes('report_overdue'), 2, 'the teacher and the Coordinator hear about an overdue report');
select is(tests.notes('report_due_tomorrow'), 1, 'the teacher hears the day before');
select is(tests.notes('check_in_due'), 2, 'each mentor hears about the check-in');
select is(tests.notes('recovery_overdue'), 2, 'the owner and the mentor hear about the recovery plan');
select is((select status from public.school_memberships where user_id = tests.who('lead_a')), 'ended', 'an expired membership ends');
create temp table before as select (select count(*) from public.notifications) as n, (select count(*) from public.school_tasks) as t;
select is(app.run_daily() ->> 'reminders', '0', 'a second run sends nothing');
select is((select count(*) from public.notifications)::text || (select count(*) from public.school_tasks), (select n::text || t from before), 'and adds no notices or tasks');

update public.profiles set digest_enabled = id in (tests.who('mentor_a'), tests.who('teacher_a'));
create temp table sent as select * from app.claim_digests(50);
select is((select count(*)::int from sent), 2, 'one email for each person who wants it');
select is((select count(*)::int from app.claim_digests(50)), 0, 'a second run finds none');
select app.release_digest((select ids from sent where user_id = tests.who('teacher_a')));
select is((select count(*)::int from app.claim_digests(50)), 1, 'an email that failed is tried again');

-- ------------------------------------------------------------ mentor leaves
update public.mentor_assignments set ends_on = tests.today() - 1 where school_id = tests.school('a');
select app.run_daily();
select is(tests.notes('mentor_changed'), 2, 'the school hears that its mentor changed');
set local role authenticated;
select tests.login('mentor_a');
select is((select count(*)::int from public.check_ins) + (select count(*)::int from public.activities), 0, 'a mentor whose assignment ended sees nothing');
select throws_ok($$ select tests.run('logCheckIn', 'a', jsonb_build_object('heldOn', tests.today(), 'done', 'Two lessons', 'due', 'One report', 'blocked', 'None', 'nextStep', 'Send the report')) $$, '42501', null, 'and records nothing');

select * from finish();
rollback;
