-- FTSI OS pgTAP: an activity from draft to accepted report, with four different people.
begin;
\ir fixtures.psql
select plan(46);

update public.academic_sessions set starts_on = tests.today() - 100, ends_on = tests.today() + 200;
insert into public.annual_plans (school_id, session_id, status) select school_id, id, 'approved' from public.academic_sessions;
insert into tests.people (key) values ('teacher2_a');
insert into auth.users (id, email) select id, 't2@isolation-test.example' from tests.people where key = 'teacher2_a';
insert into public.profiles (id, full_name, email) select id, 'Test second teacher', 't2@isolation-test.example' from tests.people where key = 'teacher2_a';
insert into public.school_memberships (school_id, user_id, role, starts_on) select tests.school('a'), id, 'teacher', tests.today() from tests.people where key = 'teacher2_a';

create function tests.plan(p jsonb default '{}') returns jsonb language sql stable security definer as $$
  select jsonb_build_object('type', 'cyber_capsule', 'capsule', 1, 'title', 'Safe passwords for Class 6', 'objective', 'Students make a strong password', 'expectedOutcome', 'Each student has a password plan',
    'plannedOn', tests.today() + 3, 'startTime', '10:00', 'venue', 'Room 4', 'teacherId', tests.who('teacher_a'), 'supportLevel', 'guide', 'sectionsCovered', array['6A'], 'linkedPillars', array[1],
    'checks', jsonb_build_array(jsonb_build_object('key', 'room_devices', 'isDone', true), jsonb_build_object('key', 'consent', 'isDone', false, 'notNeededReason', 'No photos'), jsonb_build_object('key', 'safety_plan', 'isDone', true)),
    'submit', true) || p;
$$;
create function tests.act() returns public.activities language sql stable security definer as $$ select * from public.activities where school_id = tests.school('a') order by created_at limit 1 $$;
create function tests.report(p jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object('id', (tests.act()).id, 'conductedOn', tests.today(), 'girls', 9, 'boys', 8, 'teachers', 1, 'guests', 0, 'outcomeText', 'The whole class took part.', 'whatStudentsLearnt', 'How to build a long password.',
    'whatToChange', 'Start with the quiz.', 'rating', 4, 'quizAverage', 71, 'quizRespondents', 17) || p;
$$;
create function tests.id() returns jsonb language sql stable as $$ select jsonb_build_object('id', (tests.act()).id) $$;
set local role authenticated;

-- ------------------------------------------------------------------ planning
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan(jsonb_build_object('teacherId', tests.who('teacher2_a')))) $$, '23514', null, 'a teacher plans only the own activities');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan('{"sectionsCovered": []}')) $$, '23514', null, 'classes are needed');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan('{"sectionsCovered": ["12Z"]}')) $$, '23514', null, 'from this school');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan('{"checks": []}')) $$, '23514', null, 'the readiness check is needed');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan(jsonb_build_object('plannedOn', tests.today() - 1))) $$, '23514', null, 'the date is not in the past');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan('{"objective": "Call Asha on 98765 43210 today"}')) $$, '22023', null, 'no phone numbers in the text');
select is(tests.run('saveActivity', 'a', tests.plan('{"submit": false, "objective": "", "checks": []}')), 'Draft saved.', 'a draft may be unfinished');
select is((tests.act()).status, 'draft', 'and stays a draft');
select throws_ok($$ select tests.run('decideActivity', 'a', tests.id() || '{"approve": true}') $$, '42501', null, 'a teacher does not approve');
select tests.login('teacher2_a', 'aal1');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan(tests.id()), 'teacher') $$, '42501', null, 'another teacher cannot edit it');
select throws_ok($$ select tests.run('cancelActivity', 'a', tests.id() || '{"reason": "I want this slot"}', 'teacher') $$, '42501', null, 'or cancel it');
select tests.login('lead_a', 'aal1');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan(tests.id())) $$, '42501', null, 'nor can the lead of another pillar');
select tests.login('teacher_a', 'aal1');
select is(tests.run('saveActivity', 'a', tests.plan(tests.id())), 'Activity submitted to the Principal.', 'the owner submits it');
select is((select count(*)::int from public.activities), 1, 'it is still one activity');
select is((select linked_pillars from public.activities), array[1], 'with the pillars it also supports');
select throws_ok($$ select tests.run('saveActivity', 'a', tests.plan(tests.id())) $$, '23514', null, 'a submitted plan is not edited');

