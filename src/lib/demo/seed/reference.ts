import type {
  DemoAuditQuestion,
  DemoEvidenceRequirement,
  DemoPlanTarget,
  DemoSetting,
  DemoState,
} from "../types";

/** Programme reference data. Mirrors supabase/seed/001_reference_data.sql (toolkit version 2026.1). */
export const AUDIT_QUESTIONS: DemoAuditQuestion[] = [
  { id: "q-1-1", pillarNumber: 1, position: 1, text: "Written rules exist for using AI responsibly in the school." },
  { id: "q-1-2", pillarNumber: 1, position: 2, text: "Teachers actively use AI tools inside regular lessons." },
  { id: "q-1-3", pillarNumber: 1, position: 3, text: "Working devices and reliable internet are available for each class." },
  { id: "q-2-1", pillarNumber: 2, position: 1, text: "A cyber-safety policy and named response team are in place." },
  { id: "q-2-2", pillarNumber: 2, position: 2, text: "Every class receives scheduled cyber-safety awareness lessons." },
  { id: "q-2-3", pillarNumber: 2, position: 3, text: "A parent cyber-safety session was held in the last academic year." },
  { id: "q-3-1", pillarNumber: 3, position: 1, text: "The Student Innovation Council (SIC) is formed and registered." },
  { id: "q-3-2", pillarNumber: 3, position: 2, text: "The innovation lab is used every week on a regular timetable." },
  { id: "q-3-3", pillarNumber: 3, position: 3, text: "Activity reports are consistently filed on time." },
  { id: "q-4-1", pillarNumber: 4, position: 1, text: "Students understand the fundamentals of Intellectual Property Rights (IPR)." },
  { id: "q-4-2", pillarNumber: 4, position: 2, text: "Promising ideas receive structured mentoring after the science fair." },
  { id: "q-4-3", pillarNumber: 4, position: 3, text: "At least one student team has pitched outside the school." },
  { id: "q-5-1", pillarNumber: 5, position: 1, text: "Active industry or higher-education institution partners are engaged." },
  { id: "q-5-2", pillarNumber: 5, position: 2, text: "Students completed a structured learning visit this year." },
  { id: "q-5-3", pillarNumber: 5, position: 3, text: "Students record reflections on what they learn from external sessions." },
  { id: "q-6-1", pillarNumber: 6, position: 1, text: "A yearly staff training and capacity-building plan is in place." },
  { id: "q-6-2", pillarNumber: 6, position: 2, text: "Training hours are tracked systematically for each teacher." },
  { id: "q-6-3", pillarNumber: 6, position: 3, text: "A school newsletter or innovation magazine is published." },
];

