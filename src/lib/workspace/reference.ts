import type {
  AuditQuestionRecord,
  EvidenceRequirementRecord,
  PlanTargetRecord,
  SettingRecord,
  WorkspaceState,
} from "@/lib/workspace/types";

/** Programme reference data. Mirrors supabase/seed/002_toolkit_2026_2.sql (Toolkit wording). */
export const AUDIT_QUESTIONS: AuditQuestionRecord[] = [
  { id: "q-1-1", pillarNumber: 1, position: 1, text: "Do we have written rules for using AI?" },
  { id: "q-1-2", pillarNumber: 1, position: 2, text: "Do teachers use AI tools in lessons?" },
  { id: "q-1-3", pillarNumber: 1, position: 3, text: "Do we have working devices and internet for each class?" },
  { id: "q-2-1", pillarNumber: 2, position: 1, text: "Do we have a cyber safety policy and a response team?" },
  { id: "q-2-2", pillarNumber: 2, position: 2, text: "Does every class get cyber safety lessons?" },
  { id: "q-2-3", pillarNumber: 2, position: 3, text: "Have we held a parent session in the last year?" },
  { id: "q-3-1", pillarNumber: 3, position: 1, text: "Is our Innovation Council formed and registered?" },
  { id: "q-3-2", pillarNumber: 3, position: 2, text: "Is the lab used every week?" },
  { id: "q-3-3", pillarNumber: 3, position: 3, text: "Are activity reports filed on time?" },
  { id: "q-4-1", pillarNumber: 4, position: 1, text: "Do students know the basics of IPR?" },
  { id: "q-4-2", pillarNumber: 4, position: 2, text: "Do good ideas get mentoring after the science fair?" },
  { id: "q-4-3", pillarNumber: 4, position: 3, text: "Has any team pitched outside the school?" },
  { id: "q-5-1", pillarNumber: 5, position: 1, text: "Do we have active industry or university partners?" },
  { id: "q-5-2", pillarNumber: 5, position: 2, text: "Did students go on a learning visit this year?" },
  { id: "q-5-3", pillarNumber: 5, position: 3, text: "Do students record what they learn on visits?" },
  { id: "q-6-1", pillarNumber: 6, position: 1, text: "Do we have a yearly staff training plan?" },
  { id: "q-6-2", pillarNumber: 6, position: 2, text: "Do we keep training hours for each teacher?" },
  { id: "q-6-3", pillarNumber: 6, position: 3, text: "Do we publish a newsletter or magazine?" },
];

