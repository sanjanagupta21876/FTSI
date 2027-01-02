import { findDuplicates } from "@/features/registrations/duplicates";
import { TRAP_MESSAGE, answerSchema, lookupSchema, registrationSchema } from "@/features/registrations/schema";
import { NOT_FOUND_MESSAGE, referenceOf, type LookupReply, type RegistrationEvent, type RegistrationLookup, type RegistrationSubmission } from "@/features/registrations/types";
import { MANUAL_ONBOARDING } from "@/features/schools/types";
import { MEETING_DAYS } from "@/features/team/types";
import { can, invitableRoles, type Capability } from "@/lib/auth/permissions";
import { PILLARS, getSuggestedPillarLevel } from "@/lib/constants/pillars";
import type { Outcome } from "@/lib/outcome";
import { ROLE_META, isInternalRole, type AppRole, type SchoolRole } from "@/lib/constants/roles";
import { addPlainDays, addWorkingDays, formatDisplayDate, formatPlainDate, parsePlainDate } from "@/lib/dates";
import { findPersonalContact, isSafeEvidenceUrl } from "@/lib/privacy";
import { QUARTERS, type Quarter } from "@/lib/programme-year";
import type { ScorecardAreaKey } from "@/features/scorecards/calculations";
import { DEMO_TODAY, demoNow } from "./clock";
import { ACTIVITY_CHECKS, ONBOARDING_ITEMS, SCORECARD_QUESTIONS, makePlanTargets } from "@/lib/workspace/reference";
import {
  ACTIVITY_TYPES,
  AREA_DESCRIPTIONS,
  canStartNextYear,
  quarterStarted,
  helpThread,
  visitCounts,
  blockedDateFor,
  canPrepareQuarter,
  canWorkOnActivity,
  currentQuarter,
  leadsPillar,
  sectionTotals,
  activeMentorId,
  approvedPlan,
  canAccessSchool,
  latestScorecard,
  liveSnapshot,
  canStartMarchReview,
  schoolAudit,
  schoolHolidays,
  schoolMember,
  sessionUser,
  workingPlan,
} from "@/lib/workspace/selectors";
import { INDUCTION, fromIndia, sessionPeople } from "@/lib/workspace/induction";
import { MOU_REQUIRED, currentMous, isOpenMou, renderMou, schoolMous, undecidedParts } from "@/lib/workspace/mou";
import { YEAR_STEPS, yearStep } from "@/lib/workspace/plan-steps";
import { isOfficeTask, mayClose, type TaskEvent } from "@/lib/workspace/tasks";
import { addEventTasks, refreshTasks } from "./tasks";
import type { ActivityRecord, AnnualPlanRecord, AuditKind, AuditRecord, BlockedDateRecord, EvidenceItemRecord, ImprovementRecord, InductionPart, MouFileRecord, MouRecord, OrientationRecord, RegistrationRecord, SchoolRecord, ActingAs, WorkspaceState } from "@/lib/workspace/types";

/** A business rule refused the command. The message is written for the person using the screen. */
export class RuleError extends Error {}

const fail = (message: string): never => {
  throw new RuleError(message);
};


/** Validated free text: trimmed, bounded and free of personal contact details. */
function text(value: string, label: string, min = 3, max = 600): string {
  const clean = value.trim();
  if (clean.length < min) fail(min <= 1 ? `${label} is required.` : `${label} needs at least ${min} characters.`);
  if (clean.length > max) fail(`${label} can have at most ${max} characters.`);
  const found = findPersonalContact(clean);
  if (found) fail(`${label} contains ${found === "email" ? "an email address" : "a phone number"}. Remove personal contact details.`);
  return clean;
}
const optionalText = (value: string | undefined, label: string) => (value?.trim() ? text(value, label, 1) : "");

function count(value: number, label: string, max = 10_000): number {
  if (!Number.isInteger(value) || value < 0) fail(`${label} must be a whole number of 0 or more.`);
  if (value > max) fail(`${label} cannot be more than ${max}.`);
  return value;
}

function date(value: string, label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || formatPlainDate(parsePlainDate(value)) !== value) fail(`${label} is not a valid date.`);
  return value;
}

/** Everything a command needs: a private draft of the state and the person acting on it. */
class Context {
  readonly now = demoNow();
  readonly role: AppRole;
  readonly userId: string;
  readonly actor: string;

  constructor(
    readonly state: WorkspaceState,
    readonly session: ActingAs,
  ) {
    this.role = session.role;
    this.userId = session.userId;
    this.actor = sessionUser(state, session)?.fullName ?? "";
  }

  id(prefix: string): string {
    this.state.sequence += 1;
    return `${prefix}-${this.state.sequence}`;
  }

  allow(capability: Capability): void {
    if (!can(this.role, capability)) fail(`${ROLE_META[this.role].label} cannot do this.`);
  }

  /** Check role and school scope together. Unknown and out-of-scope schools look the same. */
  school(capability: Capability, schoolId: string, options: { anyStatus?: boolean } = {}): SchoolRecord {
    this.allow(capability);
    const school = this.state.schools.find((s) => s.id === schoolId);
    if (!school || !canAccessSchool(this.state, this.session, schoolId)) return fail("School not found.");
    if (!options.anyStatus && school.status !== "active")
      fail(school.status === "paused" ? "This school is paused. Reactivate it before making changes." : "Activate the school first.");
    return school;
  }

  /** Team and classes can change while the school is being set up or active, never while it is paused. */
  team(schoolId: string, orDuringSetup?: Capability): SchoolRecord {
    const byTeam = can(this.role, "team.manage");
    const school = this.school(byTeam || !orDuringSetup ? "team.manage" : orDuringSetup, schoolId, { anyStatus: true });
    if (school.status === "paused") fail("This school is paused. Reactivate it before making changes.");
    if (school.status !== "onboarding" && (school.status !== "active" || !byTeam)) fail("This school cannot be changed now.");
    return school;
  }

  log(schoolId: string | null, action: string, entity: string, summary: string): void {
    this.state.auditLog.unshift({ id: this.id("log"), at: this.now, actorName: this.actor, schoolId, action, entity, summary });
  }

  notify(userId: string | undefined, title: string, event: string, path: string, priority: "normal" | "high" = "normal"): void {
    if (!userId || userId === this.userId) return;
    this.state.notifications.unshift({ id: this.id("nt"), userId, title, event, path, priority, readAt: null, createdAt: this.now });
  }

  notifyRole(schoolId: string, role: SchoolRole | "mentor", title: string, event: string, path: string, priority: "normal" | "high" = "normal"): void {
    const userId = role === "mentor" ? activeMentorId(this.state, schoolId) : schoolMember(this.state, schoolId, role)?.id;
    this.notify(userId, title, event, path, priority);
  }

  notifyInternal(role: "programme" | "ops", title: string, event: string, path: string): void {
    for (const u of this.state.users.filter((x) => x.internalRoles.includes(role))) this.notify(u.id, title, event, path);
  }

  owner(schoolId: string, userId: string): string {
    const user = this.state.users.find(
      (u) => u.id === userId && u.memberships.some((m) => m.schoolId === schoolId && m.status === "active"),
    );
    return user?.id ?? fail("Choose an owner from this school's active team.");
  }
}

function find<T extends { id: string }>(rows: T[], id: string, label: string): T {
  return rows.find((r) => r.id === id) ?? fail(`${label} not found.`);
}

function syncOnboarding(ctx: Context, schoolId: string): void {
  const { state } = ctx;
  const school = state.schools.find((s) => s.id === schoolId);
  if (!school || school.status !== "onboarding") return;
  const facts: Record<string, boolean> = {
    principal_assigned: !!schoolMember(state, schoolId, "principal"),
    coordinator_assigned: !!schoolMember(state, schoolId, "coordinator"),
    session_opened: !!school.sessionLabel && school.teacherCount > 0,
    classes_added: school.classSections.length > 0,
    mentor_assigned: state.mentorAssignments.some((a) => a.schoolId === schoolId && a.status === "active"),
  };
  for (const item of school.onboardingItems) {
    const fact = facts[item.key];
    if (fact === undefined || fact === (item.status === "completed")) continue;
    item.status = fact ? "completed" : "pending";
    item.completedAt = fact ? DEMO_TODAY : undefined;
    item.completedBy = fact ? "Verified by the system" : undefined;
  }
}

function recount(school: SchoolRecord): void {
  school.studentCount = school.classSections.reduce((sum, c) => sum + c.girlsCount + c.boysCount, 0);
}

function draftAudit(state: WorkspaceState, schoolId: string, kind?: AuditKind): AuditRecord {
  const audit = schoolAudit(state, schoolId, kind) ?? fail("Start the readiness audit first.");
  if (audit.status === "locked") fail("This audit is locked and can no longer be changed.");
  if (audit.status !== "draft") fail("The audit has been signed. Return it before making changes.");
  return audit;
}

export type PlanStepInput = { code: string; occurrence: number; status: "planned" | "not_this_year" | "open"; plannedOn?: string; sectionIds?: string[]; teacherId?: string; reason?: string };

/** Opens the next version of the year plan. The approved one stays in force until this one is approved. */
function newPlanVersion(ctx: Context, school: SchoolRecord): AnnualPlanRecord {
  if (schoolAudit(ctx.state, school.id)?.status !== "locked") fail("Lock the readiness baseline before planning.");
  if (workingPlan(ctx.state, school.id)) fail("Finish the open plan version first.");
  const approved = approvedPlan(ctx.state, school.id);
  const version = Math.max(0, ...ctx.state.annualPlans.filter((p) => p.schoolId === school.id).map((p) => p.version)) + 1;
  const plan: AnnualPlanRecord = {
    id: ctx.id("plan"), schoolId: school.id, version, status: "draft",
    goals: approved ? [...approved.goals] : [],
    startsLaterPillars: approved ? { ...approved.startsLaterPillars } : {},
    targets: approved ? structuredClone(approved.targets) : makePlanTargets(),
    steps: approved ? structuredClone(approved.steps) : [],
  };
  ctx.state.annualPlans.unshift(plan);
  ctx.log(school.id, "plan.started", "annual_plans", `Year plan version ${version} started.`);
  return plan;
}

function closableTask(ctx: Context, id: string, closed = false) {
  const task = find(ctx.state.tasks, id, "Task");
  ctx.school("task.close", task.schoolId);
  if (!mayClose(ctx.session, task)) fail("Only the owner or the Coordinator can close this task.");
  if (!closed && task.status !== "open") fail("This task is already closed.");
  if (closed && task.status === "open") fail("This task is already open.");
  return task;
}

export type ActivityInput = {
  id?: string;
  schoolId: string;
  type: ActivityRecord["type"];
  /** Only for general pillar work. The other types belong to one pillar. */
  pillarNumber?: number;
  /** The year-plan step it comes from. */
  stepCode?: string;
  stepOccurrence?: number;
  title: string;
  objective: string;
  expectedOutcome: string;
  plannedOn: string;
  startTime: string;
  venue: string;
  teacherId: string;
  supportLevel: ActivityRecord["supportLevel"];
  capsule?: 1 | 2;
  sectionsCovered: string[];
  linkedPillars: number[];
  clashOverrideReason?: string;
  checks: Array<{ key: string; isDone: boolean; notNeededReason?: string }>;
  submit: boolean;
};

export type ReportInput = {
  id: string;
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
  photoLinks?: string[];
  photoConsent?: boolean;
};

export type EvidenceInput = {
  id?: string;
  schoolId: string;
  requirementId: string;
  activityId?: string;
  evidenceOn: string;
  storage: EvidenceItemRecord["storage"];
  url?: string;
  hasStudentMedia: boolean;
  consentConfirmed: boolean;
};

/** "Improve" belongs to the people who ran the activity and the mentor. */
function improving(ctx: Context, id: string) {
  const activity = find(ctx.state.activities, id, "Activity");
  const side = ctx.role === "mentor" ? ("mentor" as const) : ("school" as const);
  ctx.school(side === "mentor" ? "report.review" : "activity.create", activity.schoolId);
  if (side === "school" && !canWorkOnActivity(ctx.state, ctx.session, activity)) fail("Activity not found.");
  if (activity.status !== "accepted") fail("Agree a change after the report is accepted.");
  return { activity, side, agreed: ctx.state.improvements.find((i) => i.activityId === id) };
}

/** The same rule as app.can_invite(): a Coordinator invites only teachers and pillar leads, only for their own school. */
function mayInvite(ctx: Context, role: AppRole, schoolId: string | null): void {
  if (!invitableRoles(ctx.role).includes(role)) fail(isInternalRole(ctx.role) ? "Only the Platform Administrator can invite FTSI staff." : `${ROLE_META[ctx.role].label} cannot invite this role.`);
  if (isInternalRole(role)) return;
  if (!schoolId || !ctx.state.schools.some((s) => s.id === schoolId && s.status !== "closed")) fail("Choose a school for this role.");
  if (!isInternalRole(ctx.role)) ctx.team(schoolId!);
}

function completeItem(ctx: Context, school: SchoolRecord, key: string): void {
  const item = school.onboardingItems.find((i) => i.key === key);
  if (item && item.status !== "completed") Object.assign(item, { status: "completed", completedBy: ctx.actor, completedAt: DEMO_TODAY });
}

/** Adds a school in onboarding with its setup items and this year's session. */
function addSchool(ctx: Context, input: { name: string; board: string; city: string; state: string; udiseCode: string; teacherCount: number }) {
  const { udiseCode } = input;
  const name = text(input.name, "School name", 3, 120);
  if (udiseCode && ctx.state.schools.some((s) => s.udiseCode.toUpperCase() === udiseCode)) fail("A school with this code is already registered.");
  const id = ctx.id("sch");
  ctx.state.schools.push({
    id, name, udiseCode,
    board: text(input.board, "Board", 2, 40), city: text(input.city, "City", 2, 60), state: text(input.state, "State", 2, 60),
    status: "onboarding", registeredOn: DEMO_TODAY,
    sessionLabel: "2026–27", sessionStartsOn: "2026-04-01", sessionEndsOn: "2027-03-31",
    teacherCount: count(input.teacherCount, "Teacher count", 1000), studentCount: 0,
    onboardingItems: ONBOARDING_ITEMS.map((item, i) => ({ id: `ob-${id}-${i + 1}`, schoolId: id, ...item, status: "pending" as const })),
    classSections: [], clubChapters: [], pillarLeads: [],
  });
  syncOnboarding(ctx, id);
  ctx.log(id, "school.created", "schools", `${name} registered.`);
  return { id, name };
}

/** A registration the FTSI office may work on. `open` refuses one that has been decided. */
function registration(ctx: Context, id: string, open = false) {
  ctx.allow("registration.manage");
  const row = find(ctx.state.registrations, id, "Registration");
  if (open && (row.status === "approved" || row.status === "declined")) fail("This registration has already been decided.");
  return row;
}