export const EVIDENCE_REQUIREMENTS: DemoEvidenceRequirement[] = [
  { id: "er-1", pillarNumber: 1, key: "ev_p1_ai_policy", label: "School AI use policy", requiresLinkForStudentMedia: false },
  { id: "er-2", pillarNumber: 1, key: "ev_p1_teacher_certs", label: "AI teacher certificates register", requiresLinkForStudentMedia: false },
  { id: "er-3", pillarNumber: 1, key: "ev_p1_lesson_bank", label: "AI lesson-plan bank", requiresLinkForStudentMedia: false },
  { id: "er-4", pillarNumber: 1, key: "ev_p1_project_log", label: "AI project log", requiresLinkForStudentMedia: true },
  { id: "er-5", pillarNumber: 2, key: "ev_p2_cyber_policy", label: "Cyber-safety policy and response team contact chart", requiresLinkForStudentMedia: false },
  { id: "er-6", pillarNumber: 2, key: "ev_p2_capsule_records", label: "Cyber capsule attendance counts and quiz score totals", requiresLinkForStudentMedia: false },
  { id: "er-7", pillarNumber: 2, key: "ev_p2_parent_session", label: "Parent cyber-safety session records", requiresLinkForStudentMedia: false },
  { id: "er-8", pillarNumber: 2, key: "ev_p2_cyber_month", label: "Cyber Month campaign summary report", requiresLinkForStudentMedia: true },
  { id: "er-9", pillarNumber: 3, key: "ev_p3_council_list", label: "Student Innovation Council charter and role list (held at school)", requiresLinkForStudentMedia: true },
  { id: "er-10", pillarNumber: 3, key: "ev_p3_council_minutes", label: "Council meeting minutes", requiresLinkForStudentMedia: false },
  { id: "er-11", pillarNumber: 3, key: "ev_p3_sic_reports", label: "SIC activity reports summary", requiresLinkForStudentMedia: false },
  { id: "er-12", pillarNumber: 3, key: "ev_p3_lab_log", label: "Lab timetable and weekly utilisation log", requiresLinkForStudentMedia: false },
  { id: "er-13", pillarNumber: 3, key: "ev_p3_prototypes", label: "Prototype links and test notes", requiresLinkForStudentMedia: true },
  { id: "er-14", pillarNumber: 4, key: "ev_p4_idea_register", label: "Student idea register (school-held link)", requiresLinkForStudentMedia: true },
  { id: "er-15", pillarNumber: 4, key: "ev_p4_business_models", label: "One-page business model summaries", requiresLinkForStudentMedia: false },
  { id: "er-16", pillarNumber: 4, key: "ev_p4_ipr_notes", label: "IPR review notes or filing receipts", requiresLinkForStudentMedia: false },
  { id: "er-17", pillarNumber: 4, key: "ev_p4_pitch_scores", label: "Pitch day evaluation scores", requiresLinkForStudentMedia: false },
  { id: "er-18", pillarNumber: 5, key: "ev_p5_partner_list", label: "Active industry and institution partner list", requiresLinkForStudentMedia: false },
  { id: "er-19", pillarNumber: 5, key: "ev_p5_visit_reports", label: "Industry visit and expert talk summary reports", requiresLinkForStudentMedia: true },
  { id: "er-20", pillarNumber: 5, key: "ev_p5_internship_diaries", label: "Internship diaries (school-held link)", requiresLinkForStudentMedia: true },
  { id: "er-21", pillarNumber: 5, key: "ev_p5_career_records", label: "Student career records index (school-held link)", requiresLinkForStudentMedia: true },
  { id: "er-22", pillarNumber: 6, key: "ev_p6_training_plan", label: "Annual staff training plan and hours log", requiresLinkForStudentMedia: false },
  { id: "er-23", pillarNumber: 6, key: "ev_p6_newsletters", label: "School newsletters and innovation magazine", requiresLinkForStudentMedia: false },
  { id: "er-24", pillarNumber: 6, key: "ev_p6_skill_projects", label: "Skill projects showcase index", requiresLinkForStudentMedia: true },
  { id: "er-25", pillarNumber: 6, key: "ev_p6_recognition", label: "School and staff recognition list", requiresLinkForStudentMedia: false },
  { id: "er-26", pillarNumber: null, key: "ev_ws_baseline_audit", label: "Signed April baseline readiness audit", requiresLinkForStudentMedia: false },
  { id: "er-27", pillarNumber: null, key: "ev_ws_pillar_levels", label: "Locked pillar maturity levels summary", requiresLinkForStudentMedia: false },
  { id: "er-28", pillarNumber: null, key: "ev_ws_scorecards_pack", label: "Four signed quarterly scorecards and one-page impact summary", requiresLinkForStudentMedia: false },
];

