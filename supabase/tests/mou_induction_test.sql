-- FTSI OS pgTAP: the MOU, online induction and orientation sessions.
begin;
\ir fixtures.psql
select plan(77);
create function tests.mou(p jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object('startsOn', tests.today(), 'endsOn', tests.today() + 365, 'pillars', jsonb_build_array(1, 2), 'commercialTerms', 'As agreed in the fee letter.',
    'ftsiName', 'Test Director', 'ftsiTitle', 'Director', 'schoolName', 'Test Principal', 'schoolTitle', 'Principal') || p;
$$;
-- Security definer, so that every role can name a record it may not read.
create function tests.open_mou(p text default 'a') returns uuid language sql stable security definer as $$ select id from public.mous where school_id = tests.school(p) order by version desc limit 1 $$;
create function tests.pdf(p_school text default 'a') returns text language sql volatile as $$ select tests.school(p_school) || '/' || tests.open_mou(p_school) || '/' || gen_random_uuid() || '.pdf' $$;
create function tests.upload(p_path text) returns text language sql as $$ insert into storage.objects (bucket_id, name, metadata) values ('mou', p_path, '{"size": 1200}') returning name $$;
create function tests.session(p jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object('schoolId', '', 'title', 'Welcome to FTSI', 'about', 'The year in one hour', 'agenda', '', 'host', 'Test Ops', 'on', tests.today() + 1, 'at', '11:00', 'minutes', 60,
    'meetingUrl', 'https://meet.example.com/abc', 'audience', jsonb_build_array('principal', 'coordinator')) || p;
$$;
create table tests.paths (key text primary key, path text);
grant select, insert on tests.paths to authenticated;
-- The office may not skip the approval of the wording.
update public.onboarding_items set status = 'pending' where key = 'agreement_signed';
set local role authenticated;

-- ------------------------------------------------------------------- wording
select tests.login('admin');
select throws_ok($$ select tests.run('approveMouWording', 'a', '{"isApprovedByMerapath": true}') $$, '23514', null, 'wording with open brackets cannot be approved');
select throws_ok($$ select tests.run('saveMouWording', 'a', jsonb_build_object('body', repeat('No fields here. ', 30))) $$, '23514', null, 'the fields must stay in the wording');
select tests.login('ops');
select throws_ok($$ select tests.run('saveMouWording', 'a', '{"body": "x"}') $$, '42501', null, 'Operations cannot change the wording');
select lives_ok($$ select tests.run('saveMou', 'a', tests.mou()) $$, 'Operations prepares an MOU from a draft wording');
select matches((select body from public.mous where school_id = tests.school('a')), 'Test School A, Testpur, Teststate', 'with the school''s details');
select matches((select body from public.mous where school_id = tests.school('a')), 'Pillar 2: Cyber-Safe School', 'and the chosen services');
select throws_ok(format('select tests.run(''sendMou'', ''a'', jsonb_build_object(''id'', %L))', tests.open_mou()), '23514', null, 'it is not sent before the wording is approved');
select tests.login('principal_a', 'aal1');
select is((select count(*)::int from public.mous), 0, 'the Principal does not see an office draft');
select tests.login('admin');
select lives_ok($$ select tests.run('saveMouWording', 'a', jsonb_build_object('body', (select regexp_replace(body, '\[[^\]]*\]', 'Agreed by both sides.', 'g') from public.mou_templates where status = 'draft'))) $$, 'the administrator completes the wording');
select throws_ok($$ select tests.run('approveMouWording', 'a', '{}') $$, '23514', null, 'and must confirm that Merapath approved it');
select lives_ok($$ select tests.run('approveMouWording', 'a', '{"isApprovedByMerapath": true}') $$, 'then approves it');

-- ------------------------------------------------------------- send and answer
select tests.login('ops', 'aal1');
select throws_ok(format('select tests.run(''sendMou'', ''a'', jsonb_build_object(''id'', %L))', tests.open_mou()), '42501', null, 'two-step sign-in is needed');
select tests.login('mentor_a');
select throws_ok(format('select tests.run(''sendMou'', ''a'', jsonb_build_object(''id'', %L))', tests.open_mou()), '42501', null, 'a mentor cannot send it');
select tests.login('ops');
select lives_ok(format('select tests.run(''sendMou'', ''a'', jsonb_build_object(''id'', %L))', tests.open_mou()), 'Operations sends it');
select is((select body from public.mous where school_id = tests.school('a')) ~ '[\[{]', false, 'the sent text has no open parts');
select throws_ok($$ select tests.run('saveMou', 'a', tests.mou()) $$, '23514', null, 'and cannot be edited while the school reads it');
select tests.login('principal_a', 'aal1');
select is((select count(*)::int from public.mous), 1, 'the Principal reads it');
select is((select count(*)::int from public.notifications where event = 'mou_sent'), 1, 'and was told');
select is((select count(*)::int from public.mou_templates), 0, 'but not the office''s wording');
select tests.login('coordinator_a', 'aal1');
select is((select count(*)::int from public.mous), 0, 'the Coordinator does not see commercial terms');
select throws_ok(format('select tests.run(''decideMou'', ''a'', jsonb_build_object(''id'', %L, ''agree'', true))', tests.open_mou()), '42501', null, 'or agree for the school');
select tests.login('mentor_a');
select is((select count(*)::int from public.mous), 0, 'nor does the mentor');
select tests.login('principal_b', 'aal1');
select is((select count(*)::int from public.mous), 0, 'nor another school''s Principal');
select throws_ok(format('select tests.run(''decideMou'', ''b'', jsonb_build_object(''id'', %L, ''agree'', true))', tests.open_mou()), '42501', null, 'who cannot answer it either');
select throws_ok($$ update public.mous set status = 'agreed' $$, '42501', null, 'nobody writes to the table');
select tests.login('principal_a', 'aal1');
select throws_ok(format('select tests.run(''decideMou'', ''a'', jsonb_build_object(''id'', %L, ''agree'', false))', tests.open_mou()), '22023', null, 'a change needs words');
select lives_ok(format('select tests.run(''decideMou'', ''a'', jsonb_build_object(''id'', %L, ''agree'', false, ''note'', ''Please start in April.''))', tests.open_mou()), 'the Principal asks for a change');
select tests.login('ops');
select lives_ok($$ select tests.run('saveMou', 'a', tests.mou('{"pillars": [1, 2, 3]}')) $$, 'Operations changes it');
select is((select count(*)::int from public.mous where school_id = tests.school('a')), 1, 'in the same MOU');
select lives_ok(format('select tests.run(''sendMou'', ''a'', jsonb_build_object(''id'', %L))', tests.open_mou()), 'and sends it again');
select throws_ok($$ insert into tests.paths values ('early', tests.upload(tests.pdf())) $$, '42501', null, 'no signed copy before the Principal agrees');
select tests.login('principal_a', 'aal1');
select lives_ok(format('select tests.run(''decideMou'', ''a'', jsonb_build_object(''id'', %L, ''agree'', true))', tests.open_mou()), 'the Principal agrees');

-- -------------------------------------------------------------- signed copies
select tests.login('coordinator_a', 'aal1');
select throws_ok($$ select tests.upload(tests.pdf()) $$, '42501', null, 'a Coordinator cannot store a copy');
select tests.login('principal_b', 'aal1');
select throws_ok($$ select tests.upload(tests.pdf()) $$, '42501', null, 'nor can another school');
select tests.login('principal_a', 'aal1');
select throws_ok($$ select tests.upload(tests.school('a') || '/other.pdf') $$, '42501', null, 'only in the MOU''s own folder');
select lives_ok($$ insert into tests.paths select 'school', tests.upload(tests.pdf()) $$, 'the Principal stores a copy');
select throws_ok(format('select tests.run(''fileMou'', ''a'', jsonb_build_object(''id'', %L, ''kind'', ''final'', ''name'', ''mou.pdf'', ''signedOn'', tests.today(), ''path'', (select path from tests.paths where key = ''school'')))', tests.open_mou()), '42501', null, 'but cannot complete the signing alone');
select throws_ok(format('select tests.run(''fileMou'', ''a'', jsonb_build_object(''id'', %L, ''kind'', ''school_copy'', ''name'', ''mou.pdf'', ''path'', tests.pdf()))', tests.open_mou()), '23514', null, 'a file that was not uploaded is refused');
select lives_ok(format('select tests.run(''fileMou'', ''a'', jsonb_build_object(''id'', %L, ''kind'', ''school_copy'', ''name'', ''mou.pdf'', ''path'', (select path from tests.paths where key = ''school'')))', tests.open_mou()), 'the school''s copy is filed');
select is((select count(*)::int from storage.objects), 1, 'the Principal can open it');
select tests.login('teacher_a', 'aal1');
select is((select count(*)::int from storage.objects), 0, 'a teacher cannot');
select tests.login('principal_b', 'aal1');
select is((select count(*)::int from storage.objects), 0, 'nor can another school');
select tests.login('ops');
select lives_ok($$ insert into tests.paths select 'final', tests.upload(tests.pdf()) $$, 'Operations stores the final copy');
select throws_ok(format('select tests.run(''fileMou'', ''a'', jsonb_build_object(''id'', %L, ''kind'', ''final'', ''name'', ''final.pdf'', ''signedOn'', tests.today() + 1, ''path'', (select path from tests.paths where key = ''final'')))', tests.open_mou()), '23514', null, 'the signing date is not in the future');
select lives_ok(format('select tests.run(''fileMou'', ''a'', jsonb_build_object(''id'', %L, ''kind'', ''final'', ''name'', ''final.pdf'', ''signedOn'', tests.today(), ''path'', (select path from tests.paths where key = ''final'')))', tests.open_mou()), 'and completes the signing');
select is((select status from public.onboarding_items where school_id = tests.school('a') and key = 'agreement_signed'), 'completed', 'the setup item completes by itself');
select throws_ok(format('select tests.run(''cancelMou'', ''a'', jsonb_build_object(''id'', %L, ''reason'', ''Changed our mind''))', tests.open_mou()), '23514', null, 'a signed MOU is not cancelled');
reset role;
select throws_ok($$ update public.mous set commercial_terms = 'Something else' $$, '23514', null, 'and never changes');
set local role authenticated;
select throws_ok($$ select tests.run('saveMou', 'a', tests.mou()) $$, '23514', null, 'a renewal does not overlap');
select lives_ok($$ select tests.run('saveMou', 'a', tests.mou(jsonb_build_object('startsOn', tests.today() + 366, 'endsOn', tests.today() + 730))) $$, 'it follows the signed one');
select is((select max(version) from public.mous where school_id = tests.school('a')), 2, 'as the next version');
select lives_ok(format('select tests.run(''cancelMou'', ''a'', jsonb_build_object(''id'', %L, ''reason'', ''Not yet needed''))', tests.open_mou()), 'a draft can be cancelled');

-- ------------------------------------------------------------------ induction
select tests.login('principal_a', 'aal1');
select is(tests.run('finishInductionPart', 'a', '{"part": "welcome"}'), 'Done. 6 parts left.', 'the Principal finishes a part');
select is(tests.run('finishInductionPart', 'a', '{"part": "welcome"}'), 'Done. 6 parts left.', 'twice changes nothing');
select throws_ok($$ select tests.run('finishInductionPart', 'a', '{"part": "nonsense"}') $$, '23514', null, 'an unknown part is refused');
select throws_ok($$ select tests.run('finishInductionPart', 'b', '{"part": "year"}') $$, '42501', null, 'and so is another school');
select tests.login('coordinator_b', 'aal1');
select is((select count(*)::int from public.induction_reads), 0, 'another school cannot see it');

-- ---------------------------------------------------------------- orientation
select throws_ok($$ select tests.run('saveOrientation', 'b', tests.session()) $$, '42501', null, 'a school cannot plan an orientation session');
select tests.login('ops');
select throws_ok($$ select tests.run('saveOrientation', 'a', tests.session('{"meetingUrl": "http://meet.example.com"}')) $$, '22023', null, 'the link must be secure');
select lives_ok($$ select tests.run('saveOrientation', 'a', tests.session()) $$, 'Operations plans one for every school');
select lives_ok($$ select tests.run('saveOrientation', 'a', tests.session(jsonb_build_object('title', 'Only for A', 'schoolId', tests.school('a')))) $$, 'and one for a single school');
select tests.login('coordinator_b', 'aal1');
select is((select count(*)::int from public.orientation_sessions), 1, 'School B sees only the shared session');
select is((select count(*)::int from public.notifications where event = 'orientation_planned'), 1, 'and was told about that one');
select lives_ok($$ select tests.run('joinOrientation', 'b', jsonb_build_object('id', (select id from public.orientation_sessions))) $$, 'School B''s Coordinator joins it');
select tests.login('teacher_a', 'aal1');
select throws_ok($$ select tests.run('joinOrientation', 'a', jsonb_build_object('id', (select id from public.orientation_sessions where school_id is null))) $$, '23514', null, 'a teacher is not in the audience');
select tests.login('principal_a', 'aal1');
select is((select count(*)::int from public.orientation_seats), 0, 'School A does not see who comes from School B');
select throws_ok($$ select tests.run('rateOrientation', 'a', jsonb_build_object('id', (select id from public.orientation_sessions where school_id is null), 'rating', 5)) $$, '23514', null, 'feedback waits until after the session');
select tests.login('ops');
select throws_ok($$ select tests.run('recordOrientation', 'a', jsonb_build_object('id', (select id from public.orientation_sessions where school_id is null), 'attended', '[]'::jsonb, 'materials', '[]'::jsonb)) $$, '23514', null, 'a session is recorded after it starts');
reset role;
select cmp_ok((app.run_daily() ->> 'reminders')::int, '>=', 1, 'the daily job sends reminders');
select is((select count(*)::int from public.notifications where event = 'orientation_soon' and user_id = tests.who('coordinator_b')), 1, 'also to those who are coming to a session');
update public.orientation_sessions set starts_at = now() - interval '2 hours';
set local role authenticated;
select is(tests.run('recordOrientation', 'a', jsonb_build_object('id', (select id from public.orientation_sessions where school_id is null), 'recordingUrl', '', 'materials', '[{"label": "Slides", "url": "https://files.example.com/a"}]'::jsonb,
  'attended', jsonb_build_array(jsonb_build_object('userId', tests.who('principal_a'), 'schoolId', tests.school('a')), jsonb_build_object('userId', tests.who('teacher_a'), 'schoolId', tests.school('a'))))), 'Saved. 1 person attended.', 'attendance counts only people the session was for');
select is((select attended from public.orientation_seats where user_id = tests.who('coordinator_b')), false, 'someone who did not come is marked absent');
select tests.login('principal_a', 'aal1');
select lives_ok($$ select tests.run('rateOrientation', 'a', jsonb_build_object('id', (select id from public.orientation_sessions where school_id is null), 'rating', 4, 'feedback', 'Clear and short')) $$, 'the Principal gives feedback');
select tests.login('coordinator_b', 'aal1');
select throws_ok($$ select tests.run('rateOrientation', 'b', jsonb_build_object('id', (select id from public.orientation_sessions), 'rating', 4)) $$, '23514', null, 'someone who did not come cannot');
reset role;
-- ---------------------------------------------------------- renewal reminders
insert into public.mous (school_id, template_id, version, starts_on, ends_on, pillars, commercial_terms, ftsi_name, ftsi_title, school_name, school_title, body, status, signed_on, agreed_at)
select tests.school('b'), (select id from public.mou_templates where status = 'approved'), 1, tests.today() - 300, tests.today() + 45, '{1}', 'Terms', 'A', 'B', 'C', 'D', 'Text', 'signed', tests.today() - 300, now();
select is(app.onboarding_reminders(), 1, 'Operations is reminded before an MOU ends');
select is(app.onboarding_reminders(), 0, 'once');
select is((select path from public.notifications where event = 'mou_ending'), '/admin/mous/' || tests.school('b'), 'with a link to the school''s MOU');

select * from finish();
rollback;