/** The public form. Nobody is signed in, so it is not one of the commands below. */
export function submitRegistration(state: WorkspaceState, input: RegistrationSubmission): { state: WorkspaceState; outcome: Outcome } {
  const refuse = (message: string) => ({ state, outcome: { ok: false, message } });
  if (input.trap) return refuse(TRAP_MESSAGE);
  const parsed = registrationSchema(DEMO_TODAY).full.safeParse(input);
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message ?? "Please check the form.");
  const sent = { state, outcome: { ok: true, message: "Registration sent." } };
  if (state.registrations.some((r) => r.id === input.id)) return sent;
  if (state.registrations.filter((r) => r.coordinatorEmail === parsed.data.coordinatorEmail && r.sentAt.slice(0, 10) === DEMO_TODAY).length >= 3)
    return refuse("This email address has already sent three registrations today. FTSI will contact you about them.");
  const row: RegistrationRecord = {
    ...parsed.data, id: input.id, reference: referenceOf(input.id), status: "new", sentAt: demoNow(),
    notes: [], history: [], declineReason: null, decidedBy: null, decidedAt: null, schoolId: null,
  };
  const office = state.users.filter((u) => u.internalRoles.some((r) => r === "admin" || r === "ops"));
  const notices = office.map((u) => ({
    id: `nt-${row.id}-${u.id}`, userId: u.id, title: `New registration: ${row.schoolName}`, event: "registration_new",
    path: `/admin/registrations/${row.id}`, priority: "normal" as const, readAt: null, createdAt: row.sentAt,
  }));
  return { ...sent, state: { ...state, registrations: [row, ...state.registrations], notifications: [...notices, ...state.notifications] } };
}

/**
 * Every write in Demo Mode goes through one of these commands. Each checks the role, the school
 * scope and the record's status before it changes anything, and returns what actually happened.
 */
/** Work that goes on both while a school is set up and while it is active. */
function joiningSchool(ctx: Context, capability: Capability, schoolId: string): SchoolRecord {
  const school = ctx.school(capability, schoolId, { anyStatus: true });
  if (school.status !== "onboarding" && school.status !== "active") fail("This school is paused. Reactivate it before making changes.");
  return school;
}

export type MouInput = { schoolId: string; startsOn: string; endsOn: string; pillars: number[]; commercialTerms: string; ftsiName: string; ftsiTitle: string; schoolName: string; schoolTitle: string };
export type OrientationInput = { id?: string; schoolId: string; title: string; about: string; agenda: string; host: string; on: string; at: string; minutes: number; meetingUrl: string; audience: string[] };

const wording = (ctx: Context, status: "draft" | "approved") => ctx.state.mouTemplates.find((t) => t.status === status);
const mouEvent = (ctx: Context, mou: MouRecord, words: string) => void mou.history.push({ at: ctx.now, by: ctx.actor, text: words });
function link(value: string, label: string, optional = false): string {
  const url = value.trim();
  if (!url && optional) return "";
  return url.length <= 500 && isSafeEvidenceUrl(url) ? url : fail(`${label} must be a full https:// link.`);
}
/** Only a session of the person's own school, or one for every school, that is meant for their role. */
function ownOrientation(ctx: Context, id: string, schoolId: string): OrientationRecord {
  const o = find(ctx.state.orientations, id, "Session");
  return (!o.schoolId || o.schoolId === schoolId) && o.audience.includes(ctx.role as SchoolRole) ? o : fail("Session not found.");
}

const findRegistration = (state: WorkspaceState, { reference, email }: RegistrationLookup) =>
  state.registrations.find((r) => r.reference === reference && [r.principalEmail, r.coordinatorEmail].includes(email));

/** The public status page. Like the database function, it says the same whichever part is wrong. */
export function checkRegistration(state: WorkspaceState, input: RegistrationLookup): LookupReply {
  const parsed = lookupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? NOT_FOUND_MESSAGE };
  const r = findRegistration(state, parsed.data);
  if (!r) return { ok: false, message: NOT_FOUND_MESSAGE };
  return {
    ok: true,
    view: {
      reference: r.reference, schoolName: r.schoolName, status: r.status, sentAt: r.sentAt,
      question: r.status === "clarification" ? r.history.findLast((h) => h.kind === "question")?.text ?? null : null,
      isInvited: state.invitations.some((i) => i.schoolId === r.schoolId && ["principal", "coordinator"].includes(i.role) && i.status !== "prepared"),
    },
  };
}

export function answerRegistration(state: WorkspaceState, input: RegistrationLookup & { answer: string }): { state: WorkspaceState; outcome: Outcome } {
  const refuse = (message: string) => ({ state, outcome: { ok: false, message } });
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message ?? "Please check your answer.");
  const row = findRegistration(state, parsed.data);
  if (!row) return refuse(NOT_FOUND_MESSAGE);
  if (row.status !== "clarification") return refuse("This question has already been answered.");
  const at = demoNow();
  const notices = state.users.filter((u) => u.internalRoles.some((r) => r === "admin" || r === "ops")).map((u) => ({
    id: `nt-${row.id}-${row.history.length}-${u.id}`, userId: u.id, title: `${row.schoolName} answered your question`, event: "registration_answered",
    path: `/admin/registrations/${row.id}`, priority: "normal" as const, readAt: null, createdAt: at,
  }));
  const answered: RegistrationRecord = { ...row, status: "contacted", history: [...row.history, { at, by: null, kind: "answer", text: parsed.data.answer }] };
  return {
    state: { ...state, registrations: state.registrations.map((r) => (r.id === row.id ? answered : r)), notifications: [...notices, ...state.notifications] },
    outcome: { ok: true, message: "Thank you. Your answer is sent." },
  };
}

const addEvent = (ctx: Context, row: RegistrationRecord, kind: RegistrationEvent["kind"], words: string | null = null) => void row.history.push({ at: ctx.now, by: ctx.actor, kind, text: words });

