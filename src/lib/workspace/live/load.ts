import "server-only";
import { listRegistrations, profileOf } from "@/features/registrations/queries";
import { PROPOSED_WEIGHTS, type ProgressWeights } from "@/features/scorecards/pillar-progress";
import type { SessionContext } from "@/lib/auth/session";
import type { SchoolStatus } from "@/lib/constants/pillars";
import { rows } from "@/lib/database/save";
import type { Database } from "@/lib/database/database.types";
import { createServerSupabaseClient } from "@/lib/database/server";
import { logServerError } from "@/lib/logging";
import { todayInIndia } from "@/lib/dates";
import { ACTIVITY_CHECKS } from "../reference";
import type { ActingAs, ActivityRecord, AnnualPlanRecord, InvitationRecord, PlanStepRecord, PlanTargetRecord, SchoolTaskRecord, ScorecardSnapshotRecord, SettingRecord, TaskRole, UserRecord, WorkspaceState } from "../types";

export type Loaded = { state: WorkspaceState; session: ActingAs; user: UserRecord };

/** The database returns at most 1,000 rows at a time, so longer lists are read page by page. */
const PAGE = 1000;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
type Ranged<T> = { range: (from: number, to: number) => Page<T> };
async function all<T extends object>(query: Ranged<T>): Promise<T[]> {
  const found: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = rows(await query.range(from, from + PAGE - 1));
    found.push(...page);
    if (page.length < PAGE) return found;
  }
}

function group<T, K extends keyof T>(list: T[], key: K): (id: string) => T[] {
  const map = new Map<unknown, T[]>();
  for (const row of list) map.set(row[key], [...(map.get(row[key]) ?? []), row]);
  return (id) => map.get(id) ?? [];
}

const plain = <T,>(value: T | null): T | undefined => value ?? undefined;

/**
 * Reads the records the screens need, as the signed-in person. Row-level security decides what comes
 * back, so a school or record the person may not see is simply absent. Pass a school to read only that one,
 * and a closed session of it to read that year.
 */