export const EVIDENCE_REQUIREMENTS: EvidenceRequirementRecord[] = [
  { id: "er-1", pillarNumber: 1, key: "ev_p1_ai_policy", label: "AI use policy", requiresLinkForStudentMedia: false },
  { id: "er-2", pillarNumber: 1, key: "ev_p1_teacher_certs", label: "Teacher certificates", requiresLinkForStudentMedia: false },
  { id: "er-3", pillarNumber: 1, key: "ev_p1_lesson_bank", label: "AI lesson-plan bank", requiresLinkForStudentMedia: false },
  { id: "er-4", pillarNumber: 1, key: "ev_p1_project_log", label: "AI project log", requiresLinkForStudentMedia: true },
  { id: "er-5", pillarNumber: 2, key: "ev_p2_cyber_policy", label: "Cyber safety policy and contact chart", requiresLinkForStudentMedia: false },
  { id: "er-6", pillarNumber: 2, key: "ev_p2_capsule_records", label: "Capsule attendance and quiz scores (totals only)", requiresLinkForStudentMedia: false },
  { id: "er-7", pillarNumber: 2, key: "ev_p2_parent_session", label: "Parent session records", requiresLinkForStudentMedia: false },
  { id: "er-8", pillarNumber: 2, key: "ev_p2_cyber_month", label: "Cyber Month report", requiresLinkForStudentMedia: true },
  { id: "er-9", pillarNumber: 3, key: "ev_p3_council_list", label: "Council list and meeting minutes (held at school)", requiresLinkForStudentMedia: true },
  { id: "er-10", pillarNumber: 3, key: "ev_p3_sic_reports", label: "SIC activity reports", requiresLinkForStudentMedia: false },
  { id: "er-11", pillarNumber: 3, key: "ev_p3_lab_log", label: "Lab timetable and usage log", requiresLinkForStudentMedia: false },
  { id: "er-12", pillarNumber: 3, key: "ev_p3_prototypes", label: "Prototype photos and test notes", requiresLinkForStudentMedia: true },
  { id: "er-13", pillarNumber: 4, key: "ev_p4_idea_register", label: "Idea register (held at school)", requiresLinkForStudentMedia: true },
  { id: "er-14", pillarNumber: 4, key: "ev_p4_business_models", label: "One-page business models", requiresLinkForStudentMedia: false },
  { id: "er-15", pillarNumber: 4, key: "ev_p4_ipr_notes", label: "IPR notes or filing receipts", requiresLinkForStudentMedia: false },
  { id: "er-16", pillarNumber: 4, key: "ev_p4_pitch_scores", label: "Pitch day scores", requiresLinkForStudentMedia: false },
  { id: "er-17", pillarNumber: 5, key: "ev_p5_partner_list", label: "Partner list", requiresLinkForStudentMedia: false },
  { id: "er-18", pillarNumber: 5, key: "ev_p5_visit_reports", label: "Visit and expert talk reports", requiresLinkForStudentMedia: true },
  { id: "er-19", pillarNumber: 5, key: "ev_p5_internship_diaries", label: "Internship diaries (held at school)", requiresLinkForStudentMedia: true },
  { id: "er-20", pillarNumber: 5, key: "ev_p5_career_records", label: "Student career records (held at school)", requiresLinkForStudentMedia: true },
  { id: "er-21", pillarNumber: 6, key: "ev_p6_training_plan", label: "Staff training plan and hours", requiresLinkForStudentMedia: false },
  { id: "er-22", pillarNumber: 6, key: "ev_p6_newsletters", label: "Newsletters and magazine", requiresLinkForStudentMedia: false },
  { id: "er-23", pillarNumber: 6, key: "ev_p6_skill_projects", label: "Student skill projects", requiresLinkForStudentMedia: true },
  { id: "er-24", pillarNumber: 6, key: "ev_p6_recognition", label: "Recognition list", requiresLinkForStudentMedia: false },
  { id: "er-25", pillarNumber: null, key: "ev_ws_baseline_audit", label: "Readiness audit, April", requiresLinkForStudentMedia: false },
  { id: "er-26", pillarNumber: null, key: "ev_ws_pillar_levels", label: "Pillar levels, April and March", requiresLinkForStudentMedia: false },
  { id: "er-27", pillarNumber: null, key: "ev_ws_scorecards_pack", label: "Four quarterly scorecards", requiresLinkForStudentMedia: false },
  { id: "er-28", pillarNumber: null, key: "ev_ws_impact_summary", label: "One-page impact summary", requiresLinkForStudentMedia: false },
];

export function makePlanTargets(agreedOverrides: Record<string, number> = {}): PlanTargetRecord[] {
  const templates: Array<Omit<PlanTargetRecord, "id" | "agreedValue">> = [
    { pillarNumber: 1, key: "p1_teachers_certified", label: "Teachers with AI certification", unit: "%", suggestedValue: 40, scorecardAreaKey: "teacher_competency" },
    { pillarNumber: 1, key: "p1_certified_monthly_lesson", label: "Certified teachers adding a lesson each month", unit: "%", suggestedValue: 80, scorecardAreaKey: "ai_in_teaching" },
    { pillarNumber: 1, key: "p1_students_capsules", label: "Students completing AI capsules", unit: "%", suggestedValue: 90 },
    { pillarNumber: 2, key: "p2_teachers_certified", label: "Teachers with cyber certification", unit: "%", suggestedValue: 40, scorecardAreaKey: "teacher_competency" },
    { pillarNumber: 2, key: "p2_students_capsules", label: "Class sections completing the required cyber capsules", unit: "%", suggestedValue: 95, scorecardAreaKey: "cyber_safety_awareness" },
    { pillarNumber: 2, key: "p2_quiz_rise", label: "Rise in cyber quiz score, start to end", unit: "points", suggestedValue: 20, scorecardAreaKey: "student_learning" },
    { pillarNumber: 3, key: "p3_council_reported", label: "SIC calendar activities reported", unit: "%", suggestedValue: 100 },
    { pillarNumber: 3, key: "p3_lab_utilisation", label: "Timetabled lab periods used", unit: "%", suggestedValue: 80, scorecardAreaKey: "lab_utilisation" },
    { pillarNumber: 3, key: "p3_tested_prototypes", label: "Prototypes tested by users", unit: "count", suggestedValue: 10, scorecardAreaKey: "innovation_projects" },
    { pillarNumber: 4, key: "p4_teams_mentored", label: "Teams in pre-incubation mentoring", unit: "count", suggestedValue: 5 },
    { pillarNumber: 4, key: "p4_ideas_ipr_checked", label: "Ideas checked for IPR", unit: "count", suggestedValue: 10 },
    { pillarNumber: 4, key: "p4_teams_pitching", label: "Teams that pitch to an outside jury", unit: "count", suggestedValue: 5 },
    { pillarNumber: 5, key: "p5_industry_visits", label: "Industry and campus visits", unit: "count", suggestedValue: 2, scorecardAreaKey: "industry_engagement" },
    { pillarNumber: 5, key: "p5_expert_talks", label: "Expert talks held", unit: "count", suggestedValue: 3, scorecardAreaKey: "industry_engagement" },
    { pillarNumber: 5, key: "p5_career_records", label: "Participating students with a career record", unit: "%", suggestedValue: 80 },
    { pillarNumber: 6, key: "p6_staff_attending", label: "Staff attending planned sessions", unit: "%", suggestedValue: 80 },
    { pillarNumber: 6, key: "p6_newsletters", label: "Newsletter issues published", unit: "count", suggestedValue: 4 },
    { pillarNumber: 6, key: "p6_reports_on_time", label: "Activity reports filed on time", unit: "%", suggestedValue: 90 },
  ];

  return templates.map((t) => ({
    ...t,
    id: `tgt-${t.key}`,
    agreedValue: agreedOverrides[t.key] ?? t.suggestedValue,
  }));
}

