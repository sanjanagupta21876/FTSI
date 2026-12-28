-- =============================================================================
-- FTSI OS Reference Data Seed (Version: 2026.1)
-- Blueprint Chapter 15: 6 pillars, 18 audit questions, 24 level texts,
-- 18 target templates, 28 evidence checklist items, standard capsules & settings.
--
-- Note: Wording reflects the summary tables in Chapter 15 of the blueprint.
-- Replace with exact verbatim FTSI Toolkit wording (T9-T26) before pilot launch.
-- =============================================================================

-- 1. Six Pillars
insert into public.pillars (number, name, short_name, sort_order) values
  (1, 'AI-Enabled School', 'AI', 1),
  (2, 'Cyber-Safe School', 'Cyber', 2),
  (3, 'Innovation and SIC Excellence', 'Innovation', 3),
  (4, 'Startup, IPR and Incubation', 'Startup & IPR', 4),
  (5, 'Industry and Institution Connect', 'Industry', 5),
  (6, 'Capacity Building and Recognition', 'Capacity', 6)
on conflict (number) do update set
  name = excluded.name,
  short_name = excluded.short_name,
  sort_order = excluded.sort_order;

-- 2. Readiness Audit Questions (18 rows per version; 3 per pillar)
with q(pillar_num, position, text) as (
  values
    (1, 1, 'Written rules exist for using AI responsibly in the school.'),
    (1, 2, 'Teachers actively use AI tools inside regular lessons.'),
    (1, 3, 'Working devices and reliable internet are available for each class.'),
    (2, 1, 'A cyber-safety policy and named response team are in place.'),
    (2, 2, 'Every class receives scheduled cyber-safety awareness lessons.'),
    (2, 3, 'A parent cyber-safety session was held in the last academic year.'),
    (3, 1, 'The Student Innovation Council (SIC) is formed and registered.'),
    (3, 2, 'The innovation lab is used every week on a regular timetable.'),
    (3, 3, 'Activity reports are consistently filed on time.'),
    (4, 1, 'Students understand the fundamentals of Intellectual Property Rights (IPR).'),
    (4, 2, 'Promising ideas receive structured mentoring after the science fair.'),
    (4, 3, 'At least one student team has pitched outside the school.'),
    (5, 1, 'Active industry or higher-education institution partners are engaged.'),
    (5, 2, 'Students completed a structured learning visit this year.'),
    (5, 3, 'Students record reflections on what they learn from external sessions.'),
    (6, 1, 'A yearly staff training and capacity-building plan is in place.'),
    (6, 2, 'Training hours are tracked systematically for each teacher.'),
    (6, 3, 'A school newsletter or innovation magazine is published.')
)
insert into public.audit_questions (pillar_id, version, position, text)
select p.id, '2026.1', q.position, q.text
from q join public.pillars p on p.number = q.pillar_num
on conflict (pillar_id, version, position) do nothing;

-- 3. Pillar Level Descriptions (24 rows per version; 4 levels per pillar)
with lv(pillar_num, level, title, description) as (
  values
    (1, 1, 'Starting', 'No common rules or formal teacher training on AI yet.'),
    (1, 2, 'Developing', 'AI policy is ready and some teachers have begun training.'),
    (1, 3, 'Established', 'Scheduled AI lessons run every month across classes.'),
    (1, 4, 'Leading', 'Teachers train peers; students clearly explain responsible AI use.'),
    (2, 1, 'Starting', 'Awareness is limited to one-time talks.'),
    (2, 2, 'Developing', 'Cyber-safety policy and response team are ready.'),
    (2, 3, 'Established', 'All eligible classes complete required cyber-safety capsules.'),
    (2, 4, 'Leading', 'Student clubs lead cyber-safety campaigns for the community.'),
    (3, 1, 'Starting', 'Lab is used only for occasional events.'),
    (3, 2, 'Developing', 'Innovation Council is formed and lab timetable is ready.'),
    (3, 3, 'Established', 'Lab runs weekly and all activity reports are filed on time.'),
    (3, 4, 'Leading', 'Teams solve real problems and the school mentors peer schools.'),
    (4, 1, 'Starting', 'Student ideas stop at the annual science fair.'),
    (4, 2, 'Developing', 'Structured idea sheets and IPR basics are introduced.'),
    (4, 3, 'Established', 'Teams are mentored and ideas undergo IPR checks.'),
    (4, 4, 'Leading', 'Student teams reach external exhibitions or incubators.'),
    (5, 1, 'Starting', 'External visits are rare with no formal records.'),
    (5, 2, 'Developing', 'Partner list is ready and at least one visit is complete.'),
    (5, 3, 'Established', 'Regular talks, visits and career records are maintained.'),
    (5, 4, 'Leading', 'Partners return consistently to support real projects.'),
    (6, 1, 'Starting', 'Staff training is not systematically recorded.'),
    (6, 2, 'Developing', 'Training plan and teacher hour records have begun.'),
    (6, 3, 'Established', 'Evidence and records are filed monthly without gaps.'),
    (6, 4, 'Leading', 'Staff lead training sessions; growth is demonstrated with data.')
)
insert into public.pillar_level_texts (pillar_id, version, level, title, description)
select p.id, '2026.1', lv.level, lv.title, lv.description
from lv join public.pillars p on p.number = lv.pillar_num
on conflict (pillar_id, version, level) do nothing;

