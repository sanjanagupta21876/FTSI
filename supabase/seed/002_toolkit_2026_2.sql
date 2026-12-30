-- =============================================================================
-- FTSI Toolkit reference data, version 2026.2
-- Run after 001_reference_data.sql. Safe to run again.
-- Uses the exact wording of the FTSI School Implementation Toolkit. The rows of
-- version 2026.1 stay as they are, so audits already started keep their questions.
-- =============================================================================

begin;

-- Readiness audit: 18 questions
with q(pillar_num, position, text) as (values
    (1, 1, 'Do we have written rules for using AI?'),
    (1, 2, 'Do teachers use AI tools in lessons?'),
    (1, 3, 'Do we have working devices and internet for each class?'),
    (2, 1, 'Do we have a cyber safety policy and a response team?'),
    (2, 2, 'Does every class get cyber safety lessons?'),
    (2, 3, 'Have we held a parent session in the last year?'),
    (3, 1, 'Is our Innovation Council formed and registered?'),
    (3, 2, 'Is the lab used every week?'),
    (3, 3, 'Are activity reports filed on time?'),
    (4, 1, 'Do students know the basics of IPR?'),
    (4, 2, 'Do good ideas get mentoring after the science fair?'),
    (4, 3, 'Has any team pitched outside the school?'),
    (5, 1, 'Do we have active industry or university partners?'),
    (5, 2, 'Did students go on a learning visit this year?'),
    (5, 3, 'Do students record what they learn on visits?'),
    (6, 1, 'Do we have a yearly staff training plan?'),
    (6, 2, 'Do we keep training hours for each teacher?'),
    (6, 3, 'Do we publish a newsletter or magazine?')
)
insert into public.audit_questions (pillar_id, version, position, text)
select p.id, '2026.2', q.position, q.text
from q join public.pillars p on p.number = q.pillar_num
on conflict (pillar_id, version, position) do nothing;

-- Pillar levels: 24 texts
with lv(pillar_num, level, title, description) as (values
    (1, 1, 'Starting', 'No common AI rules or training'),
    (1, 2, 'Developing', 'Policy ready, some teachers trained'),
    (1, 3, 'Established', 'AI lessons run every month'),
    (1, 4, 'Leading', 'Teachers train others, students explain AI use'),
    (2, 1, 'Starting', 'One-time awareness talks'),
    (2, 2, 'Developing', 'Policy and response team ready'),
    (2, 3, 'Established', 'All classes complete capsules'),
    (2, 4, 'Leading', 'Club runs campaigns for the community'),
    (3, 1, 'Starting', 'Lab used only for events'),
    (3, 2, 'Developing', 'Council formed, lab timetable ready'),
    (3, 3, 'Established', 'Lab used weekly, all reports filed'),
    (3, 4, 'Leading', 'Students solve real problems, school mentors others'),
    (4, 1, 'Starting', 'Ideas stop at the science fair'),
    (4, 2, 'Developing', 'Idea sheets and basics session done'),
    (4, 3, 'Established', 'Teams mentored, IPR checked'),
    (4, 4, 'Leading', 'Teams reach exhibitions or an incubator'),
    (5, 1, 'Starting', 'Rare visits, no records'),
    (5, 2, 'Developing', 'Partner list and one visit done'),
    (5, 3, 'Established', 'Regular talks, visits and records'),
    (5, 4, 'Leading', 'Partners return each year with real projects'),
    (6, 1, 'Starting', 'Training not recorded'),
    (6, 2, 'Developing', 'Training plan and records begun'),
    (6, 3, 'Established', 'Evidence filed every month'),
    (6, 4, 'Leading', 'Staff lead training, growth shown with data')
)
insert into public.pillar_level_texts (pillar_id, version, level, title, description)
select p.id, '2026.2', lv.level, lv.title, lv.description
from lv join public.pillars p on p.number = lv.pillar_num
on conflict (pillar_id, version, level) do nothing;

-- Measures: 18 rows. Suggested values and scorecard areas are unchanged.
with t(pillar_num, key, label, unit, suggested_value, area_key) as (values
    (1, 'p1_teachers_certified', 'Teachers with AI certification', '%', 40, 'teacher_competency'),
    (1, 'p1_certified_monthly_lesson', 'Certified teachers adding a lesson each month', '%', 80, 'ai_in_teaching'),
    (1, 'p1_students_capsules', 'Students completing AI capsules', '%', 90, null),
    (2, 'p2_teachers_certified', 'Teachers with cyber certification', '%', 40, 'teacher_competency'),
    (2, 'p2_students_capsules', 'Class sections completing the required cyber capsules', '%', 95, 'cyber_safety_awareness'),
    (2, 'p2_quiz_rise', 'Rise in cyber quiz score, start to end', 'points', 20, 'student_learning'),
    (3, 'p3_council_reported', 'SIC calendar activities reported', '%', 100, null),
    (3, 'p3_lab_utilisation', 'Timetabled lab periods used', '%', 80, 'lab_utilisation'),
    (3, 'p3_tested_prototypes', 'Prototypes tested by users', 'count', 10, 'innovation_projects'),
    (4, 'p4_teams_mentored', 'Teams in pre-incubation mentoring', 'count', 5, null),
    (4, 'p4_ideas_ipr_checked', 'Ideas checked for IPR', 'count', 10, null),
    (4, 'p4_teams_pitching', 'Teams that pitch to an outside jury', 'count', 5, null),
    (5, 'p5_industry_visits', 'Industry and campus visits', 'count', 2, 'industry_engagement'),
    (5, 'p5_expert_talks', 'Expert talks held', 'count', 3, 'industry_engagement'),
    (5, 'p5_career_records', 'Participating students with a career record', '%', 80, null),
    (6, 'p6_staff_attending', 'Staff attending planned sessions', '%', 80, null),
    (6, 'p6_newsletters', 'Newsletter issues published', 'count', 4, null),
    (6, 'p6_reports_on_time', 'Activity reports filed on time', '%', 90, null)
)
insert into public.target_templates (pillar_id, version, key, label, unit, suggested_value, scorecard_area_key)
select p.id, '2026.2', t.key, t.label, t.unit, t.suggested_value, t.area_key
from t join public.pillars p on p.number = t.pillar_num
on conflict (version, key) do nothing;