-- ------------------------------------------------------------------ approval
select tests.login('principal_b', 'aal1');
select throws_ok($$ select tests.run('decideActivity', 'a', tests.id() || '{"approve": true}') $$, '42501', null, 'the Principal of another school cannot decide');
select tests.login('principal_a', 'aal1');
select throws_ok($$ select tests.run('decideActivity', 'a', tests.id() || '{"approve": false, "reason": "no"}') $$, '22023', null, 'a return needs a reason');
select lives_ok($$ select tests.run('decideActivity', 'a', tests.id() || '{"approve": false, "reason": "Please move it to the lab"}') $$, 'the Principal returns it');
select is((tests.act()).status || ': ' || (tests.act()).return_reason, 'draft: Please move it to the lab', 'the reason is kept');
select tests.login('teacher_a', 'aal1');
select tests.run('saveActivity', 'a', tests.plan(tests.id()));
select tests.login('principal_a', 'aal1');
select tests.run('decideActivity', 'a', tests.id() || '{"approve": true}');
select is((tests.act()).status, 'approved', 'and then approves it');
select throws_ok($$ select tests.run('decideActivity', 'a', tests.id() || '{"approve": true}') $$, '23514', null, 'once');

-- -------------------------------------------------------------------- report
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('submitReport', 'a', tests.report()) $$, '23514', null, 'the report waits for the planned day');
reset role;
select is(app.open_reports(), 0, 'the daily job leaves future activities alone');
update public.activities set planned_on = tests.today();
select is(app.open_reports(), 1, 'and opens the report on the day');
select is(app.open_reports(), 0, 'once');
set local role authenticated;
select throws_ok($$ select tests.run('submitReport', 'a', tests.report('{"girls": 11}')) $$, '23514', null, 'attendance fits the class');
select throws_ok($$ select tests.run('submitReport', 'a', tests.report('{"quizRespondents": 18}')) $$, '23514', null, 'and so do the quiz papers');
select throws_ok($$ select tests.run('submitReport', 'a', tests.report('{"photoLinks": ["http://drive.example.com/x"], "photoConsent": true}')) $$, '23514', null, 'photo links use https');
select throws_ok($$ select tests.run('submitReport', 'a', tests.report('{"photoLinks": ["https://drive.example.com/x"]}')) $$, '23514', null, 'and need consent');
select lives_ok($$ select tests.run('submitReport', 'a', tests.report('{"photoLinks": ["https://drive.example.com/x"], "photoConsent": true}')) $$, 'the teacher reports');
select lives_ok($$ select tests.run('submitReport', 'a', tests.report()) $$, 'sending the same report again is not an error');
select is((select count(*)::int from public.activity_reports), 1, 'and makes no second report');
select throws_ok($$ select tests.run('submitReport', 'a', tests.report('{"outcomeText": "Something else happened."}')) $$, '23514', null, 'a sent report is not changed');
select is((select due_on from public.activity_reports), app.add_working_days(tests.school('a'), tests.today(), 3), 'it was due in three working days');
select throws_ok($$ select tests.run('cancelActivity', 'a', tests.id() || '{"reason": "It did not happen"}') $$, '23514', null, 'a reported activity is not cancelled');

-- -------------------------------------------------------------------- review
select tests.login('mentor_b');
select throws_ok($$ select tests.run('reviewReport', 'a', tests.id() || '{"accept": true}') $$, '42501', null, 'a mentor reviews only assigned schools');
select tests.login('mentor_a');
select tests.run('reviewReport', 'a', tests.id() || '{"accept": false, "note": "Please check the quiz average"}');
select is((tests.act()).status, 'report_due', 'a returned report is open again');
select tests.login('teacher_a', 'aal1');
select tests.run('submitReport', 'a', tests.report('{"quizAverage": 64}'));
select tests.login('mentor_a');
select tests.run('reviewReport', 'a', tests.id() || '{"accept": true}');
select is((tests.act()).status, 'accepted', 'and accepted after the correction');
select throws_ok($$ select tests.run('reviewReport', 'a', tests.id() || '{"accept": false, "note": "Changed my mind on it"}') $$, '23514', null, 'an accepted report stays accepted');

-- ------------------------------------------------------------------- improve
select lives_ok($$ select tests.run('proposeImprovement', 'a', tests.id() || '{"text": "Begin with the quiz, then teach"}') $$, 'the mentor proposes one change');
select throws_ok($$ select tests.run('agreeImprovement', 'a', tests.id()) $$, '23514', null, 'but cannot agree alone');
select tests.login('teacher2_a', 'aal1');
select throws_ok($$ select tests.run('agreeImprovement', 'a', tests.id(), 'teacher') $$, '42501', null, 'another teacher cannot agree');
select tests.login('teacher_a', 'aal1');
select lives_ok($$ select tests.run('agreeImprovement', 'a', tests.id()) $$, 'the teacher agrees');
select throws_ok($$ select tests.run('proposeImprovement', 'a', tests.id() || '{"text": "Another idea for next time"}') $$, '23514', null, 'and it is settled');
select tests.login('coordinator_b', 'aal1');
select is((select count(*)::int from public.activity_improvements) + (select count(*)::int from public.activity_reports), 0, 'another school sees nothing');

select * from finish();
rollback;
