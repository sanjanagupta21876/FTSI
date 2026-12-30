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
import type { CalculatedMetric } from "@/features/scorecards/calculations";
import type { PillarProgress } from "@/features/scorecards/pillar-progress";
import type { Registration } from "@/features/registrations/types";
import type { Quarter } from "@/lib/programme-year";

/** The persona currently being demonstrated. */
export type DemoSession = {
  userId: string;
  role: AppRole;
  schoolId: string | null;
};

export type DemoUser = {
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

export type DemoOnboardingItem = {
  id: string;
  schoolId: string;
  key: string;
  label: string;
  isMandatory: boolean;
  status: "pending" | "completed" | "waived";
  completedBy?: string;
  completedAt?: string;
};

export type DemoClassSection = {
  id: string;
  schoolId: string;
  grade: number;
  section: string;
  girlsCount: number;
  boysCount: number;
};

export type DemoClubChapter = {
  id: string;
  schoolId: string;
  name: string;
  teacherChampionId: string;
  meetingDay: string;
};

export type DemoPillarLead = {
  schoolId: string;
  pillarNumber: number;
  userId: string;
};

export type DemoSchool = {
  id: string;
  name: string;
  board: string;
  city: string;
  state: string;
  udiseCode: string;
  status: SchoolStatus;
  registeredOn: string;
  sessionLabel: string;
  sessionStartsOn: string;
  sessionEndsOn: string;
  teacherCount: number;
  studentCount: number;
  onboardingItems: DemoOnboardingItem[];
  classSections: DemoClassSection[];
  clubChapters: DemoClubChapter[];
  pillarLeads: DemoPillarLead[];
};

export type DemoMentorAssignment = {
  id: string;
  schoolId: string;
  mentorId: string;
  startsOn: string;
  endsOn: string | null;
  status: "proposed" | "active" | "ended";
  approvedBy?: string;
  handoverNote?: string;
};

export type DemoInvitation = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  schoolId: string | null;
  expiresAt: string;
  status: "pending" | "accepted" | "revoked";
  createdAt: string;
};

export type DemoAuditQuestion = {
  id: string;
  pillarNumber: number;
  position: 1 | 2 | 3;
  text: string;
};

export type DemoAuditAnswer = {
  questionId: string;
  answer: "yes" | "partly" | "no";
  note: string;
};

export type DemoSurveyTotal = {
  survey: "teacher_ai" | "student_ai" | "student_cyber";
  respondents: number;
  averageScore: number;
};

export type DemoAudit = {
  id: string;
  schoolId: string;
  status: AuditStatus;
  visitOn: string;
  dueOn: string;
  answers: DemoAuditAnswer[];
  pillarLevels: Record<number, { level: 1 | 2 | 3 | 4; suggestedLevel: 1 | 2 | 3 | 4 }>;
  gaps: string[];
  surveys: DemoSurveyTotal[];
  signedByPrincipalAt?: string;
  signedByPrincipalName?: string;
  signedByMentorAt?: string;
  signedByMentorName?: string;
  lockedAt?: string;
  returnReason?: string;
};

export type DemoBlockedDate = {
  id: string;
  schoolId: string;
  startsOn: string;
  endsOn: string;
  kind: "exam" | "holiday" | "event" | "practical";
  label: string;
};

export type DemoPlanTarget = {
  id: string;
  pillarNumber: number;
  key: string;
  label: string;
  unit: "%" | "count" | "points";
  suggestedValue: number;
  agreedValue: number;
  scorecardAreaKey?: string;
};

export type DemoAnnualPlan = {
  id: string;
  schoolId: string;
  version: number;
  status: PlanStatus;
  goals: string[];
  startsLaterPillars: Record<number, string>;
  targets: DemoPlanTarget[];
  submittedAt?: string;
  decidedByName?: string;
  decidedAt?: string;
  returnReason?: string;
};

export type DemoActivityCheck = {
  key: "approval" | "room_devices" | "consent" | "safety_plan";
  label: string;
  isDone: boolean;
  notNeededReason?: string;
};

