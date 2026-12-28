-- =============================================================================
-- FTSI OS Migration 0002: All 45 Release 1 tables (Chapter 5 of Blueprint)
-- Strictly counts-and-links only: NO student names, contacts, photos, or logins.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 5.2 Schools (created first so school_id foreign keys resolve cleanly)
-- -----------------------------------------------------------------------------

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  board text not null,
  city text not null,
  state text not null,
  address text,
  udise_code text,
  status text not null default 'prospect'
    check (status in ('prospect', 'onboarding', 'active', 'paused', 'closed')),
  timezone text not null default 'Asia/Kolkata',
  registered_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

create unique index idx_schools_udise_unique
  on public.schools (udise_code)
  where udise_code is not null;

-- -----------------------------------------------------------------------------
-- 5.1 People and access (6 tables)
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  digest_enabled boolean not null default true,
  is_active boolean not null default true,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

create table public.internal_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'programme', 'ops', 'mentor')),
  starts_on date not null default current_date,
  ends_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (ends_on is null or ends_on >= starts_on)
);

create unique index idx_internal_roles_active_unique
  on public.internal_roles (user_id, role)
  where is_active = true and ends_on is null;
create index idx_internal_roles_user on public.internal_roles (user_id);

create table public.school_memberships (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  user_id uuid not null references public.profiles(id),
  role text not null check (role in ('principal', 'coordinator', 'pillar_lead', 'teacher')),
  starts_on date not null default current_date,
  ends_on date,
  status text not null default 'active' check (status in ('active', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  check (ends_on is null or ends_on >= starts_on)
);

create unique index idx_school_memberships_one_principal
  on public.school_memberships (school_id)
  where role = 'principal' and status = 'active';
create unique index idx_school_memberships_one_coordinator
  on public.school_memberships (school_id)
  where role = 'coordinator' and status = 'active';
create unique index idx_school_memberships_active_user_role
  on public.school_memberships (school_id, user_id, role)
  where status = 'active';
create index idx_school_memberships_school on public.school_memberships (school_id);
create index idx_school_memberships_user on public.school_memberships (user_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id),
  email text not null,
  full_name text,
  role text not null check (
    role in (
      'admin', 'programme', 'ops', 'mentor',
      'principal', 'coordinator', 'pillar_lead', 'teacher'
    )
  ),
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (
    (role in ('admin', 'programme', 'ops', 'mentor') and school_id is null)
    or (role in ('principal', 'coordinator', 'pillar_lead', 'teacher') and school_id is not null)
  )
);

create index idx_invitations_school on public.invitations (school_id);
create index idx_invitations_email on public.invitations (lower(email));

create table public.approval_delegations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  from_user_id uuid not null references public.profiles(id),
  to_user_id uuid not null references public.profiles(id),
  starts_on date not null,
  ends_on date not null,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (ends_on > starts_on),
  check (from_user_id <> to_user_id)
);

create index idx_approval_delegations_school on public.approval_delegations (school_id);
create index idx_approval_delegations_from on public.approval_delegations (from_user_id);
create index idx_approval_delegations_to on public.approval_delegations (to_user_id);

create table public.support_grants (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  user_id uuid not null references public.profiles(id),
  reason text not null check (char_length(trim(reason)) >= 10),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);

create index idx_support_grants_school on public.support_grants (school_id);
create index idx_support_grants_user on public.support_grants (user_id);

-- -----------------------------------------------------------------------------
-- 5.3 Programme reference data (7 tables)
-- -----------------------------------------------------------------------------

create table public.pillars (
  id uuid primary key default gen_random_uuid(),
  number int not null unique check (number between 1 and 6),
  name text not null,
  short_name text not null,
  sort_order int not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

create table public.audit_questions (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id),
  version text not null,
  position int not null check (position between 1 and 3),
  text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (pillar_id, version, position)
);
create index idx_audit_questions_pillar on public.audit_questions (pillar_id);

create table public.pillar_level_texts (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id),
  version text not null,
  level int not null check (level between 1 and 4),
  title text not null,
  description text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (pillar_id, version, level)
);
create index idx_pillar_level_texts_pillar on public.pillar_level_texts (pillar_id);