export const commands = {
  /* ------------------------------------------------ schools and setup */

  createSchool(ctx: Context, input: { name: string; board: string; city: string; state: string; udiseCode: string; teacherCount: number }) {
    ctx.allow("school.create");
    const { id, name } = addSchool(ctx, { ...input, udiseCode: text(input.udiseCode, "School code", 4, 20).toUpperCase() });
    ctx.notifyInternal("ops", `Set up ${name}`, "school_created", `/admin/schools/${id}`);
    return `${name} registered. Complete its setup items to activate it.`;
  },

  /* ------------------------------------------------ registrations */

  addRegistrationNote(ctx: Context, input: { id: string; text: string }) {
    const row = registration(ctx, input.id);
    row.notes.push({ at: ctx.now, by: ctx.actor, text: text(input.text, "Note") });
    ctx.log(null, "registration.note_added", "registration_requests", `Note added to ${row.reference}.`);
    return "Note added.";
  },

  markRegistrationContacted(ctx: Context, input: { id: string }) {
    const row = registration(ctx, input.id, true);
    if (row.status === "contacted") return "Marked as contacted.";
    row.status = "contacted";
    addEvent(ctx, row, "contacted");
    ctx.log(null, "registration.contacted", "registration_requests", `${row.schoolName} contacted.`);
    return "Marked as contacted.";
  },

  askRegistration(ctx: Context, input: { id: string; question: string }) {
    const row = registration(ctx, input.id, true);
    addEvent(ctx, row, "question", text(input.question, "Question", 5, 600));
    row.status = "clarification";
    ctx.log(null, "registration.clarification", "registration_requests", `Question sent to ${row.schoolName}.`);
    return `Question saved. The school answers it under Check your registration, with its reference ${row.reference}.`;
  },

  declineRegistration(ctx: Context, input: { id: string; reason: string }) {
    const row = registration(ctx, input.id, true);
    Object.assign(row, { declineReason: text(input.reason, "Reason", 5, 300), status: "declined", decidedBy: ctx.actor, decidedAt: DEMO_TODAY });
    addEvent(ctx, row, "declined");
    ctx.log(null, "registration.declined", "registration_requests", `Registration of ${row.schoolName} declined.`);
    return "Registration declined.";
  },

  approveRegistration(ctx: Context, input: { id: string; isDifferentSchool: boolean; sendInvitations: boolean }) {
    const row = registration(ctx, input.id);
    if (row.status === "approved") return "This registration is already approved.";
    if (row.status === "declined") fail("This registration was declined.");
    const known = ctx.state.schools.map((s) => ({ id: s.id, name: s.name, city: s.city, code: s.udiseCode }));
    const matches = findDuplicates(row, known, []).schools;
    if (matches.some((m) => m.reason === "code")) fail("A school with this UDISE code is already registered.");
    if (matches.length && !input.isDifferentSchool) fail("A school with this name and city already exists. Confirm that this is a different school.");
    const { id } = addSchool(ctx, { name: row.schoolName, board: row.board, city: row.city, state: row.state, udiseCode: row.udiseCode, teacherCount: row.teacherCount });
    if (row.profile) find(ctx.state.schools, id, "School").profile = structuredClone(row.profile);
    for (const [role, fullName, email] of [["coordinator", row.coordinatorName, row.coordinatorEmail], ["principal", row.principalName, row.principalEmail]] as const)
      ctx.state.invitations.unshift({ id: ctx.id("inv"), email, fullName, role, schoolId: id, expiresAt: addPlainDays(DEMO_TODAY, 7), status: input.sendInvitations ? "pending" : "prepared", createdAt: DEMO_TODAY });
    addEvent(ctx, row, "approved");
    Object.assign(row, { status: "approved", schoolId: id, decidedBy: ctx.actor, decidedAt: DEMO_TODAY });
    ctx.log(id, "registration.approved", "registration_requests", `Registration ${row.reference} approved.`);
    return `Registration approved. ${input.sendInvitations ? "The Principal and the Coordinator are invited." : "The school is now in onboarding."}`;
  },

  updateSchool(ctx: Context, input: { schoolId: string; name: string; board: string; city: string; state: string; teacherCount: number }) {
    const own = can(ctx.role, "team.manage");
    const school = own ? ctx.team(input.schoolId) : ctx.school("school.edit", input.schoolId, { anyStatus: true });
    if (own && school.status !== "onboarding") fail("Setup is complete. Ask FTSI to correct the school details.");
    school.name = text(input.name, "School name", 3, 120);
    school.board = text(input.board, "Board", 2, 40);
    school.city = text(input.city, "City", 2, 60);
    school.state = text(input.state, "State", 2, 60);
    school.teacherCount = count(input.teacherCount, "Teacher count", 1000);
    syncOnboarding(ctx, school.id);
    ctx.log(school.id, "school.updated", "schools", "School details updated.");
    return "School details saved.";
  },

  setAcademicSession(ctx: Context, input: { schoolId: string; startYear: number }) {
    const school = ctx.school("school.onboard", input.schoolId, { anyStatus: true });
    if (school.status !== "onboarding") fail("The session can only be changed while the school is being set up.");
    if (![2026, 2027].includes(input.startYear)) fail("Choose the 2026–27 or 2027–28 session.");
    school.sessionLabel = `${input.startYear}–${String(input.startYear + 1).slice(2)}`;
    school.sessionStartsOn = `${input.startYear}-04-01`;
    school.sessionEndsOn = `${input.startYear + 1}-03-31`;
    syncOnboarding(ctx, school.id);
    ctx.log(school.id, "session.updated", "academic_sessions", `Session ${school.sessionLabel} set.`);
    return `Academic session ${school.sessionLabel} saved.`;
  },

  toggleOnboardingItem(ctx: Context, input: { schoolId: string; itemId: string }) {
    const school = ctx.school("school.onboard", input.schoolId, { anyStatus: true });
    if (school.status !== "onboarding") fail("Setup is already complete.");
    const item = find(school.onboardingItems, input.itemId, "Setup item");
    if (!MANUAL_ONBOARDING.has(item.key)) fail("This item completes by itself when the underlying record exists.");
    const done = item.status !== "completed";
    item.status = done ? "completed" : "pending";
    item.completedBy = done ? ctx.actor : undefined;
    item.completedAt = done ? DEMO_TODAY : undefined;
    ctx.log(school.id, "onboarding.updated", "onboarding_items", `“${item.label}” marked ${item.status}.`);
    return done ? "Setup item completed." : "Setup item reopened.";
  },

  /* ------------------------------------------------------------ MOU */

  saveMouWording(ctx: Context, input: { body: string }) {
    ctx.allow("mou.wording");
    const body = input.body.replaceAll("\r", "").trim();
    if (body.length < 200 || body.length > 20_000) fail("The wording needs between 200 and 20,000 characters.");
    for (const key of MOU_REQUIRED) if (!body.includes(`{{${key}}}`)) fail(`Keep {{${key}}} in the wording. The system fills it in for each school.`);
    const draft = wording(ctx, "draft");
    if (draft) draft.body = body;
    else ctx.state.mouTemplates.unshift({ id: ctx.id("mt"), version: Math.max(0, ...ctx.state.mouTemplates.map((t) => t.version)) + 1, status: "draft", body });
    ctx.log(null, "mou_wording.saved", "mou_templates", "MOU wording saved as a draft.");
    return "Draft wording saved.";
  },

  approveMouWording(ctx: Context, input: { isApprovedByMerapath: boolean }) {
    ctx.allow("mou.wording");
    const draft = wording(ctx, "draft") ?? fail("There is no draft wording to approve.");
    if (!input.isApprovedByMerapath) fail("Confirm that Merapath has approved this wording.");
    if (undecidedParts(draft.body).length) fail("Some parts are still in square brackets. Decide them and save the wording first.");
    const old = wording(ctx, "approved");
    if (old) old.status = "retired";
    Object.assign(draft, { status: "approved", approvedByName: ctx.actor, approvedAt: ctx.now });
    ctx.log(null, "mou_wording.approved", "mou_templates", `MOU wording version ${draft.version} approved.`);
    return `Wording version ${draft.version} approved. New MOUs use it.`;
  },

  saveMou(ctx: Context, input: MouInput) {
    const school = joiningSchool(ctx, "mou.manage", input.schoolId);
    const startsOn = date(input.startsOn, "Start date");
    const endsOn = date(input.endsOn, "End date");
    if (endsOn <= startsOn || endsOn > addPlainDays(startsOn, 1830)) fail("The MOU must end after it starts, and within five years.");
    const pillars = [...new Set(input.pillars)].filter((n) => PILLARS.some((p) => p.number === n)).sort();
    if (!pillars.length) fail("Choose at least one pillar.");
    const template = wording(ctx, "approved") ?? wording(ctx, "draft") ?? fail("Write the MOU wording first.");
    const { open, signed } = currentMous(ctx.state, school.id);
    if (signed && startsOn <= signed.endsOn) fail(`The signed MOU runs until ${formatDisplayDate(signed.endsOn)}. Start the renewal after that day.`);
    if (open && open.status !== "draft" && open.status !== "changes") fail("This MOU is with the school. Cancel it before preparing another one.");
    const fields = {
      startsOn, endsOn, pillars, status: "draft" as const,
      commercialTerms: text(input.commercialTerms, "Commercial terms", 5, 2000),
      ftsiName: text(input.ftsiName, "Name of the person signing for Merapath", 3, 80), ftsiTitle: text(input.ftsiTitle, "Their position", 2, 80),
      schoolName: text(input.schoolName, "Name of the person signing for the school", 3, 80), schoolTitle: text(input.schoolTitle, "Their position", 2, 80),
    };
    let mou = open;
    if (!mou) {
      const id = ctx.id("mou");
      mou = { id, schoolId: school.id, number: `MOU-DEMO${String(ctx.state.sequence).padStart(4, "0")}`, version: (schoolMous(ctx.state, school.id)[0]?.version ?? 0) + 1, body: "", history: [], files: [], ...fields };
      ctx.state.mous.unshift(mou);
      mouEvent(ctx, mou, "Prepared");
    }
    Object.assign(mou, fields);
    mou.body = renderMou(template.body, mou, school);
    ctx.log(school.id, open ? "mou.updated" : "mou.prepared", "mous", `MOU version ${mou.version} ${open ? "updated" : "prepared"}.`);
    return "MOU saved. Read it, then send it to the Principal.";
  },

  sendMou(ctx: Context, input: { id: string }) {
    ctx.allow("mou.manage");
    const mou = find(ctx.state.mous, input.id, "MOU");
    const school = joiningSchool(ctx, "mou.manage", mou.schoolId);
    if (mou.status !== "draft") fail("Only a draft can be sent.");
    const template = wording(ctx, "approved") ?? fail("The MOU wording is not approved yet. An administrator approves it under Wording.");
    if (!schoolMember(ctx.state, school.id, "principal")) fail("The Principal has not joined yet. Send the Principal's invitation first.");
    mou.status = "review";
    mou.body = renderMou(template.body, mou, school);
    delete mou.changeRequest;
    mouEvent(ctx, mou, "Sent to the Principal");
    ctx.log(school.id, "mou.sent", "mous", `MOU version ${mou.version} sent to the Principal.`);
    ctx.notifyRole(school.id, "principal", "The MOU is ready for you to read", "mou_sent", `/school/${school.id}/mou`, "high");
    return "MOU sent to the Principal.";
  },

  decideMou(ctx: Context, input: { id: string; agree: boolean; note?: string }) {
    const mou = find(ctx.state.mous, input.id, "MOU");
    const school = joiningSchool(ctx, "mou.decide", mou.schoolId);
    if (mou.status !== "review") fail("This MOU is not waiting for your answer.");
    if (input.agree) {
      Object.assign(mou, { status: "agreed", agreedByName: ctx.actor, agreedAt: ctx.now });
      mouEvent(ctx, mou, "The Principal agreed to the text");
    } else {
      mou.changeRequest = text(input.note ?? "", "What to change", 5, 600);
      mou.status = "changes";
      mouEvent(ctx, mou, `The Principal asked for a change: ${mou.changeRequest}`);
    }
    ctx.log(school.id, input.agree ? "mou.agreed" : "mou.change_requested", "mous", input.agree ? "The Principal agreed to the MOU." : "The Principal asked for a change to the MOU.");
    ctx.notifyInternal("ops", `${school.name} ${input.agree ? "agreed to the MOU" : "asked for a change to the MOU"}`, "mou_answered", `/admin/mous/${school.id}`);
    return input.agree ? "Thank you. Now print, sign and upload the MOU." : "Your request is sent to FTSI.";
  },

  /** Demo Mode keeps the file's name only. In live mode the browser has already stored the PDF at `path`. */
  fileMou(ctx: Context, input: { id: string; kind: MouFileRecord["kind"]; path: string; name: string; signedOn?: string }) {
    const mou = find(ctx.state.mous, input.id, "MOU");
    const school = joiningSchool(ctx, ctx.role === "principal" && input.kind === "school_copy" ? "mou.decide" : "mou.manage", mou.schoolId);
    if (mou.status !== "agreed") fail("A signed copy can be added after the Principal agrees to the text.");
    const signedOn = input.kind === "final" ? date(input.signedOn ?? "", "Signing date") : undefined;
    if (signedOn && (signedOn > DEMO_TODAY || signedOn < addPlainDays(mou.agreedAt!.slice(0, 10), -1))) fail("The signing date must be between the day the Principal agreed and today.");
    mou.files.push({ id: ctx.id("mf"), kind: input.kind, path: input.path, name: text(input.name, "File name", 1, 200), byName: ctx.actor, at: ctx.now });
    if (!signedOn) {
      mouEvent(ctx, mou, "The school uploaded its signed copy");
      ctx.log(school.id, "mou.school_copy_added", "mous", "The school added its signed MOU copy.");
      ctx.notifyInternal("ops", `${school.name} uploaded its signed MOU`, "mou_school_signed", `/admin/mous/${school.id}`);
      return "Your signed copy is uploaded. FTSI signs next.";
    }
    mouEvent(ctx, mou, `Signed by both sides on ${formatDisplayDate(signedOn)}`);
    Object.assign(mou, { status: "signed", signedOn });
    completeItem(ctx, school, "agreement_signed");
    ctx.log(school.id, "mou.signed", "mous", `MOU version ${mou.version} signed by both sides.`);
    ctx.notifyRole(school.id, "principal", "The signed MOU is ready to download", "mou_signed", `/school/${school.id}/mou`);
    ctx.notifyRole(school.id, "coordinator", "The MOU is signed", "mou_signed", `/school/${school.id}`);
    return "The MOU is signed and stored.";
  },

  cancelMou(ctx: Context, input: { id: string; reason: string }) {
    ctx.allow("mou.manage");
    const mou = find(ctx.state.mous, input.id, "MOU");
    if (!isOpenMou(mou)) fail("This MOU is closed and cannot be changed.");
    const reason = text(input.reason, "Reason", 5, 300);
    if (mou.status !== "draft") ctx.notifyRole(mou.schoolId, "principal", "FTSI cancelled the MOU. A new one will follow.", "mou_cancelled", `/school/${mou.schoolId}/mou`);
    mou.status = "cancelled";
    mouEvent(ctx, mou, `Cancelled: ${reason}`);
    ctx.log(mou.schoolId, "mou.cancelled", "mous", `MOU version ${mou.version} cancelled.`);
    return "MOU cancelled.";
  },

  /* ------------------------------------------ induction and orientation */

  finishInductionPart(ctx: Context, input: { schoolId: string; part: InductionPart }) {
    const school = joiningSchool(ctx, "induction.take", input.schoolId);
    if (!INDUCTION.some((p) => p.key === input.part)) fail("Induction part not found.");
    const mine = () => ctx.state.inductionReads.filter((r) => r.schoolId === school.id && r.userId === ctx.userId);
    if (!mine().some((r) => r.part === input.part)) ctx.state.inductionReads.push({ schoolId: school.id, userId: ctx.userId, part: input.part });
    const left = INDUCTION.length - mine().length;
    if (left) return `Done. ${left} ${left === 1 ? "part" : "parts"} left.`;
    ctx.log(school.id, "induction.finished", "induction_reads", `${ctx.actor} finished the induction.`);
    return "You have finished the induction.";
  },

  saveOrientation(ctx: Context, input: OrientationInput) {
    ctx.allow("orientation.manage");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.at)) fail("Choose a start time.");
    const before = input.id ? find(ctx.state.orientations, input.id, "Session") : undefined;
    if (before && before.status !== "scheduled") fail("Only a planned session can be changed.");
    // People have already said that they will come, so it stays with the same school.
    const schoolId = before ? before.schoolId : input.schoolId || null;
    if (schoolId && !before) joiningSchool(ctx, "orientation.manage", schoolId);
    const audience = (["principal", "coordinator", "pillar_lead", "teacher"] as const).filter((r) => input.audience.includes(r));
    if (!audience.length) fail("Choose who the session is for.");
    const startsAt = fromIndia(date(input.on, "Date"), input.at);
    if (startsAt <= ctx.now || input.on > addPlainDays(DEMO_TODAY, 365)) fail("Choose a time from now to one year ahead.");
    const minutes = count(input.minutes, "Length in minutes", 480);
    if (minutes < 15) fail("A session needs at least 15 minutes.");
    const fields = {
      schoolId, audience, startsAt, minutes, title: text(input.title, "Title", 3, 120), about: text(input.about, "What it covers", 5, 600),
      agenda: input.agenda.trim() ? text(input.agenda, "Agenda", 1, 1000) : "", host: text(input.host, "Who leads it", 3, 80), meetingUrl: link(input.meetingUrl, "Meeting link"),
    };
    const isNewTime = before?.startsAt !== startsAt;
    const session: OrientationRecord = before ? Object.assign(before, fields) : { id: ctx.id("or"), status: "scheduled", materials: [], ...fields };
    if (!before) ctx.state.orientations.push(session);
    ctx.log(schoolId, before ? "orientation.updated" : "orientation.planned", "orientation_sessions", `Live session “${session.title}” ${before ? "changed" : "planned"}.`);
    if (isNewTime) for (const { school, user } of sessionPeople(ctx.state, session)) ctx.notify(user.id, `${before ? "New time for the orientation session:" : "Orientation session on"} ${formatDisplayDate(input.on)}, ${input.at}`, "orientation_planned", `/school/${school.id}/induction`);
    return before ? "Session saved." : "Session planned. The people it is for have been told.";
  },

  cancelOrientation(ctx: Context, input: { id: string; reason: string }) {
    ctx.allow("orientation.manage");
    const session = find(ctx.state.orientations, input.id, "Session");
    if (session.status !== "scheduled") fail("Only a planned session can be cancelled.");
    Object.assign(session, { status: "cancelled", cancelReason: text(input.reason, "Reason", 5, 300) });
    ctx.log(session.schoolId, "orientation.cancelled", "orientation_sessions", `Live session “${session.title}” cancelled.`);
    for (const s of ctx.state.orientationSeats.filter((x) => x.sessionId === session.id)) ctx.notify(s.userId, `Cancelled: ${session.title}`, "orientation_cancelled", `/school/${s.schoolId}/induction`, "high");
    return "Session cancelled. The people who were coming have been told.";
  },

  recordOrientation(ctx: Context, input: { id: string; attended: Array<{ userId: string; schoolId: string }>; recordingUrl: string; materials: Array<{ label: string; url: string }> }) {
    ctx.allow("orientation.manage");
    const session = find(ctx.state.orientations, input.id, "Session");
    if (session.status === "cancelled") fail("This session was cancelled.");
    if (session.startsAt > ctx.now) fail("Record the session after it has started.");
    if (input.materials.length > 5) fail("Add at most five materials.");
    const materials = input.materials.map((m) => ({ label: text(m.label, "Name of the material", 2, 80), url: link(m.url, "Link to the material") }));
    const recordingUrl = link(input.recordingUrl, "Recording", true) || undefined;
    const came = (userId: string, schoolId: string) => input.attended.some((a) => a.userId === userId && a.schoolId === schoolId);
    const seats = () => ctx.state.orientationSeats.filter((s) => s.sessionId === session.id);
    for (const { school, user } of sessionPeople(ctx.state, session))
      if (came(user.id, school.id) && !seats().some((s) => s.userId === user.id && s.schoolId === school.id)) ctx.state.orientationSeats.push({ id: ctx.id("os"), sessionId: session.id, schoolId: school.id, userId: user.id, attended: true });
    for (const s of seats()) {
      s.attended = came(s.userId, s.schoolId);
      if (!s.attended) { delete s.rating; delete s.feedback; }
      else if (session.status === "scheduled") ctx.notify(s.userId, "How was the orientation session? Give your feedback", "orientation_feedback", `/school/${s.schoolId}/induction`);
    }
    Object.assign(session, { status: "held", recordingUrl, materials });
    const total = seats().filter((s) => s.attended).length;
    ctx.log(session.schoolId, "orientation.recorded", "orientation_sessions", `Attendance recorded for “${session.title}”.`);
    return `Saved. ${total} ${total === 1 ? "person" : "people"} attended.`;
  },

  joinOrientation(ctx: Context, input: { schoolId: string; id: string; join: boolean }) {
    const school = joiningSchool(ctx, "induction.take", input.schoolId);
    const session = ownOrientation(ctx, input.id, school.id);
    if (session.status !== "scheduled") fail("This session is over or cancelled.");
    const others = ctx.state.orientationSeats.filter((s) => !(s.sessionId === session.id && s.schoolId === school.id && s.userId === ctx.userId));
    ctx.state.orientationSeats = input.join ? [...others, { id: ctx.id("os"), sessionId: session.id, schoolId: school.id, userId: ctx.userId, attended: null }] : others;
    return input.join ? "You are on the list. The meeting link is shown here." : "You are no longer on the list.";
  },

  rateOrientation(ctx: Context, input: { schoolId: string; id: string; rating: number; feedback: string }) {
    const school = joiningSchool(ctx, "induction.take", input.schoolId);
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) fail("Choose a rating from 1 to 5.");
    const seat = ctx.state.orientationSeats.find((s) => s.sessionId === input.id && s.schoolId === school.id && s.userId === ctx.userId && s.attended) ?? fail("Feedback opens for people who attended.");
    seat.rating = input.rating;
    seat.feedback = optionalText(input.feedback, "Feedback") || undefined;
    return "Thank you for your feedback.";
  },

  activateSchool(ctx: Context, input: { schoolId: string }) {
    const school = ctx.school("school.activate", input.schoolId, { anyStatus: true });
    if (school.status !== "onboarding") fail("Only a school in onboarding can be activated.");
    const open = school.onboardingItems.filter((i) => i.isMandatory && i.status !== "completed");
    if (open.length) fail(`${open.length} mandatory setup ${open.length === 1 ? "item is" : "items are"} still open.`);
    school.status = "active";
    ctx.log(school.id, "school.activated", "schools", `${school.name} activated.`);
    ctx.notifyRole(school.id, "coordinator", "Your school is active. Start the readiness audit.", "school_activated", `/school/${school.id}/audit`, "high");
    ctx.notifyRole(school.id, "mentor", `${school.name} is active`, "school_activated", `/mentor/schools/${school.id}`);
    return `${school.name} is now active.`;
  },

  setSchoolStatus(ctx: Context, input: { schoolId: string; status: "active" | "paused"; reason: string }) {
    const school = ctx.school("school.edit", input.schoolId, { anyStatus: true });
    if (!["active", "paused"].includes(school.status) || school.status === input.status) fail("This status change is not available.");
    const reason = text(input.reason, "Reason", 5, 300);
    school.status = input.status;
    ctx.log(school.id, `school.${input.status}`, "schools", `Status changed to ${input.status}: ${reason}`);
    return input.status === "paused" ? "School paused. Its records are now read-only." : "School reactivated.";
  },

  addClassSection(ctx: Context, input: { schoolId: string; grade: number; section: string; girls: number; boys: number }) {
    const school = ctx.team(input.schoolId, "school.onboard");
    if (!Number.isInteger(input.grade) || input.grade < 1 || input.grade > 12) fail("Grade must be between 1 and 12.");
    const section = input.section.trim().toUpperCase();
    if (!/^[A-Z]$/.test(section)) fail("Section must be a single letter.");
    if (school.classSections.some((c) => c.grade === input.grade && c.section === section)) fail(`Grade ${input.grade}${section} already exists.`);
    school.classSections.push({
      id: ctx.id("cs"), schoolId: school.id, grade: input.grade, section,
      girlsCount: count(input.girls, "Girls", 200), boysCount: count(input.boys, "Boys", 200),
    });
    school.classSections.sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section));
    recount(school);
    syncOnboarding(ctx, school.id);
    ctx.log(school.id, "class_section.added", "class_sections", `Grade ${input.grade}${section} added.`);
    return `Grade ${input.grade}${section} added.`;
  },

  removeClassSection(ctx: Context, input: { schoolId: string; id: string }) {
    const school = ctx.team(input.schoolId, "school.onboard");
    const row = find(school.classSections, input.id, "Class section");
    const name = `${row.grade}${row.section}`;
    if (ctx.state.activities.some((a) => a.schoolId === school.id && a.sectionsCovered.includes(name)))
      fail(`Grade ${name} is used by an activity and must be kept.`);
    school.classSections = school.classSections.filter((c) => c.id !== row.id);
    recount(school);
    syncOnboarding(ctx, school.id);
    ctx.log(school.id, "class_section.removed", "class_sections", `Grade ${name} removed.`);
    return `Grade ${name} removed.`;
  },

  setPillarLead(ctx: Context, input: { schoolId: string; pillarNumber: number; userId: string | null }) {
    const school = ctx.team(input.schoolId);
    const pillar = PILLARS.find((p) => p.number === input.pillarNumber) ?? fail("Pillar not found.");
    const rest = school.pillarLeads.filter((l) => l.pillarNumber !== pillar.number);
    if (input.userId) {
      const userId = ctx.owner(school.id, input.userId);
      if (rest.filter((l) => l.userId === userId).length >= 2) fail("One person can lead at most two pillars.");
      rest.push({ schoolId: school.id, pillarNumber: pillar.number, userId });
      ctx.notify(userId, `You now lead Pillar ${pillar.number}: ${pillar.name}`, "pillar_lead_set", `/school/${school.id}/pillars/${pillar.number}`);
    }
    school.pillarLeads = rest;
    ctx.log(school.id, "pillar_lead.updated", "pillar_leads", `Pillar ${pillar.number} lead ${input.userId ? "assigned" : "removed"}.`);
    return input.userId ? "Pillar lead saved." : "Pillar lead removed.";
  },

  /** A null id adds a club. */
  saveClub(ctx: Context, input: { schoolId: string; id: string | null; name: string; championId: string; meetingDay: string }) {
    const school = ctx.team(input.schoolId);
    if (!MEETING_DAYS.some((d) => d === input.meetingDay)) fail("Choose a meeting day.");
    const details = { name: text(input.name, "Club name", 3, 80), teacherChampionId: ctx.owner(school.id, input.championId), meetingDay: input.meetingDay };
    if (input.id) Object.assign(find(school.clubChapters, input.id, "Club"), details);
    else school.clubChapters.push({ id: ctx.id("cl"), schoolId: school.id, ...details });
    ctx.log(school.id, input.id ? "club.updated" : "club.added", "club_chapters", `${details.name} ${input.id ? "updated" : "added"}.`);
    return input.id ? "Club saved." : "Club added.";
  },

  /* --------------------------------------------- people and mentors */

  proposeMentor(ctx: Context, input: { schoolId: string; mentorId: string; startsOn: string; note: string }) {
    const school = ctx.school("mentor.propose", input.schoolId, { anyStatus: true });
    const mentor = ctx.state.users.find((u) => u.id === input.mentorId && u.isActive && u.internalRoles.includes("mentor")) ?? fail("Choose an active mentor.");
    if (activeMentorId(ctx.state, school.id) === mentor.id) fail(`${mentor.fullName} already mentors this school.`);
    if (ctx.state.mentorAssignments.some((a) => a.schoolId === school.id && a.status === "proposed")) fail("A proposal for this school is already waiting for a decision.");
    if (date(input.startsOn, "Start date") < DEMO_TODAY || input.startsOn > school.sessionEndsOn) fail("The start date must fall between today and the end of the session.");
    ctx.state.mentorAssignments.push({
      id: ctx.id("ma"), schoolId: school.id, mentorId: mentor.id, startsOn: input.startsOn, endsOn: school.sessionEndsOn,
      status: "proposed", handoverNote: optionalText(input.note, "Handover note"),
    });
    ctx.log(school.id, "mentor.proposed", "mentor_assignments", `${mentor.fullName} proposed as mentor.`);
    ctx.notifyInternal("programme", `Mentor assignment proposed for ${school.name}`, "mentor_proposed", "/admin/mentors");
    return "Proposal sent to the Programme Director.";
  },

  decideMentor(ctx: Context, input: { id: string; approve: boolean }) {
    ctx.allow("mentor.decide");
    const row = find(ctx.state.mentorAssignments, input.id, "Assignment");
    if (row.status !== "proposed") fail("This proposal has already been decided.");
    const mentor = find(ctx.state.users, row.mentorId, "Mentor");
    if (!input.approve) {
      row.status = "ended";
      row.endsOn = DEMO_TODAY;
      ctx.log(row.schoolId, "mentor.declined", "mentor_assignments", `Proposal for ${mentor.fullName} declined.`);
      return "Proposal declined.";
    }
    for (const old of ctx.state.mentorAssignments.filter((a) => a.schoolId === row.schoolId && a.status === "active")) {
      old.endsOn = addPlainDays(row.startsOn, -1);
      if (row.startsOn <= DEMO_TODAY) old.status = "ended";
    }
    row.status = "active";
    row.approvedBy = ctx.actor;
    syncOnboarding(ctx, row.schoolId);
    ctx.log(row.schoolId, "mentor.approved", "mentor_assignments", `${mentor.fullName} approved as mentor from ${row.startsOn}.`);
    ctx.notify(mentor.id, "You have a new assigned school", "mentor_approved", `/mentor/schools/${row.schoolId}`);
    ctx.notifyInternal("ops", `Mentor approved: ${mentor.fullName}`, "mentor_approved", `/admin/schools/${row.schoolId}`);
    return `${mentor.fullName} approved.`;
  },

  createInvitation(ctx: Context, input: { fullName: string; email: string; role: AppRole; schoolId: string | null }) {
    const internal = isInternalRole(input.role);
    const schoolId = internal ? null : input.schoolId;
    mayInvite(ctx, input.role, schoolId);
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) fail("Enter a valid email address.");
    if (ctx.state.users.some((u) => u.email === email)) fail("This person already has an account.");
    if (ctx.state.invitations.some((i) => i.email === email && i.status === "pending")) fail("An invitation for this address is already waiting. Send it again from the list.");
    const fullName = text(input.fullName, "Full name", 3, 80);
    if (["principal", "coordinator"].includes(input.role) && schoolId && schoolMember(ctx.state, schoolId, input.role))
      fail(`This school already has an active ${ROLE_META[input.role].label}.`);
    ctx.state.invitations.unshift({ id: ctx.id("inv"), email, fullName, role: input.role, schoolId, expiresAt: addPlainDays(DEMO_TODAY, 7), status: "pending", createdAt: DEMO_TODAY });
    ctx.log(schoolId, "invitation.created", "invitations", `${ROLE_META[input.role].label} invitation created for ${fullName}.`);
    return "Invitation recorded. Demo Mode does not send email.";
  },

  revokeInvitation(ctx: Context, input: { id: string }) {
    const row = find(ctx.state.invitations, input.id, "Invitation");
    mayInvite(ctx, row.role, row.schoolId);
    if (row.status === "accepted" || row.status === "revoked") fail("Only a waiting invitation can be cancelled.");
    row.status = "revoked";
    ctx.log(row.schoolId, "invitation.revoked", "invitations", `Invitation for ${row.fullName} cancelled.`);
    return "Invitation cancelled.";
  },

  resendInvitation(ctx: Context, input: { id: string }) {
    const row = find(ctx.state.invitations, input.id, "Invitation");
    mayInvite(ctx, row.role, row.schoolId);
    if (row.status === "accepted") fail("This invitation has already been used.");
    if (row.status === "revoked") fail("This invitation was cancelled. Invite the person again.");
    row.status = "pending";
    row.expiresAt = addPlainDays(DEMO_TODAY, 7);
    ctx.log(row.schoolId, "invitation.sent", "invitations", `Invitation for ${row.fullName} sent again.`);
    return "Invitation renewed for 7 days. Demo Mode does not send email.";
  },

  /** Staff only. Each person is invited on their own, so one problem does not stop the others. */
  inviteTeachers(ctx: Context, input: { schoolId: string; people: Array<{ fullName: string; email: string }> }) {
    let invited = 0;
    const refused: string[] = [];
    for (const person of input.people) {
      try {
        commands.createInvitation(ctx, { ...person, role: "teacher", schoolId: input.schoolId });
        invited += 1;
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        refused.push(`${person.fullName}: ${error.message}`);
      }
    }
    if (!invited) fail(refused.join(" ") || "Add at least one teacher.");
    return [`${invited} ${invited === 1 ? "teacher" : "teachers"} invited. Demo Mode does not send email.`, ...refused].join(" ");
  },

  /** Stands in for the invited person opening their email link. Labelled as simulated in the UI. */
  simulateAcceptance(ctx: Context, input: { id: string }) {
    const row = find(ctx.state.invitations, input.id, "Invitation");
    mayInvite(ctx, row.role, row.schoolId);
    if (row.status !== "pending") fail("Only a pending invitation can be accepted.");
    if (["principal", "coordinator"].includes(row.role) && row.schoolId && schoolMember(ctx.state, row.schoolId, row.role))
      fail(`This school already has an active ${ROLE_META[row.role].label}.`);
    row.status = "accepted";
    const id = ctx.id("u");
    ctx.state.users.push({
      id, fullName: row.fullName, email: row.email, phone: "", digestEnabled: true, isActive: true,
      internalRoles: isInternalRole(row.role) ? [row.role] : [],
      memberships: isInternalRole(row.role) || !row.schoolId ? [] : [{ id: ctx.id("m"), schoolId: row.schoolId, role: row.role, status: "active", startsOn: DEMO_TODAY, endsOn: null }],
    });
    if (row.schoolId) syncOnboarding(ctx, row.schoolId);
    ctx.log(row.schoolId, "invitation.accepted", "invitations", `${row.fullName} joined (simulated acceptance).`);
    return `Acceptance simulated. ${row.fullName} is now available as a demo account.`;
  },

  endMembership(ctx: Context, input: { userId: string; membershipId: string; reason: string }) {
    ctx.allow("membership.end");
    const user = find(ctx.state.users, input.userId, "Person");
    const row = find(user.memberships, input.membershipId, "Membership");
    if (row.status !== "active") fail("This membership has already ended.");
    const reason = text(input.reason, "Reason", 5, 300);
    const open = ctx.state.activities.filter((a) => a.schoolId === row.schoolId && a.teacherId === user.id && !["accepted", "cancelled"].includes(a.status)).length;
    if (open) fail(`${user.fullName} still owns ${open} open ${open === 1 ? "activity" : "activities"}. Complete or cancel them first.`);
    row.status = "ended";
    row.endsOn = DEMO_TODAY;
    const school = find(ctx.state.schools, row.schoolId, "School");
    school.pillarLeads = school.pillarLeads.filter((l) => l.userId !== user.id);
    syncOnboarding(ctx, school.id);
    ctx.log(school.id, "membership.ended", "memberships", `${user.fullName}'s ${ROLE_META[row.role].label} access ended: ${reason}`);
    return `${user.fullName}'s access has ended.`;
  },

  updateSetting(ctx: Context, input: { key: string; value: string }) {
    ctx.allow("setting.update");
    if (input.key !== "programme_version") fail("This rule is fixed in Release 1.");
    const setting = ctx.state.settings.find((s) => s.key === input.key) ?? fail("Setting not found.");
    const value = input.value.trim();
    if (!/^\d{4}\.\d{1,2}$/.test(value)) fail("Use the format year.number, for example 2026.2.");
    ctx.log(null, "setting.updated", "app_settings", `${setting.label}: ${setting.value} → ${value}`);
    setting.value = value;
    setting.updatedAt = DEMO_TODAY;
    return "Setting saved.";
  },

  /* ------------------------------------------------ readiness audit */

  startAudit(ctx: Context, input: { schoolId: string; kind?: AuditKind; visitOn: string }) {
    const school = ctx.school("audit.edit", input.schoolId);
    const kind = input.kind ?? "baseline";
    if (schoolAudit(ctx.state, school.id, kind)) fail("This school already has this audit for the session.");
    if (kind === "endline" && !canStartMarchReview(ctx.state, school)) fail("The March review opens on 1 March, after the April audit is agreed.");
    ctx.state.audits.push({
      id: ctx.id("aud"), schoolId: school.id, kind, status: "draft", visitOn: date(input.visitOn, "Visit date"),
      dueOn: addWorkingDays(input.visitOn, 10, schoolHolidays(ctx.state, school.id)), answers: [], pillarLevels: {}, gaps: [], surveys: [],
    });
    ctx.log(school.id, "audit.started", "audits", "Readiness audit started.");
    return "Readiness audit started.";
  },

  /** Saves a group of answers together: if one is refused, none are saved. */
  saveAuditAnswers(ctx: Context, input: { schoolId: string; kind?: AuditKind; answers: Array<{ questionId: string; answer: "yes" | "partly" | "no"; note: string; /** What the person had on screen. */ seen?: { answer: string; note: string } | null }> }) {
    const school = ctx.school("audit.edit", input.schoolId);
    const audit = draftAudit(ctx.state, school.id, input.kind);
    if (!input.answers.length) fail("Choose at least one answer.");
    for (const given of input.answers) {
      const question = find(ctx.state.auditQuestions, given.questionId, "Question");
      if (given.answer !== "yes" && !given.note.trim()) fail("Partly and No answers need a short note.");
      const before = audit.answers.find((x) => x.questionId === question.id);
      audit.answers = [...audit.answers.filter((x) => x.questionId !== question.id), { questionId: question.id, answer: given.answer, note: optionalText(given.note, "Note") }];
      // A mentor's adjusted level stands until one of the pillar's answers actually changes.
      if (before?.answer === given.answer && audit.pillarLevels[question.pillarNumber]) continue;
      const own = new Set(ctx.state.auditQuestions.filter((q) => q.pillarNumber === question.pillarNumber).map((q) => q.id));
      const all = audit.answers.filter((x) => own.has(x.questionId));
      if (all.length === own.size) {
        const suggestedLevel = getSuggestedPillarLevel(all.map((g) => g.answer));
        audit.pillarLevels[question.pillarNumber] = { level: suggestedLevel, suggestedLevel };
      }
    }
    ctx.log(school.id, "audit.answered", "audits", `Audit answers saved: ${audit.answers.length} of ${ctx.state.auditQuestions.length}.`);
    return `Answers saved. ${audit.answers.length} of ${ctx.state.auditQuestions.length} answered.`;
  },

  setPillarLevel(ctx: Context, input: { schoolId: string; kind?: AuditKind; pillarNumber: number; level: 1 | 2 | 3 | 4 }) {
    const school = ctx.school("audit.edit", input.schoolId);
    if (ctx.role !== "mentor") fail("Only the mentor can adjust a suggested level.");
    const row = draftAudit(ctx.state, school.id, input.kind).pillarLevels[input.pillarNumber] ?? fail("Answer all three questions first.");
    if (![1, 2, 3, 4].includes(input.level)) fail("Choose a level from 1 to 4.");
    row.level = input.level;
    ctx.log(school.id, "audit.level_set", "audits", `Pillar ${input.pillarNumber} set to level ${input.level} (suggested ${row.suggestedLevel}).`);
    return `Pillar ${input.pillarNumber} set to level ${input.level}.`;
  },

  saveAuditSummary(ctx: Context, input: { schoolId: string; kind?: AuditKind; gaps: string[]; gapPillars?: number[]; surveys: AuditRecord["surveys"] }) {
    const school = ctx.school("audit.edit", input.schoolId);
    const audit = draftAudit(ctx.state, school.id, input.kind);
    const gaps = input.gaps.map((g, i) => ({ g, pillar: input.gapPillars?.[i] ?? 0 })).filter(({ g }) => g.trim()).slice(0, 3);
    audit.gaps = gaps.map(({ g }) => text(g, "Priority gap", 5, 200));
    audit.gapPillars = gaps.map(({ pillar }) => pillar);
    audit.surveys = input.surveys.map((s) => {
      if (!(s.averageScore >= 0 && s.averageScore <= 100)) fail("Survey averages must be between 0 and 100.");
      if (count(s.respondents, "Survey respondents") < 5) fail("Each survey needs at least 5 replies, so that nobody can be identified.");
      return { ...s };
    });
    ctx.log(school.id, "audit.updated", "audits", "Priority gaps and survey totals saved.");
    return "Gaps and survey totals saved.";
  },

  signAudit(ctx: Context, input: { schoolId: string; kind?: AuditKind }) {
    const school = ctx.school("audit.sign", input.schoolId);
    const audit = schoolAudit(ctx.state, school.id, input.kind) ?? fail("Start the readiness audit first.");
    if (audit.status === "locked") fail("This audit is already locked.");
    const open = ctx.state.auditQuestions.length - audit.answers.length;
    if (open) fail(`${open} ${open === 1 ? "question is" : "questions are"} still unanswered.`);
    if (!audit.gaps.length) fail("Record at least one priority gap before signing.");
    if (audit.surveys.length < 3) fail("Enter the three survey totals before signing.");
    if (ctx.role === "mentor") {
      if (audit.signedByMentorAt) fail("You have already signed this audit.");
      audit.signedByMentorName = ctx.actor;
      audit.signedByMentorAt = ctx.now;
      audit.status = "verified";
    } else {
      if (audit.signedByPrincipalAt) fail("You have already signed this audit.");
      audit.signedByPrincipalName = ctx.actor;
      audit.signedByPrincipalAt = ctx.now;
      audit.status = "principal_signed";
    }
    delete audit.returnReason;
    const other = ctx.role === "mentor" ? "principal" : "mentor";
    if (audit.signedByMentorAt && audit.signedByPrincipalAt) {
      audit.status = "locked";
      audit.lockedAt = ctx.now;
      if (audit.kind === "endline") {
        ctx.log(school.id, "audit.locked", "audits", "March review signed by both parties and locked.");
        ctx.notifyRole(school.id, "coordinator", "The March review is agreed.", "audit_locked", `/school/${school.id}/audit`);
        return "Signed. The March review is now locked.";
      }
      ctx.log(school.id, "audit.locked", "audits", "Readiness baseline signed by both parties and locked.");
      ctx.notifyRole(school.id, "coordinator", "The readiness baseline is locked. Start the year plan.", "audit_locked", `/school/${school.id}/plan`, "high");
      return "Signed. The baseline is now locked.";
    }
    ctx.log(school.id, "audit.signed", "audits", `Readiness audit signed by the ${ROLE_META[ctx.role].label}.`);
    ctx.notifyRole(school.id, other, `${audit.kind === "endline" ? "March review" : "Readiness audit"} is waiting for your signature`, "audit_signed", `/school/${school.id}/audit`, "high");
    return `Signed. The ${other === "mentor" ? "mentor" : "Principal"} still has to sign.`;
  },

  returnAudit(ctx: Context, input: { schoolId: string; kind?: AuditKind; reason: string }) {
    const school = ctx.school("audit.sign", input.schoolId);
    const audit = schoolAudit(ctx.state, school.id, input.kind);
    if (!audit || !["verified", "principal_signed"].includes(audit.status)) return fail("Only a signed audit that is not yet locked can be returned.");
    audit.returnReason = text(input.reason, "Reason", 10, 400);
    audit.status = "draft";
    delete audit.signedByMentorAt;
    delete audit.signedByMentorName;
    delete audit.signedByPrincipalAt;
    delete audit.signedByPrincipalName;
    ctx.log(school.id, "audit.returned", "audits", "Readiness audit returned for correction.");
    ctx.notifyRole(school.id, "coordinator", "Readiness audit returned for correction", "audit_returned", `/school/${school.id}/audit`, "high");
    return "Audit returned. Earlier signatures were cleared.";
  },

  addSuggestion(ctx: Context, input: { schoolId: string; pillarNumber: number; text: string; source: "audit" | "activity" | "scorecard" }) {
    const school = ctx.school("audit.edit", input.schoolId);
    if (!PILLARS.some((p) => p.number === input.pillarNumber)) fail("Choose a pillar.");
    const idea = text(input.text, "Suggestion", 5, 300);
    if (ctx.state.planSuggestions.some((s) => s.schoolId === school.id && s.pillarNumber === input.pillarNumber && s.text === idea)) fail("This is already in the year plan suggestions.");
    ctx.state.planSuggestions.push({ id: ctx.id("sg"), schoolId: school.id, pillarNumber: input.pillarNumber, source: input.source, text: idea, status: "open" });
    ctx.log(school.id, "plan.suggested", "plan_suggestions", `Suggestion added for Pillar ${input.pillarNumber}.`);
    return `Added to the suggestions for Pillar ${input.pillarNumber}.`;
  },

  closeSuggestion(ctx: Context, input: { id: string; used: boolean }) {
    const row = find(ctx.state.planSuggestions, input.id, "Suggestion");
    ctx.school("plan.edit", row.schoolId);
    if (row.status !== "open") fail("This suggestion is already closed.");
    row.status = input.used ? "used" : "dismissed";
    ctx.log(row.schoolId, "plan.suggestion_closed", "plan_suggestions", `Suggestion for Pillar ${row.pillarNumber} closed.`);
    return input.used ? "Marked as planned." : "Suggestion removed.";
  },

  /* ---------------------------------------------------- year plan */

  startPlan(ctx: Context, input: { schoolId: string }) {
    const plan = newPlanVersion(ctx, ctx.school("plan.edit", input.schoolId));
    return plan.version === 1 ? "Year plan started." : `Version ${plan.version} started. The approved version stays in force until the new one is approved.`;
  },

  savePlanSteps(ctx: Context, input: { schoolId: string; steps: PlanStepInput[] }) {
    const school = ctx.school("plan.edit", input.schoolId);
    const open = workingPlan(ctx.state, school.id);
    const plan = open ?? newPlanVersion(ctx, school);
    if (plan.status !== "draft") fail("This plan is with the Principal and cannot be edited.");
    if (!input.steps.length) fail("Choose at least one step.");
    let blocked = 0;
    for (const step of input.steps) {
      if (!YEAR_STEPS.some((s) => s.code === step.code && s.occurrence === step.occurrence)) fail("Step not found.");
      plan.steps = plan.steps.filter((s) => s.code !== step.code || s.occurrence !== step.occurrence);
      if (step.status === "planned") {
        const on = date(step.plannedOn ?? "", "Date");
        if (on < school.sessionStartsOn || on > school.sessionEndsOn) fail(`The date must fall in the ${school.sessionLabel} session.`);
        if (step.sectionIds?.some((id) => !school.classSections.some((c) => c.id === id))) fail("Class not found.");
        plan.steps.push({ code: step.code, occurrence: step.occurrence, status: "planned", plannedOn: on, sectionIds: step.sectionIds ?? [], teacherId: step.teacherId ? ctx.owner(school.id, step.teacherId) : undefined });
        if (blockedDateFor(ctx.state, school.id, on)) blocked += 1;
      } else if (step.status === "not_this_year") {
        plan.steps.push({ code: step.code, occurrence: step.occurrence, status: "not_this_year", reason: text(step.reason ?? "", "Reason", 5, 200), sectionIds: [] });
      }
    }
    ctx.log(school.id, "plan.steps_saved", "annual_plans", `Year plan version ${plan.version}: ${input.steps.length} steps changed.`);
    return `${input.steps.length === 1 ? "Step saved." : `${input.steps.length} steps saved.`}${!open && plan.version > 1 ? ` This opened version ${plan.version}. Submit it when you are ready.` : ""}${blocked ? (blocked === 1 ? " One date falls on blocked dates." : ` ${blocked} dates fall on blocked dates.`) : ""}`;
  },

  savePlan(ctx: Context, input: { schoolId: string; goals: string[]; targets: Record<string, number>; startsLater: Record<number, string>; submit: boolean }) {
    const school = ctx.school("plan.edit", input.schoolId);
    const plan = workingPlan(ctx.state, school.id) ?? fail("Start a plan version first.");
    if (plan.status !== "draft") fail("This plan is with the Principal and cannot be edited.");
    plan.goals = input.goals.filter((g) => g.trim()).slice(0, 3).map((g) => text(g, "Goal", 10, 240));
    for (const target of plan.targets) {
      const value = input.targets[target.key];
      if (value !== undefined) target.agreedValue = count(value, target.label, target.unit === "%" ? 100 : 1000);
    }
    plan.startsLaterPillars = Object.fromEntries(
      Object.entries(input.startsLater).filter(([, reason]) => reason.trim()).map(([n, reason]) => [n, text(reason, "Later-start reason", 5, 200)]),
    );
    if (!input.submit) {
      ctx.log(school.id, "plan.saved", "annual_plans", `Year plan version ${plan.version} saved.`);
      return "Draft saved.";
    }
    if (!plan.goals.length) fail("Add at least one school goal before submitting.");
    plan.status = "submitted";
    plan.submittedAt = ctx.now;
    delete plan.returnReason;
    ctx.log(school.id, "plan.submitted", "annual_plans", `Year plan version ${plan.version} submitted.`);
    ctx.notifyRole(school.id, "principal", `Year plan version ${plan.version} is waiting for your decision`, "plan_submitted", `/school/${school.id}/approvals`, "high");
    return "Plan submitted to the Principal.";
  },

  decidePlan(ctx: Context, input: { id: string; approve: boolean; reason?: string }) {
    const plan = find(ctx.state.annualPlans, input.id, "Plan");
    const school = ctx.school("plan.decide", plan.schoolId);
    if (plan.status !== "submitted") fail("This plan is not waiting for a decision.");
    if (!input.approve) {
      plan.returnReason = text(input.reason ?? "", "Reason", 10, 400);
      plan.status = "draft";
      ctx.log(school.id, "plan.returned", "annual_plans", `Year plan version ${plan.version} returned.`);
      ctx.notifyRole(school.id, "coordinator", `Year plan version ${plan.version} was returned`, "plan_returned", `/school/${school.id}/plan`, "high");
      return "Plan returned to the Coordinator.";
    }
    const previous = approvedPlan(ctx.state, school.id);
    if (previous) previous.status = "superseded";
    plan.status = "approved";
    plan.decidedByName = ctx.actor;
    plan.decidedAt = ctx.now;
    ctx.log(school.id, "plan.approved", "annual_plans", `Year plan version ${plan.version} approved.`);
    ctx.notifyRole(school.id, "coordinator", `Year plan version ${plan.version} approved`, "plan_approved", `/school/${school.id}/plan`);
    ctx.notifyRole(school.id, "mentor", `${school.name}: year plan approved`, "plan_approved", `/school/${school.id}/plan`);
    return `Year plan version ${plan.version} approved.`;
  },

  setLaunchDate(ctx: Context, input: { schoolId: string; launchOn: string }) {
    const school = ctx.team(input.schoolId, "school.onboard");
    if (date(input.launchOn, "Launch meeting date") < school.sessionStartsOn || input.launchOn > school.sessionEndsOn) fail(`Choose a date inside the ${school.sessionLabel} session.`);
    school.launchOn = input.launchOn;
    completeItem(ctx, school, "launch_date_set");
    ctx.log(school.id, "launch.set", "schools", `Launch meeting set for ${input.launchOn}.`);
    if (ctx.role !== "principal") ctx.notifyRole(school.id, "principal", `Launch meeting on ${formatDisplayDate(input.launchOn)}`, "launch_set", `/school/${school.id}`);
    return "Launch meeting date saved.";
  },

  acknowledgePolicy(ctx: Context, input: { schoolId: string }) {
    const school = ctx.team(input.schoolId);
    completeItem(ctx, school, "policy_acknowledged");
    ctx.log(school.id, "onboarding.updated", "onboarding_items", "Student privacy rule agreed.");
    return "Thank you. This step is complete.";
  },

  addBlockedDate(ctx: Context, input: { schoolId: string; startsOn: string; endsOn: string; kind: BlockedDateRecord["kind"]; label: string }) {
    const school = ctx.team(input.schoolId);
    if (date(input.endsOn, "End date") < date(input.startsOn, "Start date")) fail("The end date must be on or after the start date.");
    if (input.startsOn < school.sessionStartsOn || input.endsOn > school.sessionEndsOn) fail(`Dates must fall inside the ${school.sessionLabel} session.`);
    ctx.state.blockedDates.push({ id: ctx.id("bd"), schoolId: school.id, startsOn: input.startsOn, endsOn: input.endsOn, kind: input.kind, label: text(input.label, "Label", 3, 80) });
    const clashes = ctx.state.activities.filter(
      (a) => a.schoolId === school.id && ["submitted", "approved"].includes(a.status) && a.plannedOn >= input.startsOn && a.plannedOn <= input.endsOn,
    ).length;
    ctx.log(school.id, "calendar.blocked", "blocked_dates", `${input.label.trim()} blocked.`);
    return clashes ? `Dates blocked. ${clashes} planned ${clashes === 1 ? "activity falls" : "activities fall"} inside this period.` : "Dates blocked.";
  },

  removeBlockedDate(ctx: Context, input: { id: string }) {
    const row = find(ctx.state.blockedDates, input.id, "Blocked date");
    ctx.team(row.schoolId);
    ctx.state.blockedDates = ctx.state.blockedDates.filter((b) => b.id !== row.id);
    ctx.log(row.schoolId, "calendar.unblocked", "blocked_dates", `${row.label} removed.`);
    return "Blocked dates removed.";
  },

  /* ---------------------------------------------------------- tasks */

  finishTask(ctx: Context, input: { id: string }) {
    const task = closableTask(ctx, input.id);
    Object.assign(task, { status: "done", reason: undefined, closedAt: ctx.now, closedByName: ctx.actor });
    ctx.log(task.schoolId, "task.done", "school_tasks", `Task done: ${task.title}`);
    return "Task done.";
  },

  skipTask(ctx: Context, input: { id: string; reason: string }) {
    const task = closableTask(ctx, input.id);
    Object.assign(task, { status: "not_needed", reason: text(input.reason, "Reason", 5, 200), closedAt: ctx.now, closedByName: ctx.actor });
    ctx.log(task.schoolId, "task.not_needed", "school_tasks", `Task not needed: ${task.title}`);
    return "Task marked as not needed.";
  },

  reopenTask(ctx: Context, input: { id: string }) {
    const task = closableTask(ctx, input.id, true);
    if (task.closedByPlan) fail("The year plan closed this task. Plan the step again to open it.");
    Object.assign(task, { status: "open", reason: undefined, closedAt: undefined, closedByName: undefined });
    task.history.push({ at: ctx.now, text: "Opened again" });
    ctx.log(task.schoolId, "task.reopened", "school_tasks", `Task opened again: ${task.title}`);
    return "Task is open again.";
  },

  changeTaskOwner(ctx: Context, input: { id: string; ownerId: string }) {
    const task = find(ctx.state.tasks, input.id, "Task");
    ctx.school("task.assign", task.schoolId);
    if (task.role === "mentor" || isOfficeTask(task)) fail("This task belongs to FTSI.");
    if (task.status !== "open") fail("This task is already closed.");
    const owner = ctx.owner(task.schoolId, input.ownerId);
    if (task.ownerId === owner) fail("This person already has the task.");
    const name = (id?: string) => ctx.state.users.find((u) => u.id === id)?.fullName ?? "";
    task.history.push({ at: ctx.now, text: task.ownerId ? `Moved from ${name(task.ownerId)} to ${name(owner)}` : `Given to ${name(owner)}` });
    Object.assign(task, { ownerId: owner, ownerChosen: true });
    ctx.log(task.schoolId, "task.owner_changed", "school_tasks", `Task given to ${name(owner)}: ${task.title}`);
    ctx.notify(owner, task.title, "task_given", `/school/${task.schoolId}/tasks`);
    return `Task given to ${name(owner)}.`;
  },

  addEventTasks(ctx: Context, input: { schoolId: string; event: TaskEvent }) {
    const school = ctx.school("task.event", input.schoolId);
    const added = addEventTasks(ctx.state, school, input.event);
    if (!added) fail("These tasks were already added today.");
    ctx.log(school.id, "task.event_added", "school_tasks", `${added} tasks added: ${input.event}.`);
    return `${added} ${added === 1 ? "task" : "tasks"} added.`;
  },

  /* ----------------------------------------------------- activities */

  saveActivity(ctx: Context, input: ActivityInput) {
    const school = ctx.school("activity.create", input.schoolId);
    if (!approvedPlan(ctx.state, school.id)) fail("The Principal must approve the year plan before activities are created.");
    const existing = input.id ? find(ctx.state.activities, input.id, "Activity") : undefined;
    if (existing && (existing.schoolId !== school.id || !canWorkOnActivity(ctx.state, ctx.session, existing))) fail("Activity not found.");
    if (existing && existing.status !== "draft") fail("Only a draft can be edited.");

    const own = ACTIVITY_TYPES[input.type]?.pillars ?? fail("Choose an activity type.");
    const pillarNumber = (own.length === 1 ? own[0] : own.find((n) => n === input.pillarNumber)) ?? fail("Choose a pillar.");
    if (ctx.role === "teacher" && input.teacherId !== ctx.userId) fail("Teachers can only create their own activities.");
    if (ctx.role === "pillar_lead" && input.teacherId !== ctx.userId && !leadsPillar(school, ctx.userId, pillarNumber)) fail("For a pillar you do not lead, you can only plan your own activities.");
    const step = input.stepCode ? yearStep(input.stepCode, input.stepOccurrence ?? 1) ?? fail("Year-plan step not found.") : undefined;
    if (step && step.pillarNumber !== pillarNumber) fail("This step belongs to another pillar. Choose a type of that pillar.");
    if (input.type === "cyber_capsule" && !input.capsule) fail("Choose capsule 1 or capsule 2.");

    const plannedOn = date(input.plannedOn, "Planned date");
    if (plannedOn < DEMO_TODAY || plannedOn > school.sessionEndsOn) fail(`Choose a date from ${formatDisplayDate(DEMO_TODAY)} to ${formatDisplayDate(school.sessionEndsOn)}.`);
    if (!/^\d{2}:\d{2}$/.test(input.startTime)) fail("Enter a start time.");
    const clash = blockedDateFor(ctx.state, school.id, plannedOn);
    const override = optionalText(input.clashOverrideReason, "Reason for using a blocked date");
    if (clash && input.submit && override.length < 10) fail(`${formatDisplayDate(plannedOn)} is blocked for ${clash.label}. Choose another date or give a reason (at least 10 characters).`);

    const known = new Set(school.classSections.map((c) => `${c.grade}${c.section}`));
    if (input.sectionsCovered.some((s) => !known.has(s))) fail("Choose class sections from this school.");
    if (input.submit && !["teacher_training", "pillar_work"].includes(input.type) && !input.sectionsCovered.length) fail("Choose at least one class section.");

    const checks = ACTIVITY_CHECKS.map((c) => {
      const given = input.checks.find((x) => x.key === c.key);
      const reason = optionalText(given?.notNeededReason, "Not-needed reason");
      return { ...c, isDone: c.key !== "approval" && !!given?.isDone, ...(reason ? { notNeededReason: reason } : {}) };
    });
    const open = checks.filter((c) => c.key !== "approval" && !c.isDone && !c.notNeededReason);
    if (input.submit && open.length) fail(`Complete the readiness check: ${open.map((c) => c.label.toLowerCase()).join("; ")}.`);

    const fields = {
      type: input.type,
      pillarNumber,
      linkedPillars: input.linkedPillars.filter((n) => n !== pillarNumber && PILLARS.some((p) => p.number === n)),
      title: text(input.title, "Title", 5, 100),
      objective: input.submit ? text(input.objective, "Objective", 10, 300) : optionalText(input.objective, "Objective"),
      expectedOutcome: input.submit ? text(input.expectedOutcome, "Expected outcome", 10, 300) : optionalText(input.expectedOutcome, "Expected outcome"),
      plannedOn,
      startTime: input.startTime,
      venue: text(input.venue, "Venue", 2, 80),
      teacherId: ctx.owner(school.id, input.teacherId),
      supportLevel: input.supportLevel,
      capsule: input.type === "cyber_capsule" ? input.capsule : undefined,
      stepCode: step?.code,
      stepOccurrence: step?.occurrence,
      sectionsCovered: input.type === "teacher_training" ? [] : input.sectionsCovered,
      clashOverrideReason: clash && override ? override : undefined,
      checks,
      status: input.submit ? ("submitted" as const) : ("draft" as const),
    };
    const activity: ActivityRecord = existing ?? { id: ctx.id("act"), schoolId: school.id, updates: [], ...fields };
    if (existing) Object.assign(existing, fields);
    else ctx.state.activities.push(activity);
    if (input.submit) {
      delete activity.returnReason;
      ctx.log(school.id, "activity.submitted", "activities", `“${activity.title}” submitted for approval.`);
      ctx.notifyRole(school.id, "principal", `Activity waiting for your decision: ${activity.title}`, "activity_submitted", `/school/${school.id}/activities/${activity.id}`);
      return "Activity submitted to the Principal.";
    }
    ctx.log(school.id, existing ? "activity.updated" : "activity.created", "activities", `“${activity.title}” saved as draft.`);
    return "Draft saved.";
  },

  decideActivity(ctx: Context, input: { id: string; approve: boolean; reason?: string }) {
    const activity = find(ctx.state.activities, input.id, "Activity");
    ctx.school("activity.decide", activity.schoolId);
    if (activity.status !== "submitted") fail("This activity is not waiting for a decision.");
    const path = `/school/${activity.schoolId}/activities/${activity.id}`;
    if (!input.approve) {
      activity.returnReason = text(input.reason ?? "", "Reason", 10, 400);
      activity.status = "draft";
      ctx.log(activity.schoolId, "activity.returned", "activities", `“${activity.title}” returned.`);
      ctx.notify(activity.teacherId, `Activity returned: ${activity.title}`, "activity_returned", path, "high");
      return "Activity returned to its owner.";
    }
    activity.status = activity.plannedOn <= DEMO_TODAY ? "report_due" : "approved";
    activity.approvedByName = ctx.actor;
    activity.approvedAt = ctx.now;
    for (const c of activity.checks) if (c.key === "approval") c.isDone = true;
    ctx.log(activity.schoolId, "activity.approved", "activities", `“${activity.title}” approved.`);
    ctx.notify(activity.teacherId, `Activity approved: ${activity.title}`, "activity_approved", path);
    return "Activity approved.";
  },

  cancelActivity(ctx: Context, input: { id: string; reason: string }) {
    const activity = find(ctx.state.activities, input.id, "Activity");
    const capability = ctx.role === "principal" ? "activity.decide" : "activity.create";
    ctx.school(capability, activity.schoolId);
    if (ctx.role !== "principal" && !canWorkOnActivity(ctx.state, ctx.session, activity)) fail("Activity not found.");
    if (!["draft", "submitted", "approved", "report_due"].includes(activity.status) || activity.report) fail("An activity with a report cannot be cancelled.");
    activity.cancelReason = text(input.reason, "Reason", 10, 400);
    activity.status = "cancelled";
    ctx.log(activity.schoolId, "activity.cancelled", "activities", `“${activity.title}” cancelled.`);
    return "Activity cancelled.";
  },

  addActivityUpdate(ctx: Context, input: { id: string; text: string }) {
    const activity = find(ctx.state.activities, input.id, "Activity");
    ctx.school("activity.create", activity.schoolId);
    if (!canWorkOnActivity(ctx.state, ctx.session, activity)) fail("Activity not found.");
    if (!["approved", "report_due"].includes(activity.status)) fail("Updates can be added between approval and reporting.");
    activity.updates.push({ id: ctx.id("upd"), at: ctx.now, byName: ctx.actor, text: text(input.text, "Update", 5, 400) });
    ctx.log(activity.schoolId, "activity.progress", "activities", `Implementation update added to “${activity.title}”.`);
    return "Update added.";
  },

  submitReport(ctx: Context, input: ReportInput) {
    const activity = find(ctx.state.activities, input.id, "Activity");
    const school = ctx.school("activity.create", activity.schoolId);
    if (!canWorkOnActivity(ctx.state, ctx.session, activity)) fail("Activity not found.");
    // Sending the same report again, after a lost answer, is not an error and makes no second report.
    if (activity.status === "report_submitted" && activity.report?.outcomeText === input.outcomeText.trim() && activity.report.conductedOn === input.conductedOn) return "Report sent. Your mentor has it.";
    if (activity.status !== "report_due") fail(activity.status === "approved" ? "The report opens on the planned date." : "This activity is not waiting for a report.");
    const conductedOn = date(input.conductedOn, "Conducted date");
    if (conductedOn > DEMO_TODAY || conductedOn < school.sessionStartsOn) fail("The conducted date must fall in this session and cannot be in the future.");
    const training = activity.type === "teacher_training";
    const totals = sectionTotals(school, activity.sectionsCovered);
    const girls = count(input.girls, "Girls");
    const boys = count(input.boys, "Boys");
    const teachers = count(input.teachers, "Teachers", school.teacherCount);
    if (activity.type === "pillar_work" && girls + boys + teachers === 0) fail("Enter how many people attended.");
    if (!training && activity.type !== "pillar_work" && girls + boys === 0) fail("Enter how many students attended.");
    if (training && teachers === 0) fail("Enter how many teachers attended.");
    if (girls > totals.girls || boys > totals.boys) fail(`Attendance cannot exceed the covered sections (${totals.girls} girls, ${totals.boys} boys).`);
    if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) fail("Rate the activity from 1 to 5.");
    const quiz = activity.type === "cyber_capsule";
    if (quiz) {
      if (input.quizAverage === undefined || !(input.quizAverage >= 0 && input.quizAverage <= 100)) fail("Enter the quiz average from 0 to 100.");
      if (!input.quizRespondents || count(input.quizRespondents, "Quiz respondents") > girls + boys) fail("Quiz respondents must be between 1 and the number of students who attended.");
    }
    const photoLinks = (input.photoLinks ?? []).map((l) => l.trim()).filter(Boolean);
    if (photoLinks.length > 2) fail("Add at most two photo links.");
    if (photoLinks.some((l) => !isSafeEvidenceUrl(l))) fail("Enter a complete https:// link to the school's own storage.");
    if (photoLinks.length && !input.photoConsent) fail("Confirm that written parental consent is held for every student shown.");
    activity.report = {
      id: activity.report?.id ?? ctx.id("rep"),
      activityId: activity.id,
      conductedOn, girls, boys, teachers,
      guests: count(input.guests, "Guests", 500),
      outcomeText: text(input.outcomeText, "Outcome", 10),
      whatStudentsLearnt: text(input.whatStudentsLearnt, training ? "What teachers learnt" : "What students learnt", 10),
      whatToChange: text(input.whatToChange, "What to change", 5),
      rating: input.rating,
      ...(quiz ? { quizAverage: input.quizAverage, quizRespondents: input.quizRespondents } : {}),
      photoLinks,
      dueOn: activity.report?.dueOn ?? addWorkingDays(activity.plannedOn, 3, schoolHolidays(ctx.state, school.id)),
      submittedAt: ctx.now,
      status: "submitted",
    };
    activity.status = "report_submitted";
    ctx.log(school.id, "report.submitted", "activity_reports", `Report submitted for “${activity.title}”.`);
    ctx.notifyRole(school.id, "mentor", `Report submitted: ${activity.title}`, "report_submitted", "/mentor/reviews");
    return "Report sent. Your mentor has it.";
  },

  reviewReport(ctx: Context, input: { id: string; accept: boolean; note: string }) {
    const activity = find(ctx.state.activities, input.id, "Activity");
    ctx.school("report.review", activity.schoolId);
    if (activity.status !== "report_submitted" || !activity.report) return fail("This report is not waiting for review.");
    const { report } = activity;
    report.reviewNote = input.accept ? optionalText(input.note, "Feedback") : text(input.note, "Reason", 10);
    report.reviewedByName = ctx.actor;
    report.reviewedAt = ctx.now;
    report.status = input.accept ? "accepted" : "returned";
    activity.status = input.accept ? "accepted" : "report_due";
    const outcome = input.accept ? "accepted" : "returned";
    ctx.log(activity.schoolId, `report.${outcome}`, "activity_reports", `Report for “${activity.title}” ${outcome}.`);
    ctx.notify(activity.teacherId, `Report ${outcome}: ${activity.title}`, `report_${outcome}`, `/school/${activity.schoolId}/activities/${activity.id}`, input.accept ? "normal" : "high");
    return input.accept ? "Report accepted. It now counts towards the live scorecard." : "Report returned. The original due date still applies.";
  },

  proposeImprovement(ctx: Context, input: { id: string; text: string }) {
    const { activity, side, agreed } = improving(ctx, input.id);
    if (agreed?.agreedAt) fail("The change for next time is already agreed.");
    const row: ImprovementRecord = {
      id: agreed?.id ?? ctx.id("imp"), schoolId: activity.schoolId, activityId: activity.id, type: activity.type, stepCode: activity.stepCode,
      text: text(input.text, "Change", 10, 300), proposedSide: side, proposedByName: ctx.actor,
    };
    ctx.state.improvements = [...ctx.state.improvements.filter((i) => i.id !== row.id), row];
    ctx.log(activity.schoolId, "improvement.proposed", "activity_improvements", `Change for next time proposed for “${activity.title}”.`);
    const title = `Agree one change for next time: ${activity.title}`;
    const path = `/school/${activity.schoolId}/activities/${activity.id}`;
    if (side === "mentor") ctx.notify(activity.teacherId, title, "improvement_proposed", path);
    else ctx.notifyRole(activity.schoolId, "mentor", title, "improvement_proposed", path);
    return side === "mentor" ? "Saved. The teacher now agrees it." : "Saved. The mentor now agrees it.";
  },

  agreeImprovement(ctx: Context, input: { id: string }) {
    const { activity, side, agreed } = improving(ctx, input.id);
    if (!agreed) return fail("Write the change first.");
    if (agreed.agreedAt) fail("The change for next time is already agreed.");
    if (agreed.proposedSide === side) fail(side === "mentor" ? "The teacher has to agree your proposal." : "The mentor has to agree your proposal.");
    Object.assign(agreed, { agreedByName: ctx.actor, agreedAt: ctx.now });
    ctx.log(activity.schoolId, "improvement.agreed", "activity_improvements", `Change for next time agreed for “${activity.title}”.`);
    return "Agreed. You will see this when the activity is planned again.";
  },

  /* ------------------------------------------------ evidence and lab */

  saveEvidence(ctx: Context, input: EvidenceInput) {
    const school = ctx.school("evidence.add", input.schoolId);
    const requirement = find(ctx.state.evidenceRequirements, input.requirementId, "Checklist item");
    if (ctx.role === "pillar_lead" && !leadsPillar(school, ctx.userId, requirement.pillarNumber)) fail("You can only add evidence for the pillars you lead.");
    const existing = input.id ? find(ctx.state.evidenceItems, input.id, "Evidence") : undefined;
    if (existing && existing.schoolId !== school.id) fail("Evidence not found.");
    if (existing?.status === "accepted" && !existing.linkBrokenAt) fail("Accepted evidence cannot be changed.");
    const evidenceOn = date(input.evidenceOn, "Evidence date");
    if (evidenceOn > DEMO_TODAY || evidenceOn < school.sessionStartsOn) fail("The evidence date must fall in this session and cannot be in the future.");
    const url = input.url?.trim() ?? "";
    if (input.storage === "link" && !isSafeEvidenceUrl(url)) fail("Enter a complete https:// link to the school's own storage.");
    if (input.hasStudentMedia && input.storage !== "link") fail("Student media must stay in the school's own storage and be referenced by a link.");
    if (input.hasStudentMedia && !input.consentConfirmed) fail("Confirm that written parental consent is held for every student shown.");
    const activity = input.activityId ? find(ctx.state.activities, input.activityId, "Activity") : undefined;
    if (activity && activity.schoolId !== school.id) fail("Activity not found.");
    const item: EvidenceItemRecord = {
      id: existing?.id ?? ctx.id("ev"), schoolId: school.id, requirementId: requirement.id, title: requirement.label,
      ...(activity ? { activityId: activity.id } : {}),
      evidenceOn, storage: input.storage, ...(input.storage === "link" ? { url } : {}),
      hasStudentMedia: input.hasStudentMedia, consentConfirmed: input.hasStudentMedia && input.consentConfirmed, sentAt: ctx.now, status: "added",
    };
    if (existing) ctx.state.evidenceItems = ctx.state.evidenceItems.map((e) => (e.id === existing.id ? item : e));
    else ctx.state.evidenceItems.push(item);
    ctx.log(school.id, existing ? "evidence.corrected" : "evidence.added", "evidence_items", `Evidence ${existing ? "corrected" : "added"}: ${requirement.label}.`);
    ctx.notifyRole(school.id, "mentor", `Evidence to review: ${requirement.label}`, "evidence_added", "/mentor/reviews");
    return "Evidence sent for mentor review.";
  },

  reviewEvidence(ctx: Context, input: { id: string; accept: boolean; note: string }) {
    const item = find(ctx.state.evidenceItems, input.id, "Evidence");
    ctx.school("evidence.review", item.schoolId);
    if (item.status !== "added") fail("This evidence is not waiting for review.");
    item.reviewNote = input.accept ? optionalText(input.note, "Feedback") : text(input.note, "Reason", 10);
    item.status = input.accept ? "accepted" : "returned";
    item.reviewedByName = ctx.actor;
    item.reviewedAt = ctx.now;
    ctx.log(item.schoolId, `evidence.${item.status}`, "evidence_items", `Evidence ${item.status}: ${item.title}.`);
    ctx.notifyRole(item.schoolId, "coordinator", `Evidence ${item.status}: ${item.title}`, `evidence_${item.status}`, `/school/${item.schoolId}/evidence`, input.accept ? "normal" : "high");
    return `Evidence ${item.status}.`;
  },

  reportBrokenLink(ctx: Context, input: { id: string }) {
    const item = find(ctx.state.evidenceItems, input.id, "Evidence");
    const school = ctx.state.schools.find((s) => s.id === item.schoolId);
    if (!canAccessSchool(ctx.state, ctx.session, item.schoolId) || !(ctx.role === "mentor" || !isInternalRole(ctx.role))) fail("Evidence not found.");
    if (school?.status !== "active") fail("This school is not active.");
    if (!item.url) fail("This record has no link.");
    if (item.linkBrokenAt) fail("This link is already reported. The school will replace it.");
    item.linkBrokenAt = ctx.now;
    ctx.log(item.schoolId, "evidence.link_broken", "evidence_items", `Link reported broken: ${item.title}.`);
    ctx.notifyRole(item.schoolId, "coordinator", `A link does not open: ${item.title}`, "evidence_link_broken", `/school/${item.schoolId}/evidence`, "high");
    return "Thank you. The Coordinator will replace the link.";
  },

  writeHelp(ctx: Context, input: { schoolId: string; activityId?: string; pillarNumber?: number; text: string }) {
    const school = ctx.school("help.write", input.schoolId);
    const activity = input.activityId ? find(ctx.state.activities, input.activityId, "Activity") : undefined;
    if (activity && activity.schoolId !== school.id) fail("Activity not found.");
    const pillar = activity ? undefined : PILLARS.find((p) => p.number === input.pillarNumber) ?? fail("Choose a pillar.");
    const side = ctx.role === "mentor" ? ("mentor" as const) : ("school" as const);
    const about = { schoolId: school.id, ...(activity ? { activityId: activity.id } : { pillarNumber: pillar!.number }) };
    if (side === "mentor" && !helpThread(ctx.state, about).length) fail("The Coordinator starts the question. Use a check-in or an action to write to the school first.");
    ctx.state.helpMessages.push({ id: ctx.id("help"), ...about, side, authorName: ctx.actor, text: text(input.text, "Message", 5, 400), at: ctx.now });
    const name = activity?.title ?? pillar!.name;
    const path = `/school/${school.id}/${activity ? `activities/${activity.id}` : `pillars/${pillar!.number}`}`;
    ctx.log(school.id, "help.written", "help_messages", `Help needed: ${name}.`);
    if (side === "mentor") {
      ctx.notifyRole(school.id, "coordinator", `Your mentor answered: ${name}`, "help_answered", path);
      return "Answer sent to the Coordinator.";
    }
    ctx.notifyRole(school.id, "mentor", `Help needed: ${name}`, "help_needed", path, "high");
    return "Sent to your mentor.";
  },

  saveLabWeek(ctx: Context, input: { schoolId: string; weekStartsOn: string; timetabled: number; used: number }) {
    const school = ctx.school("lab.log", input.schoolId);
    const week = date(input.weekStartsOn, "Week");
    if (parsePlainDate(week).getUTCDay() !== 1) fail("Choose a Monday as the start of the week.");
    if (week > DEMO_TODAY || week < addPlainDays(school.sessionStartsOn, -6)) fail("Choose a week in this session that has already started.");
    const timetabled = count(input.timetabled, "Timetabled periods", 60);
    const used = count(input.used, "Used periods", 60);
    if (!timetabled) fail("Timetabled periods must be at least 1.");
    if (used > timetabled) fail("Used periods cannot exceed timetabled periods.");
    const existing = ctx.state.labLogs.find((l) => l.schoolId === school.id && l.weekStartsOn === week);
    if (existing) Object.assign(existing, { timetabled, used });
    else ctx.state.labLogs.push({ id: ctx.id("lab"), schoolId: school.id, weekStartsOn: week, timetabled, used });
    ctx.log(school.id, "lab.logged", "lab_logs", `Lab use for the week of ${week}: ${used} of ${timetabled} periods.`);
    return existing ? "Lab week updated." : "Lab week saved.";
  },

  /* ------------------------------------------------ mentor and follow-up */

  logCheckIn(ctx: Context, input: { schoolId: string; heldOn: string; done: string; due: string; blocked: string; nextStep: string }) {
    const school = ctx.school("checkin.log", input.schoolId);
    if (date(input.heldOn, "Date") > DEMO_TODAY || input.heldOn < school.sessionStartsOn) fail("The check-in date must fall in this session and cannot be in the future.");
    ctx.state.checkIns.unshift({
      id: ctx.id("ci"), schoolId: school.id, mentorId: ctx.userId, heldOn: input.heldOn,
      done: text(input.done, "What was done", 5), due: text(input.due, "What is due", 3),
      blocked: text(input.blocked, "What is blocked", 3), nextStep: text(input.nextStep, "Next step", 5),
    });
    ctx.log(school.id, "check_in.logged", "check_ins", "Weekly check-in recorded.");
    ctx.notifyRole(school.id, "coordinator", "Your mentor recorded this week's check-in", "check_in_logged", `/school/${school.id}/actions`);
    return "Check-in recorded.";
  },

  planVisit(ctx: Context, input: { schoolId: string; plannedOn: string }) {
    const school = ctx.school("visit.log", input.schoolId);
    if (date(input.plannedOn, "Visit date") < DEMO_TODAY || input.plannedOn > school.sessionEndsOn) fail("Choose a date from today to the end of the session.");
    const month = `${input.plannedOn.slice(0, 7)}-01`;
    if (ctx.state.visits.some((v) => v.schoolId === school.id && v.month === month)) fail("A visit is already recorded for that month.");
    ctx.state.visits.push({ id: ctx.id("vis"), schoolId: school.id, mentorId: ctx.userId, month, plannedOn: input.plannedOn, observation: "", status: "planned", pillarNotes: [] });
    ctx.log(school.id, "visit.planned", "visits", `Monthly visit planned for ${input.plannedOn}.`);
    ctx.notifyRole(school.id, "principal", `Mentor visit planned for ${formatDisplayDate(input.plannedOn)}`, "visit_planned", `/school/${school.id}/actions`);
    return "Visit planned.";
  },

  recordVisit(ctx: Context, input: { id: string; heldOn: string; observation: string; pillarNotes: Array<{ pillarNumber: number; mainResult: string; helpNeeded: string }> }) {
    const visit = find(ctx.state.visits, input.id, "Visit");
    const school = ctx.school("visit.log", visit.schoolId);
    if (visit.status !== "planned") fail("This visit has already been recorded.");
    if (date(input.heldOn, "Visit date") > DEMO_TODAY || input.heldOn.slice(0, 7) !== visit.month.slice(0, 7)) fail("The visit date must fall in the planned month and cannot be in the future.");
    const notes = input.pillarNotes.filter((n) => n.mainResult.trim());
    if (!notes.length) fail("Record the result for at least one pillar.");
    visit.heldOn = input.heldOn;
    visit.observation = text(input.observation, "Overall observation", 10);
    visit.pillarNotes = notes.map((n) => {
      const counts = visitCounts(ctx.state, school.id, visit.month, n.pillarNumber);
      return {
        pillarNumber: n.pillarNumber,
        plannedCount: counts.planned,
        doneCount: counts.done,
        mainResult: text(n.mainResult, "Main result", 5, 300),
        helpNeeded: optionalText(n.helpNeeded, "Help needed"),
      };
    });
    visit.status = "held";
    ctx.log(school.id, "visit.recorded", "visits", "Monthly visit notes recorded.");
    ctx.notifyRole(school.id, "principal", "Monthly visit notes are ready for your agreement", "visit_recorded", `/school/${school.id}/actions`, "high");
    return "Visit notes sent to the Principal for agreement.";
  },

  agreeVisit(ctx: Context, input: { id: string }) {
    const visit = find(ctx.state.visits, input.id, "Visit");
    ctx.school("visit.agree", visit.schoolId);
    if (visit.status !== "held") fail("These visit notes are not waiting for agreement.");
    visit.status = "closed";
    visit.principalAgreedByName = ctx.actor;
    visit.principalAgreedAt = ctx.now;
    ctx.log(visit.schoolId, "visit.agreed", "visits", "Monthly visit notes agreed.");
    ctx.notify(visit.mentorId, "The Principal agreed your visit notes", "visit_agreed", `/mentor/schools/${visit.schoolId}`);
    return "Visit notes agreed and closed.";
  },

  createAction(ctx: Context, input: { schoolId: string; title: string; ownerId: string; dueOn: string; pillarNumber?: number; sourceType: "audit" | "check_in" | "visit" | "scorecard" | "manual" }) {
    const school = ctx.school("action.create", input.schoolId);
    if (date(input.dueOn, "Due date") < DEMO_TODAY || input.dueOn > school.sessionEndsOn) fail("The due date must fall between today and the end of the session.");
    const ownerId = ctx.owner(school.id, input.ownerId);
    const title = text(input.title, "Action", 5, 200);
    ctx.state.actions.unshift({ id: ctx.id("ac"), schoolId: school.id, sourceType: input.sourceType, title, ownerId, dueOn: input.dueOn, status: "open", ...(input.pillarNumber ? { pillarNumber: input.pillarNumber } : {}) });
    ctx.log(school.id, "action.created", "actions", `Improvement action added: ${title}`);
    ctx.notify(ownerId, `New improvement action: ${title}`, "action_created", `/school/${school.id}/actions`);
    return "Improvement action added.";
  },

  completeAction(ctx: Context, input: { id: string }) {
    const row = find(ctx.state.actions, input.id, "Action");
    const school = ctx.state.schools.find((s) => s.id === row.schoolId);
    if (!canAccessSchool(ctx.state, ctx.session, row.schoolId) || !(row.ownerId === ctx.userId || can(ctx.role, "action.create"))) fail("Only the owner, Coordinator, Principal or mentor can close this action.");
    if (school?.status !== "active") fail("This school is not active.");
    if (row.status !== "open") fail("This action is already closed.");
    row.status = "done";
    row.completedAt = ctx.now;
    ctx.log(row.schoolId, "action.completed", "actions", `Action completed: ${row.title}`);
    return "Action completed.";
  },

  createRecovery(ctx: Context, input: { schoolId: string; pillarNumber: number; cause: string; ownerId: string; dueOn: string; expectedResult: string }) {
    const school = ctx.school("recovery.manage", input.schoolId);
    if (ctx.state.recoveryPlans.some((r) => r.schoolId === school.id && r.pillarNumber === input.pillarNumber && r.status === "open")) fail("This pillar already has an open recovery plan.");
    if (date(input.dueOn, "Due date") <= DEMO_TODAY || input.dueOn > addPlainDays(DEMO_TODAY, 30)) fail("A recovery plan must finish within 30 days.");
    ctx.state.recoveryPlans.unshift({
      id: ctx.id("rp"), schoolId: school.id, pillarNumber: input.pillarNumber, quarter: currentQuarter(ctx.state, school),
      cause: text(input.cause, "Cause", 10, 400), ownerId: ctx.owner(school.id, input.ownerId), startsOn: DEMO_TODAY, dueOn: input.dueOn,
      expectedResult: text(input.expectedResult, "Expected result", 10, 400), status: "open",
    });
    ctx.notify(input.ownerId, `You own a recovery plan for Pillar ${input.pillarNumber}`, "recovery_created", `/school/${school.id}/actions`);
    ctx.log(school.id, "recovery.created", "recovery_plans", `Recovery plan opened for Pillar ${input.pillarNumber}.`);
    ctx.notifyRole(school.id, "principal", `Recovery plan opened for Pillar ${input.pillarNumber}`, "recovery_created", `/school/${school.id}/actions`);
    return "Recovery plan opened.";
  },

  closeRecovery(ctx: Context, input: { id: string; status: "achieved" | "missed"; actualResult: string }) {
    const row = find(ctx.state.recoveryPlans, input.id, "Recovery plan");
    ctx.school("recovery.manage", row.schoolId);
    if (row.status !== "open") fail("This recovery plan is already closed.");
    row.actualResult = text(input.actualResult, "Actual result", 10, 400);
    row.status = input.status;
    ctx.log(row.schoolId, `recovery.${input.status}`, "recovery_plans", `Pillar ${row.pillarNumber} recovery plan closed as ${input.status}.`);
    return "Recovery plan closed.";
  },

  /* ----------------------------------------------------- scorecards */

  confirmIndicators(ctx: Context, input: { schoolId: string; quarter: Quarter; certifiedTeachers: number; testedPrototypes: number }) {
    const school = ctx.school("scorecard.prepare", input.schoolId);
    const { quarter } = input;
    if (!QUARTERS.includes(quarter) || !quarterStarted(school, quarter, DEMO_TODAY)) fail("This quarter has not started yet.");
    if (["ready", "signed"].includes(latestScorecard(ctx.state, school.id, quarter)?.status ?? "")) fail("The scorecard is with the signatories. Return it before you change the counts.");
    const others = ctx.state.indicators.filter((i) => i.schoolId === school.id && i.quarter !== quarter);
    const certifiedTeachers = count(input.certifiedTeachers, "Certified teachers", school.teacherCount);
    const testedPrototypes = count(input.testedPrototypes, "Tested prototypes", 500);
    const lower = (a: { certifiedTeachers: number; testedPrototypes: number }, b: typeof a) => a.certifiedTeachers < b.certifiedTeachers || a.testedPrototypes < b.testedPrototypes;
    const now = { certifiedTeachers, testedPrototypes };
    if (others.some((i) => (i.quarter < quarter ? lower(now, i) : lower(i, now)))) fail("Year-to-date counts cannot be lower than an earlier quarter.");
    ctx.state.indicators = [
      ...ctx.state.indicators.filter((i) => !(i.schoolId === school.id && i.quarter === quarter)),
      { schoolId: school.id, quarter, certifiedTeachers, testedPrototypes, confirmedByName: ctx.actor },
    ];
    ctx.log(school.id, "indicators.confirmed", "indicators", `${quarter.toUpperCase()} counts confirmed.`);
    return "Quarter counts confirmed.";
  },

  saveStartFigures(ctx: Context, input: { schoolId: string; values: Partial<Record<ScorecardAreaKey, number>> }) {
    const school = ctx.school("scorecard.prepare", input.schoolId);
    if (ctx.state.scorecards.some((s) => s.schoolId === school.id && s.status === "released")) fail("Starting figures are fixed once the first scorecard is released.");
    const areas = Object.keys(AREA_DESCRIPTIONS) as ScorecardAreaKey[];
    const values: Partial<Record<ScorecardAreaKey, number>> = {};
    for (const area of areas) {
      const value = input.values[area];
      if (value === undefined) continue;
      const isCount = ["ai_in_teaching", "innovation_projects", "industry_engagement"].includes(area);
      if (!Number.isFinite(value) || value < 0 || value > (isCount ? 1000 : 100)) fail("Percentages go from 0 to 100, and counts from 0 to 1000.");
      values[area] = value;
    }
    ctx.state.startFigures = [...ctx.state.startFigures.filter((s) => s.schoolId !== school.id), { schoolId: school.id, values, savedByName: ctx.actor }];
    ctx.log(school.id, "start_figures.saved", "indicators", "Starting figures saved.");
    return "Starting figures saved.";
  },

  prepareScorecard(ctx: Context, input: { schoolId: string; period: Quarter }) {
    const school = ctx.school("scorecard.prepare", input.schoolId);
    if (!canPrepareQuarter(school, input.period, DEMO_TODAY)) fail("This quarter can be prepared from its final week.");
    if (!approvedPlan(ctx.state, school.id)) fail("A scorecard needs an approved year plan.");
    if (!ctx.state.indicators.some((i) => i.schoolId === school.id && i.quarter === input.period)) fail("Confirm the quarter counts first.");
    let row = latestScorecard(ctx.state, school.id, input.period);
    if (row && row.status !== "draft") fail("This scorecard has already been prepared.");
    if (!row) {
      row = { id: ctx.id("sc"), schoolId: school.id, period: input.period, version: 1, status: "draft", answers: {} };
      ctx.state.scorecards.push(row);
    }
    row.snapshot = { ...liveSnapshot(ctx.state, school.id, input.period), capturedAt: ctx.now };
    row.preparedByName = ctx.actor;
    row.status = "ready";
    delete row.returnReason;
    const label = input.period.toUpperCase();
    ctx.log(school.id, "scorecard.prepared", "scorecards", `${label} scorecard version ${row.version} prepared and figures frozen.`);
    for (const role of ["principal", "mentor"] as const) ctx.notifyRole(school.id, role, `${label} scorecard is ready for your signature`, "scorecard_ready", `/school/${school.id}/scorecards/${input.period}`, "high");
    return "Scorecard prepared. Its figures are now frozen for sign-off.";
  },

  signScorecard(ctx: Context, input: { id: string; answers?: Record<string, string> }) {
    const row = find(ctx.state.scorecards, input.id, "Scorecard");
    const school = ctx.school("scorecard.sign", row.schoolId);
    if (row.status !== "ready") fail("This scorecard is not waiting for signatures.");
    if (ctx.role === "principal") {
      if (row.principalSignedAt) fail("You have already signed this scorecard.");
      row.answers = Object.fromEntries(SCORECARD_QUESTIONS.map((q, i) => [q.key, text(input.answers?.[q.key] ?? "", `Answer ${i + 1}`, 5, 500)]));
      row.principalSignedByName = ctx.actor;
      row.principalSignedAt = ctx.now;
    } else {
      if (row.mentorSignedAt) fail("You have already signed this scorecard.");
      row.mentorSignedByName = ctx.actor;
      row.mentorSignedAt = ctx.now;
    }
    const label = row.period.toUpperCase();
    ctx.log(school.id, "scorecard.signed", "scorecards", `${label} scorecard signed by the ${ROLE_META[ctx.role].label}.`);
    if (!row.principalSignedAt || !row.mentorSignedAt) return `Signed. The ${row.principalSignedAt ? "mentor" : "Principal"} still has to sign.`;
    row.status = "signed";
    ctx.notifyInternal("programme", `${school.name} ${label} scorecard is signed and ready for release`, "scorecard_ready", "/admin/scorecards");
    return "Signed. The scorecard is ready for release by the Programme Director.";
  },

  returnScorecard(ctx: Context, input: { id: string; reason: string }) {
    const row = find(ctx.state.scorecards, input.id, "Scorecard");
    ctx.school("scorecard.sign", row.schoolId);
    if (row.status !== "ready") fail("Only a scorecard waiting for signatures can be returned.");
    row.returnReason = text(input.reason, "Reason", 10, 400);
    row.status = "draft";
    delete row.snapshot;
    delete row.principalSignedAt;
    delete row.principalSignedByName;
    delete row.mentorSignedAt;
    delete row.mentorSignedByName;
    ctx.log(row.schoolId, "scorecard.returned", "scorecards", `${row.period.toUpperCase()} scorecard returned.`);
    ctx.notifyRole(row.schoolId, "coordinator", `${row.period.toUpperCase()} scorecard was returned`, "scorecard_returned", `/school/${row.schoolId}/scorecards/${row.period}`, "high");
    return "Scorecard returned to the Coordinator.";
  },

  releaseScorecard(ctx: Context, input: { id: string }) {
    const row = find(ctx.state.scorecards, input.id, "Scorecard");
    const school = ctx.school("scorecard.release", row.schoolId, { anyStatus: true });
    if (row.status !== "signed") fail("Both signatures are needed before release.");
    row.status = "released";
    row.releasedByName = ctx.actor;
    row.releasedAt = ctx.now;
    const label = row.period.toUpperCase();
    ctx.log(school.id, "scorecard.released", "scorecards", `${label} scorecard version ${row.version} released.`);
    for (const role of ["principal", "coordinator", "mentor"] as const) ctx.notifyRole(school.id, role, `${label} scorecard released`, "scorecard_released", `/school/${school.id}/scorecards/${row.period}`);
    return `${label} scorecard released to ${school.name}.`;
  },

  /** A released scorecard never changes. Corrections are a new version with a recorded reason. */
  issueCorrection(ctx: Context, input: { id: string; reason: string }) {
    const row = find(ctx.state.scorecards, input.id, "Scorecard");
    const school = ctx.school("scorecard.release", row.schoolId, { anyStatus: true });
    if (row.status !== "released" || latestScorecard(ctx.state, school.id, row.period)?.id !== row.id) fail("Only the latest released version can be corrected.");
    const reason = text(input.reason, "Reason", 10, 400);
    ctx.state.scorecards.push({ id: ctx.id("sc"), schoolId: school.id, period: row.period, version: row.version + 1, status: "draft", answers: { ...row.answers }, correctionReason: reason });
    ctx.log(school.id, "scorecard.correction", "scorecards", `${row.period.toUpperCase()} version ${row.version + 1} opened: ${reason}`);
    ctx.notifyRole(school.id, "coordinator", `Prepare the corrected ${row.period.toUpperCase()} scorecard`, "scorecard_correction", `/school/${school.id}/scorecards/${row.period}`, "high");
    return `Version ${row.version + 1} opened for correction. Version ${row.version} is preserved.`;
  },

  saveWeights(ctx: Context, input: { delivery: number; evidence: number; targets: number }) {
    ctx.allow("setting.update");
    const weights = { delivery: count(input.delivery, "Weight", 100), evidence: count(input.evidence, "Weight", 100), targets: count(input.targets, "Weight", 100) };
    if (weights.delivery + weights.evidence + weights.targets !== 100) fail("The three weights must add up to 100.");
    ctx.state.weights = { ...weights, confirmed: true };
    ctx.log(null, "setting.updated", "app_settings", `Progress weighting: ${weights.delivery}, ${weights.evidence}, ${weights.targets}.`);
    return "Weighting confirmed. New scorecards will use it.";
  },

  /* ------------------------------------------------------- year end */

  saveNextGoals(ctx: Context, input: { schoolId: string; goals: string[] }) {
    const school = ctx.school("year.goals", input.schoolId);
    const goals = input.goals.filter((g) => g.trim()).map((g) => text(g, "Goal", 5, 200));
    if (!goals.length || goals.length > 3) fail("Write one to three goals.");
    school.nextGoals = goals;
    ctx.log(school.id, "next_goals.saved", "academic_sessions", "Goals for next year saved.");
    return "Goals for next year saved.";
  },

  startNextYear(ctx: Context, input: { schoolId: string; reason?: string }) {
    const school = ctx.school("year.start", input.schoolId);
    if (!canStartNextYear(school, DEMO_TODAY)) fail(`The next year can start from ${formatDisplayDate(addPlainDays(school.sessionEndsOn, -7))}.`);
    return fail("Demo Mode shows one school year.");
  },

  confirmNewYear(ctx: Context, input: { schoolId: string; teacherCount: number }) {
    const school = ctx.school("team.manage", input.schoolId);
    if (!school.needsYearCheck) fail("The classes and staff are already checked.");
    school.teacherCount = count(input.teacherCount, "Number of teachers", 1000);
    delete school.needsYearCheck;
    ctx.log(school.id, "session.checked", "academic_sessions", "Classes and staff checked.");
    return `Thank you. The classes and staff are checked for ${school.sessionLabel}.`;
  },

  /* -------------------------------------------------------- account */

  updateProfile(ctx: Context, input: { fullName: string; phone: string; digestEnabled: boolean }) {
    const user = find(ctx.state.users, ctx.userId, "Profile");
    user.fullName = text(input.fullName, "Full name", 3, 80);
    const phone = input.phone.trim();
    if (phone && !/^\+?[\d\s-]{7,18}$/.test(phone)) fail("Enter a valid phone number or leave it blank.");
    user.phone = phone;
    user.digestEnabled = input.digestEnabled;
    ctx.log(null, "profile.updated", "profiles", `${user.fullName} updated their profile.`);
    return "Profile saved.";
  },

  markNotificationsRead(ctx: Context, input: { id?: string }) {
    for (const n of ctx.state.notifications)
      if (n.userId === ctx.userId && !n.readAt && (!input.id || n.id === input.id)) n.readAt = ctx.now;
    return input.id ? "Marked as read." : "All notifications marked as read.";
  },
};