export type DemoActivityReport = {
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
  dueOn: string;
  submittedAt?: string;
  status: ReportStatus;
  reviewNote?: string;
  reviewedByName?: string;
  reviewedAt?: string;
};

export type DemoActivity = {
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
    | "teacher_training";
  title: string;
  objective: string;
  plannedOn: string;
  startTime: string;
  venue: string;
  teacherId: string;
  supportLevel: "guide" | "assist" | "deliver";
  /** Required cyber-safety capsule delivered (1 or 2). */
  capsule?: 1 | 2;
  expectedOutcome: string;
  sectionsCovered: string[];
  clashOverrideReason?: string;
  status: ActivityStatus;
  checks: DemoActivityCheck[];
  approvedByName?: string;
  approvedAt?: string;
  returnReason?: string;
  cancelReason?: string;
  updates: Array<{ id: string; at: string; byName: string; text: string }>;
  report?: DemoActivityReport;
};

export type DemoEvidenceRequirement = {
  id: string;
  pillarNumber: number | null; // null = whole school
  key: string;
  label: string;
  requiresLinkForStudentMedia: boolean;
};

export type DemoEvidenceItem = {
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
  status: EvidenceStatus;
  reviewNote?: string;
  reviewedByName?: string;
  reviewedAt?: string;
};

export type DemoLabLog = {
  id: string;
  schoolId: string;
  weekStartsOn: string;
  timetabled: number;
  used: number;
};

export type DemoCheckIn = {
  id: string;
  schoolId: string;
  mentorId: string;
  heldOn: string;
  done: string;
  due: string;
  blocked: string;
  nextStep: string;
};

export type DemoVisit = {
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

export type DemoActionItem = {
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

export type DemoRecoveryPlan = {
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
export type DemoIndicatorCounts = {
  schoolId: string;
  quarter: Quarter;
  certifiedTeachers: number;
  testedPrototypes: number;
  confirmedByName: string;
};

export type DemoScorecardSnapshot = {
  capturedAt: string;
  metrics: CalculatedMetric[];
  pillars: PillarProgress[];
  overall: number | null;
};

export type DemoScorecard = {
  id: string;
  schoolId: string;
  period: Quarter;
  version: number;
  status: ScorecardStatus;
  answers: Record<string, string>;
  /** Frozen when the coordinator prepares the scorecard. Never recalculated afterwards. */
  snapshot?: DemoScorecardSnapshot;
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

export type DemoNotification = {
  id: string;
  userId: string;
  title: string;
  event: string;
  path: string;
  priority: "normal" | "high";
  readAt: string | null;
  createdAt: string;
};

export type DemoAuditLogEntry = {
  id: string;
  at: string;
  actorName: string;
  schoolId: string | null;
  action: string;
  entity: string;
  summary: string;
};

export type DemoSetting = {
  key: string;
  label: string;
  description: string;
  value: string;
  updatedAt: string;
};

export type DemoRegistration = Registration;

export type DemoState = {
  /** Increments for every generated id. */
  sequence: number;
  session: DemoSession | null;
  users: DemoUser[];
  schools: DemoSchool[];
  mentorAssignments: DemoMentorAssignment[];
  invitations: DemoInvitation[];
  registrations: DemoRegistration[];
  auditQuestions: DemoAuditQuestion[];
  pillarLevelDescriptions: Array<{
    pillarNumber: number;
    level: 1 | 2 | 3 | 4;
    title: string;
    description: string;
  }>;
  audits: DemoAudit[];
  blockedDates: DemoBlockedDate[];
  annualPlans: DemoAnnualPlan[];
  activities: DemoActivity[];
  evidenceRequirements: DemoEvidenceRequirement[];
  evidenceItems: DemoEvidenceItem[];
  labLogs: DemoLabLog[];
  checkIns: DemoCheckIn[];
  visits: DemoVisit[];
  actions: DemoActionItem[];
  recoveryPlans: DemoRecoveryPlan[];
  indicators: DemoIndicatorCounts[];
  scorecards: DemoScorecard[];
  notifications: DemoNotification[];
  auditLog: DemoAuditLogEntry[];
  settings: DemoSetting[];
};