create table public.activity_templates (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id),
  version text not null,
  title text not null,
  type text not null,
  suggested_month int check (suggested_month between 1 and 12),
  support_level text not null check (support_level in ('guide', 'assist', 'deliver')),
  description text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create index idx_activity_templates_pillar on public.activity_templates (pillar_id);

create table public.capsules (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id),
  version text not null,
  title text not null,
  grade_from int not null check (grade_from between 1 and 12),
  grade_to int not null check (grade_to between 1 and 12),
  is_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (grade_to >= grade_from)
);
create index idx_capsules_pillar on public.capsules (pillar_id);

create table public.target_templates (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid not null references public.pillars(id),
  version text not null,
  key text not null,
  label text not null,
  unit text not null,
  suggested_value numeric not null,
  scorecard_area_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (version, key)
);
create index idx_target_templates_pillar on public.target_templates (pillar_id);

create table public.evidence_requirements (
  id uuid primary key default gen_random_uuid(),
  pillar_id uuid references public.pillars(id),
  version text not null,
  key text not null,
  label text not null,
  requires_link_for_student_media boolean not null default false,
  sort_order int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (version, key)
);
create index idx_evidence_requirements_pillar on public.evidence_requirements (pillar_id);

-- -----------------------------------------------------------------------------
-- 5.2 Remaining school setup tables (6 tables; schools already created above)
-- -----------------------------------------------------------------------------

create table public.academic_sessions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  label text not null,
  starts_on date not null,
  ends_on date not null,
  status text not null default 'planned' check (status in ('planned', 'active', 'closed')),
  teacher_count int not null default 0 check (teacher_count >= 0),
  student_count int not null default 0 check (student_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  unique (school_id, label),
  check (ends_on > starts_on)
);

create unique index idx_academic_sessions_one_active
  on public.academic_sessions (school_id)
  where status = 'active';
create index idx_academic_sessions_school on public.academic_sessions (school_id);

create table public.class_sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  grade int not null check (grade between 1 and 12),
  section text not null,
  girls_count int not null default 0 check (girls_count >= 0),
  boys_count int not null default 0 check (boys_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  unique (session_id, grade, section),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_class_sections_school on public.class_sections (school_id);
create index idx_class_sections_session on public.class_sections (session_id);

create table public.mentor_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  mentor_id uuid not null references public.profiles(id),
  starts_on date not null,
  ends_on date,
  status text not null default 'proposed' check (status in ('proposed', 'active', 'ended')),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  handover_note text,
  end_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  check (ends_on is null or ends_on >= starts_on)
);

create unique index idx_mentor_assignments_one_active
  on public.mentor_assignments (school_id)
  where status = 'active';
create index idx_mentor_assignments_school on public.mentor_assignments (school_id);
create index idx_mentor_assignments_mentor on public.mentor_assignments (mentor_id);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  bucket text not null,
  path text not null,
  name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  scan_status text not null default 'pending' check (scan_status in ('pending', 'clean', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id)
);
create index idx_files_school on public.files (school_id);

create table public.onboarding_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  key text not null,
  label text not null,
  is_mandatory boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'completed', 'waived')),
  completed_by uuid references public.profiles(id),
  completed_at timestamptz,
  file_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, key),
  foreign key (school_id, file_id) references public.files(school_id, id)
);
create index idx_onboarding_items_school on public.onboarding_items (school_id);
create index idx_onboarding_items_file on public.onboarding_items (file_id);

create table public.pillar_leads (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  pillar_id uuid not null references public.pillars(id),
  user_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (session_id, pillar_id),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_pillar_leads_school on public.pillar_leads (school_id);
create index idx_pillar_leads_session on public.pillar_leads (session_id);
create index idx_pillar_leads_pillar on public.pillar_leads (pillar_id);
create index idx_pillar_leads_user on public.pillar_leads (user_id);

-- Rule [E, T7]: One person can lead at most two pillars in a session
create or replace function app.enforce_max_two_pillar_leads()
returns trigger
language plpgsql
as $$
declare
  v_count int;
begin
  select count(*) into v_count
  from public.pillar_leads
  where session_id = new.session_id
    and user_id = new.user_id
    and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);

  if v_count >= 2 then
    raise exception 'A person may lead at most two pillars in a single academic session'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger trg_pillar_leads_max_two
  before insert or update on public.pillar_leads
  for each row execute function app.enforce_max_two_pillar_leads();

