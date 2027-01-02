import type {
  ActivityStatus,
  AuditStatus,
  EvidenceStatus,
  PlanStatus,
  ReportStatus,
  SchoolStatus,
  ScorecardStatus,
} from "@/lib/constants/pillars";
import type { AppRole, InternalRole, SchoolRole } from "@/lib/constants/roles";
import type { CalculatedMetric, ScorecardAreaKey } from "@/features/scorecards/calculations";
import type { PillarProgress, ProgressWeights } from "@/features/scorecards/pillar-progress";
import type { Registration, SchoolProfile } from "@/features/registrations/types";
import type { Quarter } from "@/lib/programme-year";

/** Who is acting, and in which role. */
export type ActingAs = {
  userId: string;
  role: AppRole;
  schoolId: string | null;
};

export type UserRecord = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  digestEnabled: boolean;
  internalRoles: InternalRole[];
  memberships: Array<{
    id: string;
    schoolId: string;
    role: SchoolRole;
    status: "active" | "ended";
    startsOn: string;
    endsOn: string | null;
  }>;
  isActive: boolean;
};

export type OnboardingItemRecord = {
  id: string;
  schoolId: string;
  key: string;
  label: string;
  isMandatory: boolean;
  status: "pending" | "completed" | "waived";
  completedBy?: string;
  completedAt?: string;
};

export type ClassSectionRecord = {
  id: string;
  schoolId: string;
  grade: number;
  section: string;
  girlsCount: number;
  boysCount: number;
};

export type ClubChapterRecord = {
  id: string;
  schoolId: string;
  name: string;
  teacherChampionId: string;
  meetingDay: string;
};

export type PillarLeadRecord = {
  schoolId: string;
  pillarNumber: number;
  userId: string;
};

export type SchoolRecord = {
  id: string;
  name: string;
  board: string;
  city: string;
  state: string;
  udiseCode: string;
  status: SchoolStatus;
  registeredOn: string;
  /** The launch meeting with teachers and parents. */
  launchOn?: string;
  sessionLabel: string;
  sessionStartsOn: string;
  sessionEndsOn: string;
  teacherCount: number;
  studentCount: number;
  onboardingItems: OnboardingItemRecord[];
  classSections: ClassSectionRecord[];
  clubChapters: ClubChapterRecord[];
  pillarLeads: PillarLeadRecord[];
  /** Up to three goals for the next session, written at the year end. */
  nextGoals?: string[];
  /** The goals written at the end of the last session. The new year plan starts from them. */
  carriedGoals?: string[];
  /** A new session was started and nobody has checked its classes and staff yet. */
  needsYearCheck?: boolean;
  /** What the school said about itself when it registered. */
  profile?: SchoolProfile;
  /** Every session of this school, newest first. */
  years?: Array<{ id: string; label: string; isOpen: boolean }>;
  /** Set while someone reads a closed session. Nothing can be saved then. */
  viewingYear?: string;
};

export type MentorAssignmentRecord = {
  id: string;
  schoolId: string;
  mentorId: string;
  startsOn: string;
  endsOn: string | null;
  status: "proposed" | "active" | "ended";
  approvedBy?: string;
  handoverNote?: string;
};

export type InvitationRecord = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  schoolId: string | null;
  expiresAt: string;
  /** Prepared: made when a registration was approved, and not sent yet. */
  status: "prepared" | "pending" | "expired" | "accepted" | "revoked";
  createdAt: string;
};

export type AuditQuestionRecord = {
  id: string;
  pillarNumber: number;
  position: 1 | 2 | 3;
  text: string;
};

export type AuditAnswerRecord = {
  questionId: string;
  answer: "yes" | "partly" | "no";
  note: string;
};

export type SurveyTotalRecord = {
  survey: "teacher_ai" | "student_ai" | "student_cyber";
  respondents: number;
  averageScore: number;
};

/** April baseline, or the review in March. */
export type AuditKind = "baseline" | "endline";

export type AuditRecord = {
  id: string;
  schoolId: string;
  kind: AuditKind;
  status: AuditStatus;
  visitOn: string;
  dueOn: string;
  answers: AuditAnswerRecord[];
  pillarLevels: Record<number, { level: 1 | 2 | 3 | 4; suggestedLevel: 1 | 2 | 3 | 4 }>;
  gaps: string[];
  /** The pillar of each gap, in the same order. 0 or missing when not chosen. */
  gapPillars?: number[];
  surveys: SurveyTotalRecord[];
  signedByPrincipalAt?: string;
  signedByPrincipalName?: string;
  signedByMentorAt?: string;
  signedByMentorName?: string;
  lockedAt?: string;
  returnReason?: string;
};