export function makePlanTargets(agreedOverrides: Record<string, number> = {}): DemoPlanTarget[] {
  const templates: Array<Omit<DemoPlanTarget, "id" | "agreedValue">> = [
    { pillarNumber: 1, key: "p1_teachers_certified", label: "Teachers completing AI certification", unit: "%", suggestedValue: 40, scorecardAreaKey: "teacher_competency" },
    { pillarNumber: 1, key: "p1_certified_monthly_lesson", label: "Certified teachers adding a monthly AI lesson", unit: "%", suggestedValue: 80, scorecardAreaKey: "ai_in_teaching" },
    { pillarNumber: 1, key: "p1_students_capsules", label: "Eligible classes completing AI capsules", unit: "%", suggestedValue: 90 },
    { pillarNumber: 2, key: "p2_teachers_certified", label: "Teachers completing Cyber-Safety certification", unit: "%", suggestedValue: 40, scorecardAreaKey: "teacher_competency" },
    { pillarNumber: 2, key: "p2_students_capsules", label: "Eligible sections completing required cyber capsules", unit: "%", suggestedValue: 95, scorecardAreaKey: "cyber_safety_awareness" },
    { pillarNumber: 2, key: "p2_quiz_rise", label: "Average cyber-safety quiz score rise", unit: "points", suggestedValue: 20, scorecardAreaKey: "student_learning" },
    { pillarNumber: 3, key: "p3_council_reported", label: "Council activities reported on time", unit: "%", suggestedValue: 100 },
    { pillarNumber: 3, key: "p3_lab_utilisation", label: "Timetabled lab periods utilised", unit: "%", suggestedValue: 80, scorecardAreaKey: "lab_utilisation" },
    { pillarNumber: 3, key: "p3_tested_prototypes", label: "Innovation projects with a tested prototype", unit: "count", suggestedValue: 10, scorecardAreaKey: "innovation_projects" },
    { pillarNumber: 4, key: "p4_teams_mentored", label: "Startup teams mentored", unit: "count", suggestedValue: 5 },
    { pillarNumber: 4, key: "p4_ideas_ipr_checked", label: "Student ideas IPR-checked", unit: "count", suggestedValue: 10 },
    { pillarNumber: 4, key: "p4_teams_pitching", label: "Teams pitching at showcase or incubator", unit: "count", suggestedValue: 5 },
    { pillarNumber: 5, key: "p5_industry_visits", label: "Industry or institution learning visits", unit: "count", suggestedValue: 2, scorecardAreaKey: "industry_engagement" },
    { pillarNumber: 5, key: "p5_expert_talks", label: "Expert talks and mentor sessions", unit: "count", suggestedValue: 3, scorecardAreaKey: "industry_engagement" },
    { pillarNumber: 5, key: "p5_career_records", label: "Participants with a documented career record", unit: "%", suggestedValue: 80 },
    { pillarNumber: 6, key: "p6_staff_attending", label: "Staff attending planned capacity sessions", unit: "%", suggestedValue: 80 },
    { pillarNumber: 6, key: "p6_newsletters", label: "School newsletters or innovation magazines", unit: "count", suggestedValue: 4 },
    { pillarNumber: 6, key: "p6_reports_on_time", label: "Activity reports submitted on time", unit: "%", suggestedValue: 90 },
  ];

  return templates.map((t) => ({
    ...t,
    id: `tgt-${t.key}`,
    agreedValue: agreedOverrides[t.key] ?? t.suggestedValue,
  }));
}