create table public.club_chapters (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  name text not null,
  teacher_champion_id uuid references public.profiles(id),
  meeting_day text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_club_chapters_school on public.club_chapters (school_id);
create index idx_club_chapters_session on public.club_chapters (session_id);
create index idx_club_chapters_teacher on public.club_chapters (teacher_champion_id);

-- -----------------------------------------------------------------------------
-- 5.4 Audit and plan (7 tables)
-- -----------------------------------------------------------------------------

create table public.audits (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  kind text not null check (kind in ('baseline', 'endline')),
  question_version text not null,
  status text not null default 'draft'
    check (status in ('draft', 'verified', 'principal_signed', 'locked')),
  visit_on date,
  due_on date,
  gaps text[] not null default '{}',
  return_reason text,
  signed_by_principal_id uuid references public.profiles(id),
  signed_by_principal_at timestamptz,
  signed_by_mentor_id uuid references public.profiles(id),
  signed_by_mentor_at timestamptz,
  locked_at timestamptz,
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id),
  check (array_length(gaps, 1) is null or array_length(gaps, 1) <= 3)
);

create unique index idx_audits_one_current
  on public.audits (session_id, kind)
  where is_current = true;
create index idx_audits_school on public.audits (school_id);
create index idx_audits_session on public.audits (session_id);

create table public.audit_answers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  audit_id uuid not null,
  question_id uuid not null references public.audit_questions(id),
  answer text not null check (answer in ('yes', 'partly', 'no')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (audit_id, question_id),
  foreign key (school_id, audit_id) references public.audits(school_id, id),
  check (answer = 'yes' or coalesce(char_length(trim(note)), 0) > 0)
);
create index idx_audit_answers_school on public.audit_answers (school_id);
create index idx_audit_answers_audit on public.audit_answers (audit_id);
create index idx_audit_answers_question on public.audit_answers (question_id);

create table public.audit_levels (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  audit_id uuid not null,
  pillar_id uuid not null references public.pillars(id),
  level int not null check (level between 1 and 4),
  suggested_level int check (suggested_level between 1 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (audit_id, pillar_id),
  foreign key (school_id, audit_id) references public.audits(school_id, id)
);
create index idx_audit_levels_school on public.audit_levels (school_id);
create index idx_audit_levels_audit on public.audit_levels (audit_id);
create index idx_audit_levels_pillar on public.audit_levels (pillar_id);

create table public.survey_totals (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  audit_id uuid not null,
  survey text not null check (survey in ('teacher_ai', 'student_ai', 'student_cyber')),
  respondents int not null check (respondents >= 5),
  average_score numeric(5,2) not null check (average_score between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (audit_id, survey),
  foreign key (school_id, audit_id) references public.audits(school_id, id)
);
create index idx_survey_totals_school on public.survey_totals (school_id);
create index idx_survey_totals_audit on public.survey_totals (audit_id);

create table public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  starts_on date not null,
  ends_on date not null,
  kind text not null check (kind in ('exam', 'holiday', 'event', 'practical')),
  label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id),
  check (ends_on >= starts_on)
);
create index idx_blocked_dates_school on public.blocked_dates (school_id);
create index idx_blocked_dates_session on public.blocked_dates (session_id);

create table public.annual_plans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  version int not null default 1,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'superseded')),
  goals text[] not null default '{}',
  starts_later_pillars jsonb not null default '{}',
  submitted_at timestamptz,
  decided_by uuid references public.profiles(id),
  decided_on_behalf_of uuid references public.profiles(id),
  decided_at timestamptz,
  return_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  unique (session_id, version),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);

create unique index idx_annual_plans_one_approved
  on public.annual_plans (session_id)
  where status = 'approved';
create index idx_annual_plans_school on public.annual_plans (school_id);
create index idx_annual_plans_session on public.annual_plans (session_id);