-- 4. Target Templates (18 rows per version; 3 per pillar)
with t(pillar_num, key, label, unit, suggested_value, area_key) as (
  values
    (1, 'p1_teachers_certified', 'Teachers completing AI certification', '%', 40, 'teacher_competency'),
    (1, 'p1_certified_monthly_lesson', 'Certified teachers adding a monthly AI lesson', '%', 80, 'ai_in_teaching'),
    (1, 'p1_students_capsules', 'Eligible classes completing AI capsules', '%', 90, null),
    (2, 'p2_teachers_certified', 'Teachers completing Cyber-Safety certification', '%', 40, 'teacher_competency'),
    (2, 'p2_students_capsules', 'Eligible sections completing required cyber capsules', '%', 95, 'cyber_safety_awareness'),
    (2, 'p2_quiz_rise', 'Average cyber-safety quiz score rise', 'points', 20, 'student_learning'),
    (3, 'p3_council_reported', 'Council activities reported on time', '%', 100, null),
    (3, 'p3_lab_utilisation', 'Timetabled lab periods utilised', '%', 80, 'lab_utilisation'),
    (3, 'p3_tested_prototypes', 'Innovation projects with a tested prototype', 'count', 10, 'innovation_projects'),
    (4, 'p4_teams_mentored', 'Startup teams mentored', 'count', 5, null),
    (4, 'p4_ideas_ipr_checked', 'Student ideas IPR-checked', 'count', 10, null),
    (4, 'p4_teams_pitching', 'Teams pitching at showcase or incubator', 'count', 5, null),
    (5, 'p5_industry_visits', 'Industry or institution learning visits', 'count', 2, 'industry_engagement'),
    (5, 'p5_expert_talks', 'Expert talks and mentor sessions', 'count', 3, 'industry_engagement'),
    (5, 'p5_career_records', 'Participants with a documented career record', '%', 80, null),
    (6, 'p6_staff_attending', 'Staff attending planned capacity sessions', '%', 80, null),
    (6, 'p6_newsletters', 'School newsletters or innovation magazines', 'count', 4, null),
    (6, 'p6_reports_on_time', 'Activity reports submitted on time', '%', 90, null)
)
insert into public.target_templates (pillar_id, version, key, label, unit, suggested_value, scorecard_area_key)
select p.id, '2026.1', t.key, t.label, t.unit, t.suggested_value, t.area_key
from t join public.pillars p on p.number = t.pillar_num
on conflict (version, key) do nothing;

