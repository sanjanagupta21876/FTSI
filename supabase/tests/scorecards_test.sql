-- FTSI OS pgTAP: scorecards, weights, year end and next year.
begin;
\ir fixtures.psql
select plan(47);

create function tests.card(p_version int default 1) returns public.scorecards language sql stable security definer as $$ select * from public.scorecards where school_id = tests.school('a') and version = p_version order by created_at limit 1 $$;
create function tests.q() returns text language sql stable security definer as $$ select 'q' || ((extract(month from tests.today())::int + 8) % 12 / 3 + 1) $$;
create function tests.snapshot(p_value numeric default 50) returns jsonb language sql stable as $$
  select jsonb_build_object('overall', p_value, 'weights', '{"delivery":40}'::jsonb, 'areas', '{"lab_utilisation": {"target": 80}}'::jsonb,
    'metrics', (select jsonb_agg(jsonb_build_object('areaKey', a, 'value', p_value, 'numerator', 1, 'denominator', 2, 'isComplete', true)) from unnest(array['teacher_competency', 'student_learning', 'cyber_safety_awareness', 'ai_in_teaching', 'innovation_projects', 'lab_utilisation', 'industry_engagement']) a),
    'pillars', (select jsonb_agg(jsonb_build_object('pillarNumber', n)) from generate_series(1, 6) n));
$$;
-- What the server does after it has worked out the figures.
create function tests.prepare(p_person text, p jsonb default '{}') returns text language sql security definer as $$
  select public.rpc_store_scorecard(tests.who(p_person), jsonb_build_object('schoolId', tests.school('a'), 'period', 'q1', 'snapshot', tests.snapshot()) || p);
$$;
create function tests.answers() returns jsonb language sql stable security definer as $$ select jsonb_build_object('id', (select id from public.scorecards where school_id = tests.school('a') and status = 'ready'), 'answers', '{"q1": "Lessons improved", "q2": "Pillar 4 is late", "q3": "Hold the clinic", "q4": "A second projector"}'::jsonb) $$;

-- The year has nearly ended, so every quarter can be prepared.
update public.academic_sessions set starts_on = make_date(extract(year from tests.today())::int - 1, 4, 1), ends_on = make_date(extract(year from tests.today())::int, 3, 31), label = 'last year' where school_id = tests.school('a');
update public.academic_sessions set starts_on = tests.today() - 360, ends_on = tests.today() + 4 where school_id = tests.school('a');

set local role authenticated;
-- ------------------------------------------------------------------- counts
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('confirmIndicators', 'a', '{"quarter": "q1", "certifiedTeachers": 2, "testedPrototypes": 1}') $$, '42501', null, 'a teacher does not confirm counts');
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('confirmIndicators', 'a', '{"quarter": "q1", "certifiedTeachers": 11, "testedPrototypes": 1}') $$, '22023', null, 'no more certified teachers than teachers');
select lives_ok($$ select tests.run('confirmIndicators', 'a', '{"quarter": "q2", "certifiedTeachers": 4, "testedPrototypes": 2}') $$, 'the Coordinator confirms counts');
select throws_ok($$ select tests.run('confirmIndicators', 'a', '{"quarter": "q3", "certifiedTeachers": 3, "testedPrototypes": 2}') $$, '23514', null, 'a later quarter is not lower');
select throws_ok($$ select tests.run('confirmIndicators', 'a', '{"quarter": "q1", "certifiedTeachers": 5, "testedPrototypes": 1}') $$, '23514', null, 'an earlier quarter is not higher');
select lives_ok($$ select tests.run('saveStartFigures', 'a', '{"values": {"teacher_competency": 10, "innovation_projects": 0}}') $$, 'starting figures are saved');
select throws_ok($$ select tests.run('saveStartFigures', 'a', '{"values": {"teacher_competency": 101}}') $$, '22023', null, 'a percentage stops at 100');
select is((select count(*)::int from public.indicator_entries where quarter = 'start'), 2, 'only the figures given are kept');

-- ----------------------------------------------------------------- prepare
select throws_ok($$ select public.rpc_store_scorecard(tests.who('coordinator_a'), '{}') $$, '42501', null, 'nobody signed in can store figures of their own');
select throws_ok($$ select tests.prepare('coordinator_a') $$, '23514', 'RULE_BLOCKED: A scorecard needs an approved year plan.', 'a plan comes first');
reset role;
insert into public.annual_plans (school_id, session_id, version, status, goals) select school_id, id, 1, 'approved', '{A goal}' from public.academic_sessions where school_id = tests.school('a');
set local role authenticated;
select throws_ok($$ select tests.prepare('coordinator_a') $$, '23514', 'RULE_BLOCKED: Confirm the quarter counts first.', 'then the counts');
select tests.login('coordinator_a', 'aal1');
select tests.run('confirmIndicators', 'a', '{"quarter": "q1", "certifiedTeachers": 2, "testedPrototypes": 1}');
select throws_ok($$ select tests.prepare('principal_a') $$, '42501', null, 'only a Coordinator prepares');
select throws_ok($$ select tests.prepare('coordinator_b') $$, '42501', null, 'of that school');
select throws_ok($$ select tests.prepare('coordinator_a', '{"snapshot": {}}') $$, '22023', null, 'with complete figures');
select lives_ok($$ select tests.prepare('coordinator_a') $$, 'the scorecard is prepared');
select is((select count(*)::int from public.scorecard_values), 7, 'seven areas are stored');
select throws_ok($$ select tests.prepare('coordinator_a') $$, '23514', null, 'once');
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('confirmIndicators', 'a', '{"quarter": "q1", "certifiedTeachers": 3, "testedPrototypes": 1}') $$, '23514', null, 'counts wait while it is being signed');