create table public.plan_targets (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  plan_id uuid not null,
  target_template_id uuid not null references public.target_templates(id),
  agreed_value numeric not null check (agreed_value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (plan_id, target_template_id),
  foreign key (school_id, plan_id) references public.annual_plans(school_id, id)
);
create index idx_plan_targets_school on public.plan_targets (school_id);
create index idx_plan_targets_plan on public.plan_targets (plan_id);
create index idx_plan_targets_template on public.plan_targets (target_template_id);

-- -----------------------------------------------------------------------------
-- 5.5 Activities and evidence (6 remaining tables; files created above)
-- -----------------------------------------------------------------------------

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  plan_id uuid,
  pillar_id uuid not null references public.pillars(id),
  type text not null,
  title text not null check (char_length(trim(title)) between 5 and 100),
  objective text not null check (char_length(trim(objective)) between 10 and 300),
  planned_on date not null,
  start_time time,
  venue text check (venue is null or char_length(venue) <= 80),
  teacher_id uuid not null references public.profiles(id),
  support_level text not null check (support_level in ('guide', 'assist', 'deliver')),
  capsule_id uuid references public.capsules(id),
  is_staff_or_parent boolean not null default false,
  clash_override_reason text,
  status text not null default 'draft'
    check (
      status in (
        'draft', 'submitted', 'approved',
        'report_due', 'report_submitted', 'accepted', 'cancelled'
      )
    ),
  approved_by uuid references public.profiles(id),
  approved_on_behalf_of uuid references public.profiles(id),
  approved_at timestamptz,
  return_reason text,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id),
  foreign key (school_id, plan_id) references public.annual_plans(school_id, id)
);

-- Required composite index from Section 5.8
create index idx_activities_school_status_planned on public.activities (school_id, status, planned_on);
create index idx_activities_session on public.activities (session_id);
create index idx_activities_plan on public.activities (plan_id);
create index idx_activities_pillar on public.activities (pillar_id);
create index idx_activities_teacher on public.activities (teacher_id);
create index idx_activities_capsule on public.activities (capsule_id);

create table public.activity_sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  activity_id uuid not null,
  class_section_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (activity_id, class_section_id),
  foreign key (school_id, activity_id) references public.activities(school_id, id) on delete cascade,
  foreign key (school_id, class_section_id) references public.class_sections(school_id, id)
);
create index idx_activity_sections_school on public.activity_sections (school_id);
create index idx_activity_sections_activity on public.activity_sections (activity_id);
create index idx_activity_sections_class on public.activity_sections (class_section_id);

create table public.activity_checks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  activity_id uuid not null,
  key text not null check (key in ('approval', 'room_devices', 'consent', 'safety_plan')),
  is_done boolean not null default false,
  not_needed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (activity_id, key),
  foreign key (school_id, activity_id) references public.activities(school_id, id) on delete cascade
);
create index idx_activity_checks_school on public.activity_checks (school_id);
create index idx_activity_checks_activity on public.activity_checks (activity_id);

create table public.activity_reports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  activity_id uuid not null unique,
  conducted_on date not null,
  girls int not null default 0 check (girls >= 0),
  boys int not null default 0 check (boys >= 0),
  teachers int not null default 0 check (teachers >= 0),
  guests int not null default 0 check (guests >= 0),
  total_attendance int generated always as (girls + boys + teachers + guests) stored,
  outcome_text text not null,
  what_students_learnt text,
  what_to_change text,
  rating int check (rating is null or rating between 1 and 5),
  quiz_average numeric(5,2) check (quiz_average is null or quiz_average between 0 and 100),
  quiz_respondents int check (quiz_respondents is null or quiz_respondents >= 0),
  due_on date not null,
  first_submitted_at timestamptz,
  submitted_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'accepted', 'returned')),
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  foreign key (school_id, activity_id) references public.activities(school_id, id)
);

-- Required composite index from Section 5.8
create index idx_activity_reports_school_status_due on public.activity_reports (school_id, status, due_on);
create index idx_activity_reports_activity on public.activity_reports (activity_id);