export async function loadWorkspace(context: SessionContext, acting: ActingAs, schoolId?: string, yearId?: string): Promise<Loaded> {
  const db = await createServerSupabaseClient();
  if (!db) throw new Error("Supabase is not configured.");

  type Tables = Database["public"]["Tables"];
  /** One table, limited to the school when one is given. Ordered, so that pages never overlap. */
  const read = <T extends keyof Tables>(table: T, column = "school_id") => {
    const query = db.from(table as "schools").select("*").order("created_at").order("id");
    return all((schoolId ? query.eq(column as "id", schoolId) : query) as unknown as Ranged<Tables[T]["Row"]>);
  };

  const [settings, pillars] = await Promise.all([
    db.rpc("rpc_get_shared_settings").then((r) => rows({ data: r.data as object | null, error: r.error })),
    db.from("pillars").select("id, number").order("number").then(rows),
  ]);
  const shared = settings as { programme_version?: { current?: string }; progress_weights?: ProgressWeights };
  const version = shared.programme_version?.current ?? "2026.2";
  const pillarNumber = new Map(pillars.map((p) => [p.id, p.number]));
  const numberOf = (id: string) => pillarNumber.get(id) ?? 0;

  const [
    schools, sessions, setup, classes, clubs, leads, members, mentors, invitations, blocked, audits, answers, levels, surveys,
    plans, targets, activities, activitySections, activityChecks, reports, evidence, labs, checkIns, visits, visitNotes, actions, recovery, indicators, scorecards, suggestions, improvements, helpMessages, planSteps, mouTemplates, mous, mouFiles, inductionReads, orientationSeats, orientations, tasks,
  ] = await Promise.all([
    read("schools", "id"), read("academic_sessions"), read("onboarding_items"), read("class_sections"), read("club_chapters"), read("pillar_leads"),
    read("school_memberships"), read("mentor_assignments"), read("invitations"), read("blocked_dates"), read("audits"), read("audit_answers"), read("audit_levels"), read("survey_totals"),
    read("annual_plans"), read("plan_targets"), read("activities"), read("activity_sections"), read("activity_checks"), read("activity_reports"), read("evidence_items"), read("lab_period_logs"),
    read("check_ins"), read("visits"), read("visit_pillar_notes"), read("actions"), read("recovery_plans"), read("indicator_entries"), read("scorecards"), read("plan_suggestions"), read("activity_improvements"), read("help_messages"), read("plan_steps"),
    read("mou_templates", "id"), read("mous"), read("mou_files"), read("induction_reads"), read("orientation_seats"),
    all((schoolId ? db.from("orientation_sessions").select("*").or(`school_id.is.null,school_id.eq.${schoolId}`) : db.from("orientation_sessions").select("*")).order("starts_at").order("id")),
    // One school has a few hundred tasks a year. Pages about all schools need only a mentor's own open ones.
    schoolId ? read("school_tasks") : acting.role === "mentor" ? all(db.from("school_tasks").select("*").eq("owner_id", context.userId).eq("status", "open").order("id")) : [],
  ]);
  const [profiles, internal, notifications, questions, levelTexts, targetTemplates, requirements, capsules, registrations, log, stepTemplates, taskTemplates] = await Promise.all([
    all(db.from("profiles").select("id, full_name, email, phone, digest_enabled, is_active").order("id")),
    all(db.from("internal_roles").select("user_id, role").eq("is_active", true).order("id")),
    db.from("notifications").select("*").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100).then(rows),
    all(db.from("audit_questions").select("id, pillar_id, position, text, version").order("position").order("id")),
    db.from("pillar_level_texts").select("*").eq("version", version).order("level").then(rows),
    db.from("target_templates").select("*").order("key").then(rows),
    db.from("evidence_requirements").select("*").eq("version", version).order("sort_order").then(rows),
    db.from("capsules").select("id, title").then(rows),
    !schoolId && (acting.role === "admin" || acting.role === "ops") ? listRegistrations() : [],
    !schoolId && (acting.role === "admin" || acting.role === "programme")
      ? db.from("audit_log").select("id, at, actor_id, school_id, action, entity").order("at", { ascending: false }).limit(50).then(rows)
      : [],
    schoolId ? db.from("activity_templates").select("id, code").not("code", "is", null).then(rows) : [],
    schoolId || acting.role === "mentor"
      ? all(db.from("task_templates").select("id, task_id, pillar_id, activity_code, action, output, software_role, priority, depends_on_advisory").order("id"))
      : [],
  ]);

  /** Records belong to one academic session. The screens show the open one, or the closed one asked for. */
  const viewing = schoolId && yearId ? sessions.find((s) => s.id === yearId && s.status === "closed") : undefined;
  const current = new Map(sessions.filter((s) => (viewing ? s.id === viewing.id : s.status === "active")).map((s) => [s.school_id, s]));
  const goalsOf = new Map(sessions.map((s) => [s.id, s.next_goals]));
  const live = <T extends { school_id: string; session_id: string }>(list: T[]) => list.filter((r) => current.get(r.school_id)?.id === r.session_id);

  const names = new Map(profiles.map((p) => [p.id, p.full_name]));
  const name = (id: string | null) => (id ? names.get(id) ?? "Former team member" : undefined);
  /** A Principal cannot read the names of FTSI office staff. */
  const fromOffice = (id: string | null) => (id && names.get(id)) || "FTSI office";
  const filesOf = group(mouFiles, "mou_id");
  const liveClasses = live(classes);
  const className = new Map(liveClasses.map((c) => [c.id, `${c.grade}${c.section}`]));
  const targetOf = new Map(targetTemplates.map((t) => [t.id, t]));
  const capsuleNumber = new Map(capsules.map((c) => [c.id, /\b2\b/.test(c.title) ? (2 as const) : (1 as const)]));
  const usedVersions = new Set(audits.map((a) => a.question_version));

  const setupOf = group(setup, "school_id");
  const classesOf = group(liveClasses, "school_id");
  const clubsOf = group(live(clubs), "school_id");
  const leadsOf = group(live(leads), "school_id");
  const membersOf = group(members, "user_id");
  const rolesOf = group(internal, "user_id");
  const answersOf = group(answers, "audit_id");
  const levelsOf = group(levels, "audit_id");
  const surveysOf = group(surveys, "audit_id");
  const targetsOf = group(targets, "plan_id");
  const sectionsOf = group(activitySections, "activity_id");
  const checksOf = group(activityChecks, "activity_id");
  const reportOf = new Map(reports.map((r) => [r.activity_id, r]));
  const stepCode = new Map(stepTemplates.map((t) => [t.id, t.code ?? ""]));
  const stepsOf = group(planSteps, "plan_id");
  const taskOf = new Map(taskTemplates.map((t) => [t.id, t]));
  const notesOf = group(visitNotes, "visit_id");

  const people = new Set([...members.map((m) => m.user_id), ...mentors.map((m) => m.mentor_id), ...internal.map((r) => r.user_id), context.userId]);
  const users: UserRecord[] = profiles
    .filter((p) => people.has(p.id))
    .map((p) => ({
      id: p.id, fullName: p.full_name, email: p.email, phone: p.phone ?? "", digestEnabled: p.digest_enabled, isActive: p.is_active,
      internalRoles: p.id === context.userId ? context.internalRoles : rolesOf(p.id).map((r) => r.role),
      memberships: membersOf(p.id).map((m) => ({ id: m.id, schoolId: m.school_id, role: m.role, status: m.status, startsOn: m.starts_on, endsOn: m.ends_on })),
    }));

  // A closed year is shown as it stood on its last day.
  const today = viewing && viewing.ends_on < todayInIndia() ? viewing.ends_on : todayInIndia();
  const now = new Date().toISOString();
  const invitationStatus = (i: (typeof invitations)[number]): InvitationRecord["status"] =>
    i.accepted_at ? "accepted" : i.revoked_at ? "revoked" : i.expires_at <= now ? "expired" : i.sent_at ? "pending" : "prepared";

  const state: WorkspaceState = {
    today,
    sequence: 0,
    session: acting,
    users,
    schools: schools.map((s) => {
      const session = current.get(s.id);
      return {
        id: s.id, name: s.name, board: s.board, city: s.city, state: s.state, udiseCode: s.udise_code ?? "",
        status: viewing ? "closed" : (s.status as SchoolStatus), registeredOn: s.registered_on, launchOn: plain(s.launch_on), profile: plain(profileOf(s.profile)),
        sessionLabel: session?.label ?? "", sessionStartsOn: session?.starts_on ?? today, sessionEndsOn: session?.ends_on ?? today,
        teacherCount: session?.teacher_count ?? 0,
        nextGoals: session?.next_goals ?? [], carriedGoals: (session?.previous_id && goalsOf.get(session.previous_id)) || [],
        needsYearCheck: !viewing && !!session?.previous_id && !session.checked_at, viewingYear: viewing?.label,
        years: sessions.filter((y) => y.school_id === s.id && y.status !== "planned").sort((a, b) => b.starts_on.localeCompare(a.starts_on)).map((y) => ({ id: y.id, label: y.label, isOpen: y.status === "active" })),
        studentCount: classesOf(s.id).reduce((n, c) => n + c.girls_count + c.boys_count, 0),
        onboardingItems: setupOf(s.id).map((i) => ({
          id: i.id, schoolId: s.id, key: i.key, label: i.label, isMandatory: i.is_mandatory, status: i.status,
          completedBy: name(i.completed_by), completedAt: plain(i.completed_at),
        })),
        classSections: classesOf(s.id)
          .map((c) => ({ id: c.id, schoolId: s.id, grade: c.grade, section: c.section, girlsCount: c.girls_count, boysCount: c.boys_count }))
          .sort((a, b) => a.grade - b.grade || a.section.localeCompare(b.section)),
        clubChapters: clubsOf(s.id).map((c) => ({ id: c.id, schoolId: s.id, name: c.name, teacherChampionId: c.teacher_champion_id ?? "", meetingDay: c.meeting_day ?? "" })),
        pillarLeads: leadsOf(s.id).map((l) => ({ schoolId: s.id, pillarNumber: numberOf(l.pillar_id), userId: l.user_id })),
      };
    }).sort((a, b) => a.name.localeCompare(b.name)),
    mentorAssignments: mentors.map((m) => ({
      id: m.id, schoolId: m.school_id, mentorId: m.mentor_id, startsOn: m.starts_on, endsOn: m.ends_on, status: m.status,
      approvedBy: name(m.approved_by), handoverNote: plain(m.handover_note),
    })),
    invitations: invitations
      .map((i) => ({ id: i.id, email: i.email, fullName: i.full_name ?? "", role: i.role, schoolId: i.school_id, expiresAt: i.expires_at, status: invitationStatus(i), createdAt: i.created_at }))
      .reverse(),
    registrations,
    mouTemplates: mouTemplates.map((t) => ({ id: t.id, version: t.version, status: t.status, body: t.body, approvedByName: name(t.approved_by), approvedAt: plain(t.approved_at) })).sort((a, b) => b.version - a.version),
    mous: mous
      .map((m) => ({
        id: m.id, schoolId: m.school_id, number: m.number, version: m.version, status: m.status, startsOn: m.starts_on, endsOn: m.ends_on, pillars: m.pillars, commercialTerms: m.commercial_terms,
        ftsiName: m.ftsi_name, ftsiTitle: m.ftsi_title, schoolName: m.school_name, schoolTitle: m.school_title, body: m.body, changeRequest: plain(m.change_request),
        agreedByName: name(m.agreed_by), agreedAt: plain(m.agreed_at), signedOn: plain(m.signed_on), history: m.history.map((h) => ({ at: h.at, by: fromOffice(h.by), text: h.text })),
        files: filesOf(m.id).map((f) => ({ id: f.id, kind: f.kind, path: f.path, name: f.name, byName: fromOffice(f.created_by), at: f.created_at })),
      }))
      .sort((a, b) => b.version - a.version),
    inductionReads: inductionReads.map((r) => ({ schoolId: r.school_id, userId: r.user_id, part: r.part })),
    orientations: orientations.map((o) => ({
      id: o.id, schoolId: o.school_id, title: o.title, about: o.about, agenda: o.agenda, host: o.host, startsAt: o.starts_at, minutes: o.minutes, meetingUrl: o.meeting_url, audience: o.audience,
      status: o.status, cancelReason: plain(o.cancel_reason), recordingUrl: plain(o.recording_url), materials: o.materials,
    })),
    orientationSeats: orientationSeats.map((s) => ({ id: s.id, sessionId: s.session_id, schoolId: s.school_id, userId: s.user_id, attended: s.attended, rating: plain(s.rating), feedback: plain(s.feedback) })),
    auditQuestions: questions
      .filter((q) => (usedVersions.size && schoolId ? usedVersions.has(q.version) : q.version === version))
      .map((q) => ({ id: q.id, pillarNumber: numberOf(q.pillar_id), position: q.position as 1 | 2 | 3, text: q.text }))
      .sort((a, b) => a.pillarNumber - b.pillarNumber || a.position - b.position),
    pillarLevelDescriptions: levelTexts.map((l) => ({ pillarNumber: numberOf(l.pillar_id), level: l.level as 1 | 2 | 3 | 4, title: l.title, description: l.description })),
    audits: live(audits).filter((a) => a.is_current).map((a) => ({
      id: a.id, schoolId: a.school_id, kind: a.kind, status: a.status, visitOn: a.visit_on ?? "", dueOn: a.due_on ?? "",
      answers: answersOf(a.id).map((x) => ({ questionId: x.question_id, answer: x.answer, note: x.note ?? "" })),
      pillarLevels: Object.fromEntries(levelsOf(a.id).map((l) => [numberOf(l.pillar_id), { level: l.level as 1 | 2 | 3 | 4, suggestedLevel: (l.suggested_level ?? l.level) as 1 | 2 | 3 | 4 }])),
      gaps: a.gaps, gapPillars: a.gap_pillars,
      surveys: surveysOf(a.id).map((s) => ({ survey: s.survey, respondents: s.respondents, averageScore: Number(s.average_score) })),
      signedByPrincipalAt: plain(a.signed_by_principal_at), signedByPrincipalName: name(a.signed_by_principal_id),
      signedByMentorAt: plain(a.signed_by_mentor_at), signedByMentorName: name(a.signed_by_mentor_id),
      lockedAt: plain(a.locked_at), returnReason: plain(a.return_reason),
    })),
    blockedDates: live(blocked).map((b) => ({ id: b.id, schoolId: b.school_id, startsOn: b.starts_on, endsOn: b.ends_on, kind: b.kind, label: b.label })),
    annualPlans: live(plans)
      .map((p): AnnualPlanRecord => ({
        id: p.id, schoolId: p.school_id, version: p.version, status: p.status, goals: p.goals,
        startsLaterPillars: (p.starts_later_pillars ?? {}) as Record<number, string>,
        targets: targetsOf(p.id).flatMap((t): PlanTargetRecord[] => {
          const template = targetOf.get(t.target_template_id);
          return template
            ? [{
                id: t.id, pillarNumber: numberOf(template.pillar_id), key: template.key, label: template.label, unit: template.unit as PlanTargetRecord["unit"],
                suggestedValue: Number(template.suggested_value), agreedValue: Number(t.agreed_value), scorecardAreaKey: plain(template.scorecard_area_key),
              }]
            : [];
        }).sort((a, b) => a.pillarNumber - b.pillarNumber || a.key.localeCompare(b.key)),
        steps: stepsOf(p.id).flatMap((s): PlanStepRecord[] => {
          const code = stepCode.get(s.template_id);
          return code ? [{ code, occurrence: s.occurrence, status: s.status, plannedOn: plain(s.planned_on), sectionIds: s.class_section_ids, teacherId: plain(s.teacher_id), reason: plain(s.reason) }] : [];
        }),
        submittedAt: plain(p.submitted_at), decidedByName: name(p.decided_by), decidedAt: plain(p.decided_at), returnReason: plain(p.return_reason),
      }))
      .sort((a, b) => b.version - a.version),
    planSuggestions: live(suggestions).map((s) => ({ id: s.id, schoolId: s.school_id, pillarNumber: numberOf(s.pillar_id), source: s.source, text: s.text, status: s.status })),
    tasks: live(tasks).flatMap((k): SchoolTaskRecord[] => {
      const t = taskOf.get(k.template_id);
      return t
        ? [{
            id: k.id, schoolId: k.school_id, taskId: t.task_id, occurrence: k.occurrence_key, pillarNumber: t.pillar_id ? numberOf(t.pillar_id) : 0, code: plain(t.activity_code),
            title: t.action, output: t.output ?? "", role: t.software_role as TaskRole, priority: t.priority, dependsOn: plain(t.depends_on_advisory), startsOn: k.starts_on, dueOn: k.due_on,
            ownerId: plain(k.owner_id), ownerChosen: k.owner_chosen, status: k.status, reason: plain(k.reason), closedByPlan: k.closed_by_plan, closedAt: plain(k.closed_at),
            closedByName: name(k.closed_by), history: k.history,
          }]
        : [];
    }),
    activities: live(activities).map((a): ActivityRecord => {
      const report = reportOf.get(a.id);
      return {
        id: a.id, schoolId: a.school_id, pillarNumber: numberOf(a.pillar_id), linkedPillars: a.linked_pillars, type: a.type as ActivityRecord["type"],
        title: a.title, objective: a.objective, plannedOn: a.planned_on, startTime: a.start_time?.slice(0, 5) ?? "", venue: a.venue ?? "",
        teacherId: a.teacher_id, supportLevel: a.support_level, stepCode: a.template_id ? stepCode.get(a.template_id) : undefined, stepOccurrence: plain(a.occurrence), capsule: a.capsule_id ? capsuleNumber.get(a.capsule_id) : undefined, expectedOutcome: a.expected_outcome,
        sectionsCovered: sectionsOf(a.id).flatMap((s) => className.get(s.class_section_id) ?? []),
        clashOverrideReason: plain(a.clash_override_reason),
        // The report opens on the planned day, also before the daily job has run.
        status: a.status === "approved" && a.planned_on <= today ? "report_due" : a.status,
        checks: ACTIVITY_CHECKS.map((c) => {
          const row = checksOf(a.id).find((x) => x.key === c.key);
          return { ...c, isDone: row?.is_done ?? false, ...(row?.not_needed_reason ? { notNeededReason: row.not_needed_reason } : {}) };
        }),
        approvedByName: name(a.approved_by), approvedAt: plain(a.approved_at), returnReason: plain(a.return_reason), cancelReason: plain(a.cancel_reason),
        updates: a.updates,
        report: report && {
          id: report.id, activityId: a.id, conductedOn: report.conducted_on, girls: report.girls, boys: report.boys, teachers: report.teachers, guests: report.guests,
          outcomeText: report.outcome_text, whatStudentsLearnt: report.what_students_learnt ?? "", whatToChange: report.what_to_change ?? "", rating: report.rating ?? 0,
          quizAverage: report.quiz_average === null ? undefined : Number(report.quiz_average), quizRespondents: plain(report.quiz_respondents), photoLinks: report.photo_links, dueOn: report.due_on,
          submittedAt: plain(report.submitted_at), status: report.status, reviewNote: plain(report.review_note), reviewedByName: name(report.reviewed_by), reviewedAt: plain(report.reviewed_at),
        },
      };
    }),
    improvements: improvements.map((i) => ({
      id: i.id, schoolId: i.school_id, activityId: i.activity_id, type: i.activity_type as ActivityRecord["type"], stepCode: i.template_id ? stepCode.get(i.template_id) : undefined,
      text: i.text, proposedSide: i.proposed_side, proposedByName: name(i.proposed_by) ?? "", agreedByName: name(i.agreed_by), agreedAt: plain(i.agreed_at),
    })),
    helpMessages: helpMessages
      .map((h) => ({ id: h.id, schoolId: h.school_id, activityId: plain(h.activity_id), pillarNumber: h.pillar_id ? numberOf(h.pillar_id) : undefined, side: h.side, authorName: name(h.author_id) ?? "", text: h.text, at: h.created_at }))
      .sort((a, b) => a.at.localeCompare(b.at)),
    evidenceRequirements: requirements.map((r) => ({
      id: r.id, pillarNumber: r.pillar_id ? numberOf(r.pillar_id) : null, key: r.key, label: r.label, requiresLinkForStudentMedia: r.requires_link_for_student_media,
    })),
    evidenceItems: live(evidence).flatMap((e) =>
      e.requirement_id && e.storage !== "file"
        ? [{
            id: e.id, schoolId: e.school_id, requirementId: e.requirement_id, activityId: plain(e.activity_id), title: e.title, evidenceOn: e.evidence_on, storage: e.storage,
            url: plain(e.url), hasStudentMedia: e.has_student_media, consentConfirmed: e.consent_confirmed, sentAt: e.updated_at, linkBrokenAt: plain(e.link_broken_at), status: e.status, reviewNote: plain(e.review_note),
            reviewedByName: name(e.reviewed_by), reviewedAt: plain(e.reviewed_at),
          }]
        : [],
    ),
    labLogs: live(labs).map((l) => ({ id: l.id, schoolId: l.school_id, weekStartsOn: l.week_starts_on, timetabled: l.timetabled, used: l.used })),
    checkIns: checkIns.map((c) => ({ id: c.id, schoolId: c.school_id, mentorId: c.mentor_id, heldOn: c.held_on, done: c.done, due: c.due, blocked: c.blocked, nextStep: c.next_step })),
    visits: live(visits).map((v) => ({
      id: v.id, schoolId: v.school_id, mentorId: v.mentor_id, month: v.month, plannedOn: v.planned_on, heldOn: plain(v.held_on), observation: v.observation ?? "", status: v.status,
      pillarNotes: notesOf(v.id)
        .map((n) => ({ pillarNumber: numberOf(n.pillar_id), plannedCount: n.planned_count, doneCount: n.done_count, mainResult: n.main_result ?? "", helpNeeded: n.help_needed ?? "" }))
        .sort((a, b) => a.pillarNumber - b.pillarNumber),
      principalAgreedByName: name(v.principal_agreed_by), principalAgreedAt: plain(v.principal_agreed_at),
    })),
    actions: actions.map((a) => ({ id: a.id, schoolId: a.school_id, sourceType: a.source_type, title: a.title, ownerId: a.owner_id, dueOn: a.due_on, status: a.status, ...(a.pillar_id ? { pillarNumber: numberOf(a.pillar_id) } : {}), completedAt: plain(a.completed_at) })),
    recoveryPlans: live(recovery).map((r) => ({
      id: r.id, schoolId: r.school_id, pillarNumber: numberOf(r.pillar_id), quarter: r.quarter, cause: r.cause, ownerId: r.owner_id, startsOn: r.starts_on, dueOn: r.due_on,
      expectedResult: r.expected_result, status: r.status, actualResult: plain(r.actual_result),
    })),
    indicators: indicatorCounts(live(indicators).flatMap((i) => (i.quarter === "start" ? [] : [{ ...i, quarter: i.quarter }])), name),
    startFigures: [...current.keys()].flatMap((id) => {
      const rows = live(indicators).filter((i) => i.school_id === id && i.quarter === "start");
      return rows.length ? [{ schoolId: id, values: Object.fromEntries(rows.map((r) => [r.key, Number(r.numerator)])), savedByName: name(rows[0]!.confirmed_by) ?? "" }] : [];
    }),
    weights: shared.progress_weights ?? PROPOSED_WEIGHTS,
    scorecards: live(scorecards).flatMap((s) =>
      s.period === "start"
        ? []
        : [{
            id: s.id, schoolId: s.school_id, period: s.period, version: s.version, status: s.status, answers: (s.answers ?? {}) as Record<string, string>,
            snapshot: (s.snapshot ?? undefined) as ScorecardSnapshotRecord | undefined, preparedByName: name(s.prepared_by),
            principalSignedByName: name(s.principal_signed_by), principalSignedAt: plain(s.principal_signed_at), mentorSignedByName: name(s.mentor_signed_by), mentorSignedAt: plain(s.mentor_signed_at),
            releasedByName: name(s.released_by), releasedAt: plain(s.released_at), returnReason: plain(s.return_reason), correctionReason: plain(s.correction_reason),
          }],
    ),
    notifications: notifications.map((n) => ({ id: n.id, userId: n.user_id, title: n.title, event: n.event, path: n.path, priority: n.priority, readAt: n.read_at, createdAt: n.created_at })),
    auditLog: log.map((l) => ({ id: l.id, at: l.at, actorName: name(l.actor_id) ?? "The system", schoolId: l.school_id, action: l.action, entity: l.entity, summary: sentence(l.action) })),
    settings: sharedSettings(version),
  };

  const user = users.find((u) => u.id === context.userId);
  if (!user) throw new Error(`Could not load this page (${logServerError("workspace", "profile missing")}).`);
  return { state, session: acting, user };
}

/** `report.review_done` becomes "Report review done". */
const sentence = (action: string) => {
  const words = action.replace(/[._]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

function indicatorCounts(entries: Array<{ school_id: string; quarter: "q1" | "q2" | "q3" | "q4"; key: string; numerator: number; confirmed_by: string | null }>, name: (id: string | null) => string | undefined) {
  const found = new Map<string, WorkspaceState["indicators"][number]>();
  for (const e of entries) {
    const key = `${e.school_id}|${e.quarter}`;
    const row = found.get(key) ?? { schoolId: e.school_id, quarter: e.quarter, certifiedTeachers: 0, testedPrototypes: 0, confirmedByName: name(e.confirmed_by) ?? "" };
    if (e.key === "certified_teachers") row.certifiedTeachers = Number(e.numerator);
    if (e.key === "tested_prototypes") row.testedPrototypes = Number(e.numerator);
    found.set(key, row);
  }
  return [...found.values()];
}

function sharedSettings(version: string): SettingRecord[] {
  return [{ key: "programme_version", label: "Active toolkit version", description: "Reference version used for new readiness audits and targets.", value: version, updatedAt: "" }];
}
