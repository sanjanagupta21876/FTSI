-- FTSI OS pgTAP: the year plan and the school's task list.
begin;
\ir fixtures.psql
select plan(42);

-- A fixed day, so that dates in the year are always the same distance away: 10 October of the session.
create function tests.day(p_month int, p_day int) returns date language sql stable security definer as $$
  select make_date(extract(year from starts_on)::int + case when p_month < 4 then 1 else 0 end, p_month, p_day) from public.academic_sessions where school_id = tests.school('a') limit 1;
$$;
create or replace function app.today() returns date language sql stable as $$ select tests.day(10, 10) $$;
create function tests.task(p_task text, p_key text default '1', p_school text default 'a') returns public.school_tasks language sql stable security definer as $$
  select k.* from public.school_tasks k join public.task_templates t on t.id = k.template_id where k.school_id = tests.school(p_school) and t.task_id = p_task and k.occurrence_key = p_key;
$$;
create function tests.count() returns int language sql stable security definer as $$ select count(*)::int from public.school_tasks where school_id = tests.school('a') $$;
create function tests.lock_audit() returns void language sql security definer as $$
  insert into public.audits (school_id, session_id, kind, status, question_version, locked_at) select school_id, id, 'baseline', 'locked', '2026.2', now() from public.academic_sessions where school_id = tests.school('a');
$$;

create function tests.step(p_code text, p jsonb) returns jsonb language sql immutable as $$ select jsonb_build_object('steps', jsonb_build_array(jsonb_build_object('code', p_code, 'occurrence', 1) || p)) $$;
update public.mentor_assignments set starts_on = tests.day(4, 1);

-- ------------------------------------------------------------ the list is made
delete from public.school_tasks;
update public.schools set status = 'onboarding', activated_on = null;
select is(tests.count(), 0, 'a school in setup has no tasks');
update public.schools set status = 'active' where id = tests.school('a');
select cmp_ok(tests.count(), '>', 150, 'activating a school makes its list');
create temp table before_again as select tests.count() as n;
grant select on before_again to authenticated;
select app.refresh_tasks(tests.school('a'));
update public.schools set status = 'paused' where id = tests.school('a');
update public.schools set status = 'active' where id = tests.school('a');
select is(tests.count(), (select n from before_again), 'making it again adds nothing');
select is((select count(*)::int from public.school_tasks where school_id = tests.school('b')), 0, 'another school is untouched');
select is((select count(*)::int from public.school_tasks k join public.task_templates t on t.id = k.template_id where t.repeats = 'per_activity' or t.event is not null), 0, 'event tasks wait for their event');
select is((tests.task('P1.5a', 'm06')).due_on, tests.day(10, 15), 'a monthly task is due in its month');
select is((tests.task('P1.5a', 'm05')).id, null, 'months before the school joined are left out');
select is((tests.task('P1.5a', 'm08')).id, null, 'later months are added when they come near');
select is((tests.task('C2')).due_on, tests.day(10, 17), 'first-week tasks count from the day the school joined');
select is((tests.task('P1.2a')).due_on, tests.day(11, 9), 'a step that has already passed gets thirty days');
select is((tests.task('P5.2a', '1')).id, null, 'the May internship is skipped after May');
select is((tests.task('P5.2a', '2')).due_on, tests.day(12, 15), 'the December one stays');

-- --------------------------------------------------------------------- owners
select is((tests.task('C2')).owner_id, tests.who('principal_a'), 'principal tasks go to the Principal');
select is((tests.task('C8')).owner_id, tests.who('mentor_a'), 'mentor tasks to the assigned mentor');
select is((tests.task('P1.2d')).owner_id, tests.who('lead_a'), 'lead tasks to the lead of that pillar');
select is((tests.task('P2.2d')).owner_id, null, 'a pillar without a lead needs an owner');
select is((tests.task('C3')).owner_id, null, 'office tasks have no person');

set local role authenticated;
select tests.login('coordinator_a', 'aal1');
select tests.run('setPillarLead', 'a', jsonb_build_object('pillarNumber', 1, 'userId', tests.who('teacher_a')));
select is((tests.task('P1.2d')).owner_id, tests.who('teacher_a'), 'a new lead gets the open tasks');
select matches((tests.task('P1.2d')).history ->> 0, 'Moved from Test lead_a to Test teacher_a', 'and the change is kept');
select tests.run('changeTaskOwner', 'a', jsonb_build_object('id', (tests.task('P1.2a')).id, 'ownerId', tests.who('lead_a')));
select tests.run('setPillarLead', 'a', jsonb_build_object('pillarNumber', 1, 'userId', tests.who('lead_a')));
select is((tests.task('P1.2a')).owner_id, tests.who('lead_a'), 'an owner the Coordinator chose stays');
select throws_ok($$ select tests.run('changeTaskOwner', 'a', jsonb_build_object('id', (tests.task('P1.2a')).id, 'ownerId', tests.who('coordinator_b'))) $$, '22023', null, 'the owner is from the own school');
select throws_ok($$ select tests.run('finishTask', 'a', jsonb_build_object('id', (tests.task('C8')).id)) $$, '42501', null, 'the Coordinator does not close a mentor task');
select lives_ok($$ select tests.run('finishTask', 'a', jsonb_build_object('id', (tests.task('C6')).id)) $$, 'but closes the own');
select throws_ok($$ select tests.run('finishTask', 'a', jsonb_build_object('id', (tests.task('C6')).id)) $$, '23514', null, 'once');
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('skipTask', 'a', jsonb_build_object('id', (tests.task('P1.2a')).id, 'reason', 'Not mine at all')) $$, '42501', null, 'a teacher cannot close someone else''s task');
select tests.login('coordinator_b', 'aal1');
select is((select count(*)::int from public.school_tasks), 0, 'another school sees none of it');