export const PILLAR_LEVELS: DemoState["pillarLevelDescriptions"] = [
  { pillarNumber: 1, level: 1, title: "Starting", description: "No common rules or formal teacher training on AI yet." },
  { pillarNumber: 1, level: 2, title: "Developing", description: "AI policy is ready and some teachers have begun training." },
  { pillarNumber: 1, level: 3, title: "Established", description: "Scheduled AI lessons run every month across classes." },
  { pillarNumber: 1, level: 4, title: "Leading", description: "Teachers train peers; students clearly explain responsible AI use." },
  { pillarNumber: 2, level: 1, title: "Starting", description: "Awareness is limited to one-time talks." },
  { pillarNumber: 2, level: 2, title: "Developing", description: "Cyber-safety policy and response team are ready." },
  { pillarNumber: 2, level: 3, title: "Established", description: "All eligible classes complete required cyber-safety capsules." },
  { pillarNumber: 2, level: 4, title: "Leading", description: "Student clubs lead cyber-safety campaigns for the community." },
  { pillarNumber: 3, level: 1, title: "Starting", description: "Lab is used only for occasional events." },
  { pillarNumber: 3, level: 2, title: "Developing", description: "Innovation Council is formed and lab timetable is ready." },
  { pillarNumber: 3, level: 3, title: "Established", description: "Lab runs weekly and all activity reports are filed on time." },
  { pillarNumber: 3, level: 4, title: "Leading", description: "Teams solve real problems and the school mentors peer schools." },
  { pillarNumber: 4, level: 1, title: "Starting", description: "Student ideas stop at the annual science fair." },
  { pillarNumber: 4, level: 2, title: "Developing", description: "Structured idea sheets and IPR basics are introduced." },
  { pillarNumber: 4, level: 3, title: "Established", description: "Teams are mentored and ideas undergo IPR checks." },
  { pillarNumber: 4, level: 4, title: "Leading", description: "Student teams reach external exhibitions or incubators." },
  { pillarNumber: 5, level: 1, title: "Starting", description: "External visits are rare with no formal records." },
  { pillarNumber: 5, level: 2, title: "Developing", description: "Partner list is ready and at least one visit is complete." },
  { pillarNumber: 5, level: 3, title: "Established", description: "Regular talks, visits and career records are maintained." },
  { pillarNumber: 5, level: 4, title: "Leading", description: "Partners return consistently to support real projects." },
  { pillarNumber: 6, level: 1, title: "Starting", description: "Staff training is not systematically recorded." },
  { pillarNumber: 6, level: 2, title: "Developing", description: "Training plan and teacher hour records have begun." },
  { pillarNumber: 6, level: 3, title: "Established", description: "Evidence and records are filed monthly without gaps." },
  { pillarNumber: 6, level: 4, title: "Leading", description: "Staff lead training sessions; growth is demonstrated with data." },
];

export const SETTINGS: DemoSetting[] = [
  { key: "working_days", label: "Working week for due dates", description: "Default working days used to calculate report deadlines.", value: "Monday to Saturday (3 working days)", updatedAt: "2026-04-01" },
  { key: "programme_version", label: "Active toolkit version", description: "Reference version used for new readiness audits and targets.", value: "2026.1", updatedAt: "2026-04-01" },
  { key: "pillar_behind_rule", label: "Behind-plan flag threshold", description: "Flags a pillar when 2+ reports are >5 working days late or score <80% target.", value: "2 late reports (>5 days) OR <80% target", updatedAt: "2026-04-01" },
  { key: "privacy_policy", label: "Release 1 student privacy mode", description: "Enforces counts-and-links-only storage; student accounts disabled.", value: "Enabled (strict counts-and-links only)", updatedAt: "2026-04-01" },
];

export const ONBOARDING_ITEMS: Array<{ key: string; label: string; isMandatory: boolean }> = [
  { key: "agreement_signed", label: "Signed school programme agreement on file", isMandatory: true },
  { key: "principal_assigned", label: "Principal invited and active", isMandatory: true },
  { key: "coordinator_assigned", label: "FTSI Coordinator appointed and active", isMandatory: true },
  { key: "session_opened", label: "Active academic session configured with aggregate counts", isMandatory: true },
  { key: "classes_added", label: "Class sections entered (aggregate boys/girls counts)", isMandatory: true },
  { key: "mentor_assigned", label: "FTSI Mentor assignment approved by Programme Director", isMandatory: true },
  { key: "launch_date_set", label: "Programme launch date agreed with school leadership", isMandatory: true },
  { key: "policy_acknowledged", label: "Counts-and-links student privacy policy acknowledged", isMandatory: false },
];

export const ACTIVITY_CHECKS = [
  { key: "approval", label: "School approval obtained" },
  { key: "room_devices", label: "Room and working devices checked" },
  { key: "consent", label: "Parental consent collected where needed" },
  { key: "safety_plan", label: "Safety and supervision plan ready" },
] as const;

export const SCORECARD_QUESTIONS = [
  { key: "q1", text: "What improved most strongly for students this quarter?" },
  { key: "q2", text: "Which pillar fell behind plan and why?" },
  { key: "q3", text: "What support does the school need from Merapath next quarter?" },
  { key: "q4", text: "Which single action is the school leadership committing to next quarter?" },
] as const;