create table public.evidence_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  requirement_id uuid references public.evidence_requirements(id),
  activity_id uuid,
  title text not null,
  evidence_on date not null,
  storage text not null check (storage in ('link', 'file', 'held_at_school')),
  url text,
  file_id uuid,
  has_student_media boolean not null default false,
  consent_confirmed boolean not null default false,
  status text not null default 'added' check (status in ('added', 'accepted', 'returned')),
  review_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id),
  foreign key (school_id, activity_id) references public.activities(school_id, id),
  foreign key (school_id, file_id) references public.files(school_id, id),
  -- Safe links only: https:// required
  check (url is null or url ~* '^https://'),
  -- BR-10: Student media must be a link with consent confirmed, never uploaded
  check (
    not has_student_media
    or (storage = 'link' and file_id is null and url is not null and consent_confirmed = true)
  )
);
create index idx_evidence_items_school on public.evidence_items (school_id);
create index idx_evidence_items_session on public.evidence_items (session_id);
create index idx_evidence_items_requirement on public.evidence_items (requirement_id);
create index idx_evidence_items_activity on public.evidence_items (activity_id);
create index idx_evidence_items_file on public.evidence_items (file_id);

create table public.lab_period_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  week_starts_on date not null,
  timetabled int not null check (timetabled >= 0),
  used int not null check (used >= 0 and used <= timetabled),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (session_id, week_starts_on),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_lab_period_logs_school on public.lab_period_logs (school_id);
create index idx_lab_period_logs_session on public.lab_period_logs (session_id);

-- -----------------------------------------------------------------------------
-- 5.6 Reviews and scores (8 tables)
-- -----------------------------------------------------------------------------

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  mentor_id uuid not null references public.profiles(id),
  held_on date not null,
  done text not null,
  due text not null,
  blocked text not null,
  next_step text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create index idx_check_ins_school on public.check_ins (school_id);
create index idx_check_ins_mentor on public.check_ins (mentor_id);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  mentor_id uuid not null references public.profiles(id),
  month date not null,
  planned_on date not null,
  held_on date,
  observation text,
  status text not null default 'planned' check (status in ('planned', 'held', 'closed')),
  principal_agreed_by uuid references public.profiles(id),
  principal_agreed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  unique (school_id, month),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_visits_school on public.visits (school_id);
create index idx_visits_session on public.visits (session_id);
create index idx_visits_mentor on public.visits (mentor_id);

create table public.visit_pillar_notes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  visit_id uuid not null,
  pillar_id uuid not null references public.pillars(id),
  planned_count int not null default 0 check (planned_count >= 0),
  done_count int not null default 0 check (done_count >= 0),
  main_result text,
  help_needed text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (visit_id, pillar_id),
  foreign key (school_id, visit_id) references public.visits(school_id, id) on delete cascade
);
create index idx_visit_pillar_notes_school on public.visit_pillar_notes (school_id);
create index idx_visit_pillar_notes_visit on public.visit_pillar_notes (visit_id);
create index idx_visit_pillar_notes_pillar on public.visit_pillar_notes (pillar_id);

create table public.actions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  source_type text not null check (source_type in ('audit', 'check_in', 'visit', 'scorecard', 'manual')),
  source_id uuid,
  title text not null,
  owner_id uuid not null references public.profiles(id),
  due_on date not null,
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

-- Required composite index from Section 5.8
create index idx_actions_school_status_due on public.actions (school_id, status, due_on);
create index idx_actions_owner on public.actions (owner_id);

create table public.recovery_plans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  pillar_id uuid not null references public.pillars(id),
  quarter text not null check (quarter in ('q1', 'q2', 'q3', 'q4')),
  cause text not null,
  owner_id uuid not null references public.profiles(id),
  starts_on date not null,
  due_on date not null,
  expected_result text not null,
  status text not null default 'open' check (status in ('open', 'achieved', 'missed', 'replaced')),
  actual_result text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id),
  -- BR-12: Due date within 30 days of start
  check (due_on >= starts_on and due_on <= starts_on + 30)
);
create index idx_recovery_plans_school on public.recovery_plans (school_id);
create index idx_recovery_plans_session on public.recovery_plans (session_id);
create index idx_recovery_plans_pillar on public.recovery_plans (pillar_id);
create index idx_recovery_plans_owner on public.recovery_plans (owner_id);