-- ----------------------------------------------------------------------- plan
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.run('startPlan', 'a') $$, '23514', null, 'planning waits for the locked audit');
select tests.lock_audit();
select lives_ok($$ select tests.run('savePlanSteps', 'a', tests.step('P3.7', jsonb_build_object('status', 'planned', 'plannedOn', tests.day(11, 20), 'teacherId', tests.who('teacher_a')))) $$, 'planning a step starts the plan');
select tests.run('savePlanSteps', 'a', tests.step('P2.7', '{"status": "not_this_year", "reason": "The school ran it last month"}'));
select throws_ok($$ select tests.run('savePlanSteps', 'a', tests.step('P3.7', '{"status": "planned", "plannedOn": "2001-01-01"}')) $$, '23514', null, 'dates stay in the session');
select throws_ok($$ select tests.run('savePlan', 'a', '{"goals": [], "submit": true}') $$, '23514', null, 'a plan needs a goal');
select tests.run('savePlan', 'a', '{"goals": ["Every class completes two capsules"], "targets": {"p1_teachers_certified": 55}, "submit": true}');
select throws_ok($$ select tests.run('savePlanSteps', 'a', tests.step('P3.7', '{"status": "open"}')) $$, '23514', null, 'nothing changes while the Principal decides');
select throws_ok($$ select tests.run('decidePlan', 'a', jsonb_build_object('id', (select id from public.annual_plans), 'approve', true)) $$, '42501', null, 'the Coordinator does not approve');
select tests.login('principal_a', 'aal1');
select is(tests.run('decidePlan', 'a', jsonb_build_object('id', (select id from public.annual_plans), 'approve', true)), 'Year plan version 1 approved.', 'the Principal approves');
select is((tests.task('P3.7a')).due_on || ' ' || (tests.task('P3.7c')).due_on, tests.day(11, 13) || ' ' || tests.day(11, 20), 'the tasks of a step follow its date');
select is((tests.task('P2.7a')).status, 'not_needed', 'a step left out closes its tasks');

select tests.login('coordinator_a', 'aal1');
select tests.run('savePlanSteps', 'a', tests.step('P2.7', jsonb_build_object('status', 'planned', 'plannedOn', tests.day(10, 30))));
select is((select string_agg(version || ' ' || status, ', ' order by version) from public.annual_plans), '1 approved, 2 draft', 'a later change opens version 2 beside the approved one');
select is((select count(*)::int from public.plan_steps where status = 'planned'), 3, 'with the other steps copied');
select tests.run('savePlan', 'a', '{"goals": ["Every class completes two capsules"], "submit": true}');
select tests.login('principal_a', 'aal1');
select tests.run('decidePlan', 'a', jsonb_build_object('id', (select id from public.annual_plans where status = 'submitted'), 'approve', true));
select is((tests.task('P2.7a')).status, 'open', 'planning the step again opens its tasks');

-- --------------------------------------------------------------------- events
select is(tests.run('addEventTasks', 'a', '{"event": "incident"}'), '3 tasks added.', 'an incident adds its three tasks');
select throws_ok($$ select tests.run('addEventTasks', 'a', '{"event": "incident"}') $$, '23514', null, 'once a day');
reset role;
insert into public.activities (id, school_id, session_id, pillar_id, type, title, objective, planned_on, teacher_id, support_level, status)
select '00000000-0000-4000-8000-0000000000f1', a.school_id, a.id, p.id, 'visit', 'A visit to a workshop', 'Students see how a product is made', tests.day(10, 25), tests.who('teacher_a'), 'assist', 'submitted'
from public.academic_sessions a, public.pillars p where a.school_id = tests.school('a') and p.number = 5;
update public.activities set status = 'approved';
select is((tests.task('C41', 'activity:00000000-0000-4000-8000-0000000000f1')).due_on, tests.day(10, 25), 'an approved visit adds the trip checks');
select is((tests.task('P5.7c', 'activity:00000000-0000-4000-8000-0000000000f1')).due_on, tests.day(10, 30), 'and the learning record after it');

select * from finish();
rollback;