export type BlockedDateRecord = {
  id: string;
  schoolId: string;
  startsOn: string;
  endsOn: string;
  kind: "exam" | "holiday" | "event" | "practical";
  label: string;
};

/** An idea to consider when planning, from an audit gap or a finished activity. */
export type PlanSuggestionRecord = {
  id: string;
  schoolId: string;
  pillarNumber: number;
  source: "audit" | "activity" | "scorecard";
  text: string;
  status: "open" | "used" | "dismissed";
};

export type PlanTargetRecord = {
  id: string;
  pillarNumber: number;
  key: string;
  label: string;
  unit: "%" | "count" | "points";
  suggestedValue: number;
  agreedValue: number;
  scorecardAreaKey?: string;
};

/** A pillar step in one version of the plan. A step without a record is still to be decided. */
export type PlanStepRecord = {
  /** The step, such as "P3.7". */
  code: string;
  /** Which time in the year, for steps that happen more than once. Starts at 1. */
  occurrence: number;
  status: "planned" | "not_this_year";
  plannedOn?: string;
  sectionIds: string[];
  teacherId?: string;
  reason?: string;
};

export type AnnualPlanRecord = {
  id: string;
  schoolId: string;
  version: number;
  status: PlanStatus;
  goals: string[];
  startsLaterPillars: Record<number, string>;
  targets: PlanTargetRecord[];
  steps: PlanStepRecord[];
  submittedAt?: string;
  decidedByName?: string;
  decidedAt?: string;
  returnReason?: string;
};

export type TaskRole = "principal" | "coordinator" | "pillar_lead" | "teacher" | "student" | "mentor" | "ftsi_admin" | "trainer";

/** One of the 237 tasks of the FTSI year, as this school has it. */
export type SchoolTaskRecord = {
  id: string;
  schoolId: string;
  /** The id in the FTSI task list, such as "P1.2a". */
  taskId: string;
  /** Which repeat this is, such as "m06" for October. */
  occurrence: string;
  pillarNumber: number;
  code?: string;
  title: string;
  output: string;
  role: TaskRole;
  priority: string;
  dependsOn?: string;
  startsOn: string;
  dueOn: string;
  ownerId?: string;
  ownerChosen: boolean;
  status: "open" | "done" | "not_needed";
  reason?: string;
  closedByPlan?: boolean;
  closedAt?: string;
  closedByName?: string;
  history: Array<{ at: string; text: string }>;
};

export type ActivityCheckRecord = {
  key: "approval" | "room_devices" | "consent" | "safety_plan";
  label: string;
  isDone: boolean;
  notNeededReason?: string;
};

export type ActivityReportRecord = {
  id: string;
  activityId: string;
  conductedOn: string;
  girls: number;
  boys: number;
  teachers: number;
  guests: number;
  outcomeText: string;
  whatStudentsLearnt: string;
  whatToChange: string;
  rating: number;
  quizAverage?: number;
  quizRespondents?: number;
  /** Links to photos in the school's own storage, each with written parental consent. */
  photoLinks: string[];
  dueOn: string;
  submittedAt?: string;
  status: ReportStatus;
  reviewNote?: string;
  reviewedByName?: string;
  reviewedAt?: string;
};

export type ActivityRecord = {
  id: string;
  schoolId: string;
  pillarNumber: number;
  linkedPillars: number[];
  type:
    | "ai_lesson"
    | "cyber_capsule"
    | "lab_session"
    | "pitch_workshop"
    | "visit"
    | "expert_talk"
    | "mentor_session"
    | "teacher_training"
    | "pillar_work";
  title: string;
  objective: string;
  plannedOn: string;
  startTime: string;
  venue: string;
  teacherId: string;
  supportLevel: "guide" | "assist" | "deliver";
  /** The year-plan step it came from. */
  stepCode?: string;
  stepOccurrence?: number;
  /** Required cyber-safety capsule delivered (1 or 2). */
  capsule?: 1 | 2;
  expectedOutcome: string;
  sectionsCovered: string[];
  clashOverrideReason?: string;
  status: ActivityStatus;
  checks: ActivityCheckRecord[];
  approvedByName?: string;
  approvedAt?: string;
  returnReason?: string;
  cancelReason?: string;
  updates: Array<{ id: string; at: string; byName: string; text: string }>;
  report?: ActivityReportRecord;
};