create table public.indicator_entries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  quarter text not null check (quarter in ('q1', 'q2', 'q3', 'q4')),
  key text not null,
  numerator numeric not null check (numerator >= 0),
  denominator numeric check (denominator is null or denominator >= 0),
  source_note text,
  confirmed_by uuid references public.profiles(id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (session_id, quarter, key),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_indicator_entries_school on public.indicator_entries (school_id);
create index idx_indicator_entries_session on public.indicator_entries (session_id);

create table public.scorecards (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  session_id uuid not null,
  period text not null check (period in ('start', 'q1', 'q2', 'q3', 'q4')),
  version int not null default 1,
  status text not null default 'draft' check (status in ('draft', 'ready', 'signed', 'released')),
  answers jsonb not null default '{}',
  return_reason text,
  correction_reason text,
  principal_signed_by uuid references public.profiles(id),
  principal_signed_at timestamptz,
  mentor_signed_by uuid references public.profiles(id),
  mentor_signed_at timestamptz,
  released_by uuid references public.profiles(id),
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (school_id, id),
  unique (session_id, period, version),
  foreign key (school_id, session_id) references public.academic_sessions(school_id, id)
);
create index idx_scorecards_school on public.scorecards (school_id);
create index idx_scorecards_session on public.scorecards (session_id);

create table public.scorecard_values (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id),
  scorecard_id uuid not null,
  area_key text not null check (
    area_key in (
      'teacher_competency',
      'student_learning',
      'cyber_safety_awareness',
      'ai_in_teaching',
      'innovation_projects',
      'lab_utilisation',
      'industry_engagement'
    )
  ),
  value numeric(10,4),
  numerator numeric(12,4),
  denominator numeric(12,4),
  target_value numeric(12,4),
  is_complete boolean not null default false,
  calculated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  unique (scorecard_id, area_key),
  foreign key (school_id, scorecard_id) references public.scorecards(school_id, id) on delete cascade
);
create index idx_scorecard_values_school on public.scorecard_values (school_id);
create index idx_scorecard_values_scorecard on public.scorecard_values (scorecard_id);

-- -----------------------------------------------------------------------------
-- 5.7 System (3 tables)
-- -----------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  school_id uuid references public.schools(id),
  event text not null,
  title text not null,
  path text not null,
  priority text not null default 'normal' check (priority in ('normal', 'high')),
  read_at timestamptz,
  emailed_at timestamptz,
  dedupe_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
create index idx_notifications_user on public.notifications (user_id, read_at);
create index idx_notifications_school on public.notifications (school_id);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  school_id uuid references public.schools(id),
  action text not null,
  entity text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index idx_audit_log_school on public.audit_log (school_id, at desc);
create index idx_audit_log_entity on public.audit_log (entity, entity_id);

create trigger trg_audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function app.prevent_mutation();

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value jsonb not null,
  changed_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);

-- -----------------------------------------------------------------------------
-- Attach updated_at triggers to all mutable tables (44 tables; audit_log is append-only)
-- -----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'schools', 'profiles', 'internal_roles', 'school_memberships',
    'invitations', 'approval_delegations', 'support_grants',
    'pillars', 'audit_questions', 'pillar_level_texts', 'activity_templates',
    'capsules', 'target_templates', 'evidence_requirements',
    'academic_sessions', 'class_sections', 'mentor_assignments', 'files',
    'onboarding_items', 'pillar_leads', 'club_chapters',
    'audits', 'audit_answers', 'audit_levels', 'survey_totals',
    'blocked_dates', 'annual_plans', 'plan_targets',
    'activities', 'activity_sections', 'activity_checks', 'activity_reports',
    'evidence_items', 'lab_period_logs',
    'check_ins', 'visits', 'visit_pillar_notes', 'actions',
    'recovery_plans', 'indicator_entries', 'scorecards', 'scorecard_values',
    'notifications', 'settings'
  ]
  loop
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function app.set_updated_at();',
      t, t
    );
  end loop;
end $$;
