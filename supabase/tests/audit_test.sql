-- FTSI OS pgTAP: the readiness audit, from first answer to the locked result, and the March review.
begin;
\ir fixtures.psql
select plan(43);

create function tests.question(p int) returns uuid language sql stable security definer as $$
  select id from (select q.id, row_number() over (order by p.number, q.position) as n from public.audit_questions q join public.pillars p on p.id = q.pillar_id
    where q.version = (app.get_shared_settings() -> 'programme_version' ->> 'current')) x where n = p;
$$;
create function tests.answers(p_from int, p_to int, p_answer text) returns jsonb language sql stable as $$
  select jsonb_build_object('answers', jsonb_agg(jsonb_build_object('questionId', tests.question(n), 'answer', p_answer, 'note', 'A short test note', 'seen', null)))
  from generate_series(p_from, p_to) n;
$$;
create function tests.surveys(p_n int) returns jsonb language sql immutable as $$
  select jsonb_build_object('gaps', jsonb_build_array('Lab is not used every week', 'No partner has visited'), 'gapPillars', jsonb_build_array(5, 4), 'surveys',
    (select jsonb_agg(jsonb_build_object('survey', s, 'respondents', p_n, 'averageScore', 62.5)) from unnest(array['teacher_ai', 'student_ai', 'student_cyber']) s));
$$;
create function tests.level(p int) returns int language sql stable as $$
  select l.level::int from public.audit_levels l join public.audits a on a.id = l.audit_id join public.pillars p on p.id = l.pillar_id
  where a.school_id = tests.school('a') and a.kind = 'baseline' and p.number = $1;
$$;
create function tests.audit_status(p text default 'baseline') returns text language sql stable as $$ select status from public.audits where school_id = tests.school('a') and kind = p $$;
set local role authenticated;

-- ------------------------------------------------------------------ starting
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('saveAuditAnswers', 'a', tests.answers(1, 1, 'yes')) $$, '23514', null, 'no answers before the audit starts');
select throws_ok($$ select tests.run('startAudit', 'a', jsonb_build_object('visitOn', '2001-01-01')) $$, '23514', null, 'the visit is inside the session');
select lives_ok($$ select tests.run('startAudit', 'a', jsonb_build_object('visitOn', tests.today())) $$, 'the Coordinator starts the audit');
select throws_ok($$ select tests.run('startAudit', 'a', jsonb_build_object('visitOn', tests.today())) $$, '23514', null, 'only one per session');
select throws_ok($$ select tests.run('startAudit', 'b', jsonb_build_object('visitOn', tests.today())) $$, '42501', null, 'and only for the own school');
select tests.login('principal_a', 'aal1');
select throws_ok($$ select tests.run('saveAuditAnswers', 'a', tests.answers(1, 1, 'yes')) $$, '42501', null, 'the Principal does not answer');
select tests.login('mentor_b');
select throws_ok($$ select tests.run('saveAuditAnswers', 'a', tests.answers(1, 1, 'yes')) $$, '42501', null, 'nor does the mentor of another school');

-- ----------------------------------------------------------- answers, levels
select tests.login('coordinator_a', 'aal1');
select lives_ok($$ select tests.run('saveAuditAnswers', 'a', tests.answers(1, 1, 'yes')) $$, 'one answer saves on its own');
select is(tests.level(1), null, 'a level waits for all three answers');
select throws_ok($$ select tests.run('saveAuditAnswers', 'a', jsonb_build_object('answers', jsonb_build_array(jsonb_build_object('questionId', tests.question(2), 'answer', 'no', 'note', ' ')))) $$, '23514', null, 'No needs a note');
select tests.run('saveAuditAnswers', 'a', tests.answers(2, 3, 'yes'));
select is(tests.level(1), 4, 'three times Yes suggests level 4');
select tests.run('saveAuditAnswers', 'a', tests.answers(4, 6, 'partly'));
select is(tests.level(2), 2, 'three times Partly suggests level 2');
select tests.run('saveAuditAnswers', 'a', tests.answers(7, 9, 'no'));
select is(tests.level(3), 1, 'three times No suggests level 1');
select throws_ok($$ select tests.run('setPillarLevel', 'a', '{"pillarNumber": 2, "level": 3}') $$, '42501', null, 'the Coordinator cannot adjust a level');

select tests.login('mentor_a');
select throws_ok($$ select tests.run('saveAuditAnswers', 'a', tests.answers(1, 1, 'no')) $$, 'P0001', null, 'an answer someone else gave is not overwritten without notice');
select is((select answer from public.audit_answers where question_id = tests.question(1) and school_id = tests.school('a')), 'yes', 'and it stays as it was');
select lives_ok($$ select tests.run('setPillarLevel', 'a', '{"pillarNumber": 2, "level": 3}') $$, 'the mentor adjusts a level');
select tests.run('saveAuditAnswers', 'a', jsonb_build_object('answers', jsonb_build_array(jsonb_build_object('questionId', tests.question(4), 'answer', 'partly', 'note', 'A better note', 'seen', jsonb_build_object('answer', 'partly', 'note', 'A short test note')))));
select is(tests.level(2), 3, 'a new note keeps the mentor''s level');
select tests.run('saveAuditAnswers', 'a', jsonb_build_object('answers', jsonb_build_array(jsonb_build_object('questionId', tests.question(4), 'answer', 'no', 'note', 'A better note', 'seen', jsonb_build_object('answer', 'partly', 'note', 'A better note')))));
select is(tests.level(2), 2, 'a new answer suggests the level again');