/** One change for next time, written by the school or the mentor and agreed by the other. */
export type ImprovementRecord = {
  id: string;
  schoolId: string;
  activityId: string;
  type: ActivityRecord["type"];
  stepCode?: string;
  text: string;
  proposedSide: "school" | "mentor";
  proposedByName: string;
  agreedByName?: string;
  agreedAt?: string;
};

/** One line of a "Help needed" question about an activity or a pillar. */
export type HelpMessageRecord = { id: string; schoolId: string; activityId?: string; pillarNumber?: number; side: "school" | "mentor"; authorName: string; text: string; at: string };

export type EvidenceRequirementRecord = {
  id: string;
  pillarNumber: number | null; // null = whole school
  key: string;
  label: string;
  requiresLinkForStudentMedia: boolean;
};

export type EvidenceItemRecord = {
  id: string;
  schoolId: string;
  requirementId: string;
  activityId?: string;
  title: string;
  evidenceOn: string;
  storage: "link" | "held_at_school";
  url?: string;
  hasStudentMedia: boolean;
  consentConfirmed: boolean;
  /** When it was last sent for review. */
  sentAt?: string;
  /** Someone reported that the link does not open. */
  linkBrokenAt?: string;
  status: EvidenceStatus;
  reviewNote?: string;
  reviewedByName?: string;
  reviewedAt?: string;
};

export type LabLogRecord = {
  id: string;
  schoolId: string;
  weekStartsOn: string;
  timetabled: number;
  used: number;
};

export type CheckInRecord = {
  id: string;
  schoolId: string;
  mentorId: string;
  heldOn: string;
  done: string;
  due: string;
  blocked: string;
  nextStep: string;
};

export type VisitRecord = {
  id: string;
  schoolId: string;
  mentorId: string;
  month: string;
  plannedOn: string;
  heldOn?: string;
  observation: string;
  status: "planned" | "held" | "closed";
  pillarNotes: Array<{
    pillarNumber: number;
    plannedCount: number;
    doneCount: number;
    mainResult: string;
    helpNeeded: string;
  }>;
  principalAgreedByName?: string;
  principalAgreedAt?: string;
};

export type ActionItemRecord = {
  id: string;
  schoolId: string;
  sourceType: "audit" | "check_in" | "visit" | "scorecard" | "manual";
  pillarNumber?: number;
  title: string;
  ownerId: string;
  dueOn: string;
  status: "open" | "done" | "cancelled";
  completedAt?: string;
};

export type RecoveryPlanRecord = {
  id: string;
  schoolId: string;
  pillarNumber: number;
  quarter: Quarter;
  cause: string;
  ownerId: string;
  startsOn: string;
  dueOn: string;
  expectedResult: string;
  status: "open" | "achieved" | "missed" | "replaced";
  actualResult?: string;
};

/** Year-to-date counts the coordinator confirms each quarter (no accepted report produces them). */
export type IndicatorCountsRecord = {
  schoolId: string;
  quarter: Quarter;
  certifiedTeachers: number;
  testedPrototypes: number;
  confirmedByName: string;
};

export type ScorecardSnapshotRecord = {
  capturedAt: string;
  metrics: CalculatedMetric[];
  pillars: PillarProgress[];
  overall: number | null;
  /** The weighting these figures were worked out with. */
  weights: ProgressWeights;
  /** Where the school started and the target for the year, for each performance area. */
  areas: Record<ScorecardAreaKey, { start: number | null; target: number | null }>;
};

/** Where the school stood before FTSI. Entered once by the Coordinator, not worked out. */
export type StartFiguresRecord = { schoolId: string; values: Partial<Record<ScorecardAreaKey, number>>; savedByName: string };

export type ScorecardRecord = {
  id: string;
  schoolId: string;
  period: Quarter;
  version: number;
  status: ScorecardStatus;
  answers: Record<string, string>;
  /** Frozen when the coordinator prepares the scorecard. Never recalculated afterwards. */
  snapshot?: ScorecardSnapshotRecord;
  preparedByName?: string;
  principalSignedByName?: string;
  principalSignedAt?: string;
  mentorSignedByName?: string;
  mentorSignedAt?: string;
  releasedByName?: string;
  releasedAt?: string;
  returnReason?: string;
  correctionReason?: string;
};