-- 5. Evidence Checklist (28 rows; null pillar_num = Whole school)
with e(pillar_num, key, label, student_media, sort_order) as (
  values
    (1, 'ev_p1_ai_policy', 'School AI use policy', false, 1),
    (1, 'ev_p1_teacher_certs', 'AI teacher certificates register', false, 2),
    (1, 'ev_p1_lesson_bank', 'AI lesson-plan bank', false, 3),
    (1, 'ev_p1_project_log', 'AI project log', true, 4),
    (2, 'ev_p2_cyber_policy', 'Cyber-safety policy and response team contact chart', false, 5),
    (2, 'ev_p2_capsule_records', 'Cyber capsule attendance counts and quiz score totals', false, 6),
    (2, 'ev_p2_parent_session', 'Parent cyber-safety session records', false, 7),
    (2, 'ev_p2_cyber_month', 'Cyber Month campaign summary report', true, 8),
    (3, 'ev_p3_council_list', 'Student Innovation Council charter and role list (held at school)', true, 9),
    (3, 'ev_p3_council_minutes', 'Council meeting minutes', false, 10),
    (3, 'ev_p3_sic_reports', 'SIC activity reports summary', false, 11),
    (3, 'ev_p3_lab_log', 'Lab timetable and weekly utilisation log', false, 12),
    (3, 'ev_p3_prototypes', 'Prototype links and test notes', true, 13),
    (4, 'ev_p4_idea_register', 'Student idea register (school-held link)', true, 14),
    (4, 'ev_p4_business_models', 'One-page business model summaries', false, 15),
    (4, 'ev_p4_ipr_notes', 'IPR review notes or filing receipts', false, 16),
    (4, 'ev_p4_pitch_scores', 'Pitch day evaluation scores', false, 17),
    (5, 'ev_p5_partner_list', 'Active industry and institution partner list', false, 18),
    (5, 'ev_p5_visit_reports', 'Industry visit and expert talk summary reports', true, 19),
    (5, 'ev_p5_internship_diaries', 'Internship diaries (school-held link)', true, 20),
    (5, 'ev_p5_career_records', 'Student career records index (school-held link)', true, 21),
    (6, 'ev_p6_training_plan', 'Annual staff training plan and hours log', false, 22),
    (6, 'ev_p6_newsletters', 'School newsletters and innovation magazine', false, 23),
    (6, 'ev_p6_skill_projects', 'Skill projects showcase index', true, 24),
    (6, 'ev_p6_recognition', 'School and staff recognition list', false, 25),
    (null, 'ev_ws_baseline_audit', 'Signed April baseline readiness audit', false, 26),
    (null, 'ev_ws_pillar_levels', 'Locked pillar maturity levels summary', false, 27),
    (null, 'ev_ws_scorecards_pack', 'Four signed quarterly scorecards and one-page impact summary', false, 28)
)
insert into public.evidence_requirements (pillar_id, version, key, label, requires_link_for_student_media, sort_order)
select p.id, '2026.1', e.key, e.label, e.student_media, e.sort_order
from e left join public.pillars p on p.number = e.pillar_num
on conflict (version, key) do nothing;

-- 6. Standard Capsules (for student learning & cyber coverage scorecard areas)
with c(pillar_num, title, grade_from, grade_to, is_required) as (
  values
    (1, 'AI Foundations & Responsible Use Capsule', 6, 12, true),
    (2, 'Cyber-Safety Essentials Capsule 1: Digital Hygiene', 6, 12, true),
    (2, 'Cyber-Safety Essentials Capsule 2: Online Threats & Reporting', 6, 12, true)
)
insert into public.capsules (pillar_id, version, title, grade_from, grade_to, is_required)
select p.id, '2026.1', c.title, c.grade_from, c.grade_to, c.is_required
from c join public.pillars p on p.number = c.pillar_num
where not exists (
  select 1 from public.capsules x
  where x.pillar_id = p.id and x.version = '2026.1' and x.title = c.title
);

-- 7. System Settings (stored as data, not code per Section 2.2 rule 5)
insert into public.settings (key, value, changed_reason) values
  ('working_days', '{"days": [1,2,3,4,5,6], "report_due_working_days": 3}'::jsonb, 'Default D5 Mon-Sat working week'),
  ('programme_version', '{"current": "2026.1"}'::jsonb, 'Initial Release 1 toolkit version'),
  ('pillar_behind_rule', '{"late_reports_threshold": 2, "late_working_days": 5, "score_pct_threshold": 80}'::jsonb, 'Default D7 behind rule (Section 7.6)'),
  ('privacy_policy', '{"counts_and_links_only": true, "student_accounts_enabled": false, "max_upload_bytes": 10485760}'::jsonb, 'Release 1 privacy gate (D2)'),
  ('principal_scorecard_questions', '{"version":"2026.1","questions":[{"key":"q1","text":"What improved most strongly for students this quarter?"},{"key":"q2","text":"Which pillar fell behind plan and why?"},{"key":"q3","text":"What support does the school need from Merapath next quarter?"},{"key":"q4","text":"Which single action is the school leadership committing to next quarter?"}]}'::jsonb, 'Placeholder pending verbatim Toolkit T22 questions')
on conflict (key) do nothing;