export type CommandName = keyof typeof commands;
export type CommandInput<K extends CommandName> = Parameters<(typeof commands)[K]>[1];
export type { Outcome } from "@/lib/outcome";

/** Commands that can change who has a task, or when it is due. The database does the same with triggers. */
const REFRESH_TASKS = new Set<string>(["activateSchool", "setSchoolStatus", "setPillarLead", "decideMentor", "endMembership", "decideActivity", "decidePlan"]);

/** Run one command against a private copy. A refused command leaves the original state untouched. */
export function execute<K extends CommandName>(state: WorkspaceState, name: K, input: CommandInput<K>): { state: WorkspaceState; outcome: Outcome } {
  if (!state.session || !sessionUser(state, state.session)) return { state, outcome: { ok: false, message: "Choose a demo account first." } };
  const draft = structuredClone(state);
  try {
    const run = commands[name] as (ctx: Context, input: CommandInput<K>) => string;
    const message = run(new Context(draft, draft.session!), input);
    if (REFRESH_TASKS.has(name)) for (const school of draft.schools) refreshTasks(draft, school.id, demoNow());
    return { state: draft, outcome: { ok: true, message } };
  } catch (error) {
    if (error instanceof RuleError) return { state, outcome: { ok: false, message: error.message } };
    throw error;
  }
}