-- Evidence checklist: 28 rows, 4 for each pillar and 4 for the whole school
with e(pillar_num, key, label, student_media, sort_order) as (values
    (1, 'ev_p1_ai_policy', 'AI use policy', false, 1),
    (1, 'ev_p1_teacher_certs', 'Teacher certificates', false, 2),
    (1, 'ev_p1_lesson_bank', 'AI lesson-plan bank', false, 3),
    (1, 'ev_p1_project_log', 'AI project log', true, 4),
    (2, 'ev_p2_cyber_policy', 'Cyber safety policy and contact chart', false, 5),
    (2, 'ev_p2_capsule_records', 'Capsule attendance and quiz scores (totals only)', false, 6),
    (2, 'ev_p2_parent_session', 'Parent session records', false, 7),
    (2, 'ev_p2_cyber_month', 'Cyber Month report', true, 8),
    (3, 'ev_p3_council_list', 'Council list and meeting minutes (held at school)', true, 9),
    (3, 'ev_p3_sic_reports', 'SIC activity reports', false, 10),
    (3, 'ev_p3_lab_log', 'Lab timetable and usage log', false, 11),
    (3, 'ev_p3_prototypes', 'Prototype photos and test notes', true, 12),
    (4, 'ev_p4_idea_register', 'Idea register (held at school)', true, 13),
    (4, 'ev_p4_business_models', 'One-page business models', false, 14),
    (4, 'ev_p4_ipr_notes', 'IPR notes or filing receipts', false, 15),
    (4, 'ev_p4_pitch_scores', 'Pitch day scores', false, 16),
    (5, 'ev_p5_partner_list', 'Partner list', false, 17),
    (5, 'ev_p5_visit_reports', 'Visit and expert talk reports', true, 18),
    (5, 'ev_p5_internship_diaries', 'Internship diaries (held at school)', true, 19),
    (5, 'ev_p5_career_records', 'Student career records (held at school)', true, 20),
    (6, 'ev_p6_training_plan', 'Staff training plan and hours', false, 21),
    (6, 'ev_p6_newsletters', 'Newsletters and magazine', false, 22),
    (6, 'ev_p6_skill_projects', 'Student skill projects', true, 23),
    (6, 'ev_p6_recognition', 'Recognition list', false, 24),
    (null::int, 'ev_ws_baseline_audit', 'Readiness audit, April', false, 25),
    (null::int, 'ev_ws_pillar_levels', 'Pillar levels, April and March', false, 26),
    (null::int, 'ev_ws_scorecards_pack', 'Four quarterly scorecards', false, 27),
    (null::int, 'ev_ws_impact_summary', 'One-page impact summary', false, 28)
)
insert into public.evidence_requirements (pillar_id, version, key, label, requires_link_for_student_media, sort_order)
select p.id, '2026.2', e.key, e.label, e.student_media, e.sort_order
from e left join public.pillars p on p.number = e.pillar_num
on conflict (version, key) do nothing;

-- Capsules keep their content under the new version
insert into public.capsules (pillar_id, version, title, grade_from, grade_to, is_required)
select c.pillar_id, '2026.2', c.title, c.grade_from, c.grade_to, c.is_required
from public.capsules c
where c.version = '2026.1'
  and not exists (
    select 1 from public.capsules x
    where x.pillar_id = c.pillar_id and x.version = '2026.2' and x.title = c.title
  );

-- Make 2026.2 current and use the Toolkit's four review questions
insert into public.settings (key, value, changed_reason) values
  ('programme_version', '{"current": "2026.2"}'::jsonb, 'Toolkit wording'),
  ('principal_scorecard_questions', '{"version": "2026.2", "questions": [{"key": "q1", "text": "What improved, and what is the proof?"}, {"key": "q2", "text": "Which pillar is behind, and why?"}, {"key": "q3", "text": "What will the school do next?"}, {"key": "q4", "text": "What help do we need from FTSI?"}]}'::jsonb, 'Toolkit page 22 wording')
on conflict (key) do update set value = excluded.value, changed_reason = excluded.changed_reason;

commit;