-- ------------------------------------------------------------ sign and return
select throws_ok($$ select tests.run('signScorecard', 'a', tests.answers()) $$, '42501', null, 'the Coordinator does not sign');
select tests.login('mentor_b');
select throws_ok($$ select tests.run('signScorecard', 'a', tests.answers()) $$, '42501', null, 'nor another school''s mentor');
select tests.login('principal_a', 'aal1');
select throws_ok($$ select tests.run('signScorecard', 'a', tests.answers() || '{"answers": {}}') $$, '22023', null, 'the four questions need answers');
select tests.run('returnScorecard', 'a', tests.answers() || '{"reason": "One report was missing"}');
select ok((tests.card()).status = 'draft' and (tests.card()).snapshot is null, 'a returned scorecard loses its figures');
select tests.prepare('coordinator_a', jsonb_build_object('snapshot', tests.snapshot(60)));
select tests.login('mentor_a');
select is(tests.run('signScorecard', 'a', tests.answers()), 'Signed. The Principal still has to sign.', 'the mentor signs');
select throws_ok($$ select tests.run('returnScorecard', 'b', jsonb_build_object('id', gen_random_uuid(), 'reason', 'Not a real scorecard')) $$, '42501', null, 'an unknown scorecard looks like no access');
select tests.login('programme');
select throws_ok($$ select tests.run('releaseScorecard', 'a', jsonb_build_object('id', (tests.card()).id)) $$, '23514', null, 'one signature is not enough');
select tests.login('principal_a', 'aal1');
select tests.run('signScorecard', 'a', tests.answers());

-- ------------------------------------------------------- release and correct
select throws_ok($$ select tests.run('releaseScorecard', 'a', jsonb_build_object('id', (tests.card()).id)) $$, '42501', null, 'the Principal does not release');
select tests.login('admin');
select throws_ok($$ select tests.run('releaseScorecard', 'a', jsonb_build_object('id', (tests.card()).id)) $$, '42501', null, 'nor the Administrator');
select tests.login('programme', 'aal1');
select throws_ok($$ select tests.run('releaseScorecard', 'a', jsonb_build_object('id', (tests.card()).id)) $$, '42501', null, 'nor the Director without two-step sign-in');
select tests.login('programme');
select lives_ok($$ select tests.run('releaseScorecard', 'a', jsonb_build_object('id', (tests.card()).id)) $$, 'the Director releases');
reset role;
select throws_ok($$ update public.scorecards set snapshot = '{}' $$, '23514', null, 'a released scorecard cannot be changed, even by the database owner');
select throws_ok($$ update public.scorecard_values set value = 1 $$, '23514', null, 'nor its values');
set local role authenticated;
select tests.run('issueCorrection', 'a', jsonb_build_object('id', (tests.card()).id, 'reason', 'Attendance total was wrong'));
select is((tests.card(2)).status, 'draft', 'a correction opens version 2');
select throws_ok($$ select tests.run('issueCorrection', 'a', jsonb_build_object('id', (tests.card()).id, 'reason', 'Attendance total was wrong')) $$, '23514', null, 'from the latest version only');
select ok((tests.card()).status = 'released' and (tests.card()).snapshot ->> 'overall' = '60', 'version 1 is as it was');

-- ----------------------------------------------------------------- weights
select throws_ok($$ select tests.run('saveWeights', 'a', '{"delivery": 50, "evidence": 25, "targets": 25}') $$, '42501', null, 'the Director does not set weights');
select tests.login('admin');
select throws_ok($$ select tests.run('saveWeights', 'a', '{"delivery": 50, "evidence": 25, "targets": 20}') $$, '23514', null, 'weights add up to 100');
select tests.run('saveWeights', 'a', '{"delivery": 50, "evidence": 25, "targets": 25}');
select is(public.rpc_get_shared_settings() -> 'progress_weights' ->> 'confirmed', 'true', 'the Administrator confirms them');

-- ----------------------------------------------------------------- next year
select tests.login('principal_a', 'aal1');
select throws_ok($$ select tests.run('startNextYear', 'a') $$, '23514', null, 'year-end work comes first');
select tests.run('saveNextGoals', 'a', '{"goals": ["Every class completes capsules", "", "Two pitch teams"]}');
select tests.login('coordinator_b', 'aal1');
select throws_ok($$ select tests.run('startNextYear', 'b', '{}') $$, '42501', null, 'a Coordinator does not start the year');
select tests.login('ops');
select throws_ok($$ select tests.run('startNextYear', 'a') $$, '23514', null, 'FTSI needs a reason when work is open');
select lives_ok($$ select tests.run('startNextYear', 'a', '{"reason": "The school asked to move on"}') $$, 'and can then start it');
reset role;
select is((select count(*)::int from public.academic_sessions where school_id = tests.school('a')), 2, 'the old year is kept');
select is((select count(*)::int from public.class_sections c join public.academic_sessions y on y.id = c.session_id where y.school_id = tests.school('a') and y.status = 'active'), 2, 'classes are copied');
select throws_ok($$ update public.annual_plans set goals = '{Changed}' where school_id = tests.school('a') $$, '23514', 'RULE_BLOCKED: That school year is closed. Its records are read-only.', 'the old year is read-only');
set local role authenticated;
select tests.login('coordinator_a', 'aal1');
select lives_ok($$ select tests.run('confirmNewYear', 'a', '{"teacherCount": 12}') $$, 'the Coordinator checks the classes');
select throws_ok($$ select tests.run('confirmNewYear', 'a', '{"teacherCount": 12}') $$, '23514', null, 'once');
reset role;
select is(app.run_daily() ->> 'failedSchools', '[]', 'the daily job runs with a closed year');

select * from finish();
rollback;