export type NotificationRecord = {
  id: string;
  userId: string;
  title: string;
  event: string;
  path: string;
  priority: "normal" | "high";
  readAt: string | null;
  createdAt: string;
};

export type AuditLogEntryRecord = {
  id: string;
  at: string;
  actorName: string;
  schoolId: string | null;
  action: string;
  entity: string;
  summary: string;
};

export type SettingRecord = {
  key: string;
  label: string;
  description: string;
  value: string;
  updatedAt: string;
};

export type RegistrationRecord = Registration;

/**
 * Everything the school screens read. Demo Mode fills it from sample data in the browser. Live mode
 * fills it from the database, limited to what the signed-in person may see.
 */
/** The text every new MOU starts from. One may be approved and one may be a draft. */
export type MouTemplateRecord = { id: string; version: number; status: "draft" | "approved" | "retired"; body: string; approvedByName?: string; approvedAt?: string };

/** school_copy: signed by the school. final: signed by both sides. */
export type MouFileRecord = { id: string; kind: "school_copy" | "final"; path: string; name: string; byName: string; at: string };

export type MouRecord = {
  id: string;
  schoolId: string;
  number: string;
  version: number;
  status: "draft" | "review" | "changes" | "agreed" | "signed" | "cancelled";
  startsOn: string;
  endsOn: string;
  pillars: number[];
  commercialTerms: string;
  ftsiName: string;
  ftsiTitle: string;
  schoolName: string;
  schoolTitle: string;
  /** The full text with this school's details. It never changes after it is sent. */
  body: string;
  changeRequest?: string;
  agreedByName?: string;
  agreedAt?: string;
  signedOn?: string;
  history: Array<{ at: string; by: string; text: string }>;
  files: MouFileRecord[];
};

export type InductionPart = "welcome" | "pillars" | "year" | "school_roles" | "ftsi_roles" | "policies" | "results";
export type InductionReadRecord = { schoolId: string; userId: string; part: InductionPart };

/** A live online session. Without a school it is for every school. */
export type OrientationRecord = {
  id: string;
  schoolId: string | null;
  title: string;
  about: string;
  agenda: string;
  host: string;
  startsAt: string;
  minutes: number;
  meetingUrl: string;
  audience: SchoolRole[];
  status: "scheduled" | "held" | "cancelled";
  cancelReason?: string;
  recordingUrl?: string;
  materials: Array<{ label: string; url: string }>;
};
/** One person who said they will come, or who came. */
export type OrientationSeatRecord = { id: string; sessionId: string; schoolId: string; userId: string; attended: boolean | null; rating?: number; feedback?: string };

export type WorkspaceState = {
  /** Today's date in India. Demo Mode uses its fixed date. */
  today: string;
  /** Increments for every generated id. */
  sequence: number;
  session: ActingAs | null;
  users: UserRecord[];
  schools: SchoolRecord[];
  mentorAssignments: MentorAssignmentRecord[];
  invitations: InvitationRecord[];
  registrations: RegistrationRecord[];
  mouTemplates: MouTemplateRecord[];
  mous: MouRecord[];
  inductionReads: InductionReadRecord[];
  orientations: OrientationRecord[];
  orientationSeats: OrientationSeatRecord[];
  auditQuestions: AuditQuestionRecord[];
  pillarLevelDescriptions: Array<{
    pillarNumber: number;
    level: 1 | 2 | 3 | 4;
    title: string;
    description: string;
  }>;
  audits: AuditRecord[];
  blockedDates: BlockedDateRecord[];
  annualPlans: AnnualPlanRecord[];
  planSuggestions: PlanSuggestionRecord[];
  tasks: SchoolTaskRecord[];
  activities: ActivityRecord[];
  improvements: ImprovementRecord[];
  helpMessages: HelpMessageRecord[];
  evidenceRequirements: EvidenceRequirementRecord[];
  evidenceItems: EvidenceItemRecord[];
  labLogs: LabLogRecord[];
  checkIns: CheckInRecord[];
  visits: VisitRecord[];
  actions: ActionItemRecord[];
  recoveryPlans: RecoveryPlanRecord[];
  indicators: IndicatorCountsRecord[];
  startFigures: StartFiguresRecord[];
  scorecards: ScorecardRecord[];
  /** How a pillar's progress is weighted. A proposal until an administrator confirms it. */
  weights: ProgressWeights;
  notifications: NotificationRecord[];
  auditLog: AuditLogEntryRecord[];
  settings: SettingRecord[];
};