-- ------------------------------------------------------------------- signing
select throws_ok($$ select tests.run('signAudit', 'a') $$, '23514', null, 'no signature with open questions');
select tests.run('saveAuditAnswers', 'a', tests.answers(10, 18, 'yes'));
select throws_ok($$ select tests.run('signAudit', 'a') $$, '23514', null, 'no signature without gaps');
select throws_ok($$ select tests.run('saveAuditSummary', 'a', tests.surveys(4)) $$, '22023', null, 'four replies are too few to stay anonymous');
select lives_ok($$ select tests.run('saveAuditSummary', 'a', tests.surveys(12)) $$, 'gaps and totals save');
select is((select gap_pillars from public.audits where school_id = tests.school('a')), array[5, 4], 'each gap keeps its pillar');
select throws_ok($$ select tests.run('signAudit', 'a', '{}', 'principal') $$, '42501', null, 'the mentor cannot sign as the Principal');
select lives_ok($$ select tests.run('signAudit', 'a') $$, 'the mentor signs');
select throws_ok($$ select tests.run('signAudit', 'a') $$, '23514', null, 'once');
select throws_ok($$ select tests.run('saveAuditSummary', 'a', tests.surveys(12)) $$, '23514', null, 'nothing changes under a signature');
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('signAudit', 'a') $$, '42501', null, 'the Coordinator cannot sign');
select tests.login('principal_a', 'aal1');
select throws_ok($$ select tests.run('returnAudit', 'a', '{"reason": "short"}') $$, '22023', null, 'a return needs a reason');
select lives_ok($$ select tests.run('returnAudit', 'a', '{"reason": "Please check pillar three again."}') $$, 'the Principal returns it');
select is((select signed_by_mentor_at from public.audits where school_id = tests.school('a')), null, 'earlier signatures are cleared');
select tests.run('signAudit', 'a');
select is(tests.audit_status(), 'principal_signed', 'one signature does not lock');
select tests.login('mentor_a');
select tests.run('signAudit', 'a');
select is(tests.audit_status(), 'locked', 'two signatures do');
select throws_ok($$ select tests.run('returnAudit', 'a', '{"reason": "Please check pillar three again."}') $$, '23514', null, 'a locked audit is not returned');
select throws_ok($$ select tests.run('setPillarLevel', 'a', '{"pillarNumber": 2, "level": 4}') $$, '23514', null, 'nor adjusted');
reset role;
select throws_ok($$ update public.audits set gaps = '{}' where school_id = tests.school('a') $$, '23514', null, 'even the database owner cannot edit it');
select throws_ok($$ delete from public.audit_answers where school_id = tests.school('a') $$, '23514', null, 'or its answers');
set local role authenticated;

-- --------------------------------------------------------------- suggestions
select lives_ok($$ select tests.run('addSuggestion', 'a', '{"pillarNumber": 5, "source": "audit", "text": "Lab is not used every week"}') $$, 'a gap becomes a plan suggestion');
select throws_ok($$ select tests.run('addSuggestion', 'a', '{"pillarNumber": 5, "source": "audit", "text": "Lab is not used every week"}') $$, '23514', null, 'once');
select tests.login('coordinator_b', 'aal1');
select is((select count(*)::int from public.plan_suggestions), 0, 'another school does not see it');

-- -------------------------------------------------------------- March review
reset role;
create function tests.march() returns date language sql stable as $$ select make_date(extract(year from ends_on)::int, 3, 5) from public.academic_sessions where school_id = tests.school('a') $$;
create or replace function app.today() returns date language sql stable as $$ select tests.march() - 30 $$;
set local role authenticated;
select tests.login('mentor_a');
select throws_ok($$ select tests.run('startAudit', 'a', jsonb_build_object('kind', 'endline', 'visitOn', tests.march())) $$, '23514', null, 'the March review waits for March');
reset role;
create or replace function app.today() returns date language sql stable as $$ select tests.march() $$;
set local role authenticated;
select tests.run('startAudit', 'a', jsonb_build_object('kind', 'endline', 'visitOn', tests.march()));
select tests.run('saveAuditAnswers', 'a', tests.answers(1, 18, 'yes') || '{"kind": "endline"}');
select is(tests.audit_status('endline') || ' ' || tests.audit_status() || ' ' || tests.level(3), 'draft locked 1', 'it opens beside April and leaves the April levels alone');

select * from finish();
rollback;