export const PILLAR_LEVELS: WorkspaceState["pillarLevelDescriptions"] = [
  { pillarNumber: 1, level: 1, title: "Starting", description: "No common AI rules or training" },
  { pillarNumber: 1, level: 2, title: "Developing", description: "Policy ready, some teachers trained" },
  { pillarNumber: 1, level: 3, title: "Established", description: "AI lessons run every month" },
  { pillarNumber: 1, level: 4, title: "Leading", description: "Teachers train others, students explain AI use" },
  { pillarNumber: 2, level: 1, title: "Starting", description: "One-time awareness talks" },
  { pillarNumber: 2, level: 2, title: "Developing", description: "Policy and response team ready" },
  { pillarNumber: 2, level: 3, title: "Established", description: "All classes complete capsules" },
  { pillarNumber: 2, level: 4, title: "Leading", description: "Club runs campaigns for the community" },
  { pillarNumber: 3, level: 1, title: "Starting", description: "Lab used only for events" },
  { pillarNumber: 3, level: 2, title: "Developing", description: "Council formed, lab timetable ready" },
  { pillarNumber: 3, level: 3, title: "Established", description: "Lab used weekly, all reports filed" },
  { pillarNumber: 3, level: 4, title: "Leading", description: "Students solve real problems, school mentors others" },
  { pillarNumber: 4, level: 1, title: "Starting", description: "Ideas stop at the science fair" },
  { pillarNumber: 4, level: 2, title: "Developing", description: "Idea sheets and basics session done" },
  { pillarNumber: 4, level: 3, title: "Established", description: "Teams mentored, IPR checked" },
  { pillarNumber: 4, level: 4, title: "Leading", description: "Teams reach exhibitions or an incubator" },
  { pillarNumber: 5, level: 1, title: "Starting", description: "Rare visits, no records" },
  { pillarNumber: 5, level: 2, title: "Developing", description: "Partner list and one visit done" },
  { pillarNumber: 5, level: 3, title: "Established", description: "Regular talks, visits and records" },
  { pillarNumber: 5, level: 4, title: "Leading", description: "Partners return each year with real projects" },
  { pillarNumber: 6, level: 1, title: "Starting", description: "Training not recorded" },
  { pillarNumber: 6, level: 2, title: "Developing", description: "Training plan and records begun" },
  { pillarNumber: 6, level: 3, title: "Established", description: "Evidence filed every month" },
  { pillarNumber: 6, level: 4, title: "Leading", description: "Staff lead training, growth shown with data" },
];

export const SETTINGS: SettingRecord[] = [
  { key: "working_days", label: "Working week for due dates", description: "Default working days used to calculate report deadlines.", value: "Monday to Saturday (3 working days)", updatedAt: "2026-04-01" },
  { key: "programme_version", label: "Active toolkit version", description: "Reference version used for new readiness audits and targets.", value: "2026.2", updatedAt: "2026-04-01" },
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
  { key: "q1", text: "What improved, and what is the proof?" },
  { key: "q2", text: "Which pillar is behind, and why?" },
  { key: "q3", text: "What will the school do next?" },
  { key: "q4", text: "What help do we need from FTSI?" },
] as const;
