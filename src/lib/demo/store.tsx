"use client";

import * as React from "react";
import type { AppRole } from "@/lib/constants/roles";
import { getSuggestedPillarLevel } from "@/lib/constants/pillars";
import { addWorkingDays } from "@/lib/dates";
import { createInitialDemoState } from "./seed";
import type {
  DemoActivity,
  DemoActivityReport,
  DemoSchool,
  DemoState,
} from "./types";
import {
  calculateCountMetric,
  calculateRatioMetric,
  calculateWeightedQuizAverage,
  type CalculatedMetric,
} from "@/features/scorecards/calculations";

const STORAGE_KEY = "ftsi_os_demo_state_v1";

type ActionOutcome = { ok: true; message: string } | { ok: false; message: string };

type DemoContextValue = {
  state: DemoState;
  isHydrated: boolean;
  isDemoEnabled: boolean;
  resetDemo: () => void;
  setActiveRole: (role: AppRole, schoolId?: string) => void;
  setActiveSchool: (schoolId: string) => void;
  createSchool: (input: {
    name: string;
    board: string;
    city: string;
    state: string;
    udiseCode?: string;
    teacherCount: number;
    studentCount: number;
  }) => ActionOutcome;
  toggleOnboardingItem: (schoolId: string, itemId: string) => void;
  activateSchool: (schoolId: string) => ActionOutcome;
  decideMentorAssignment: (id: string, decision: "approve" | "end", note?: string) => ActionOutcome;
  proposeMentorAssignment: (schoolId: string, mentorId: string, startsOn: string, note: string) => ActionOutcome;
  createInvitation: (input: { email: string; fullName: string; role: AppRole; schoolId: string | null }) => ActionOutcome;
  revokeInvitation: (id: string) => void;
  endMembership: (userId: string, membershipId: string) => void;
  addClassSection: (schoolId: string, grade: number, section: string, girls: number, boys: number) => ActionOutcome;
  setPillarLead: (schoolId: string, pillarNumber: number, userId: string) => ActionOutcome;
  saveAuditAnswer: (schoolId: string, questionId: string, answer: "yes" | "partly" | "no", note: string) => ActionOutcome;
  setAuditLevel: (schoolId: string, pillarNumber: number, level: 1 | 2 | 3 | 4) => void;
  setAuditGaps: (schoolId: string, gaps: string[]) => void;
  signAndLockAudit: (schoolId: string, signerRole: "principal" | "mentor") => ActionOutcome;
  updatePlanTarget: (schoolId: string, targetId: string, agreedValue: number) => void;
  updatePlanGoals: (schoolId: string, goals: string[]) => void;
  submitAnnualPlan: (schoolId: string) => ActionOutcome;
  decideAnnualPlan: (schoolId: string, decision: "approve" | "return", reason?: string) => ActionOutcome;
  addBlockedDate: (schoolId: string, label: string, kind: "exam" | "holiday" | "event" | "practical", startsOn: string, endsOn: string) => ActionOutcome;
  createActivity: (input: {
    schoolId: string;
    pillarNumber: number;
    linkedPillars: number[];
    type: DemoActivity["type"];
    title: string;
    objective: string;
    plannedOn: string;
    startTime: string;
    venue: string;
    teacherId: string;
    supportLevel: "guide" | "assist" | "deliver";
    sectionsCovered: string[];
    clashOverrideReason?: string;
    checksDone: Record<string, boolean>;
  }) => ActionOutcome;
  decideActivity: (activityId: string, decision: "approve" | "return" | "cancel", reason?: string) => ActionOutcome;
  submitActivityReport: (activityId: string, report: Omit<DemoActivityReport, "id" | "activityId" | "dueOn" | "status" | "submittedAt">) => ActionOutcome;
  reviewActivityReport: (activityId: string, decision: "accept" | "return", note?: string) => ActionOutcome;
  addEvidenceItem: (input: {
    schoolId: string;
    requirementId: string;
    title: string;
    evidenceOn: string;
    storage: "link" | "held_at_school";
    url?: string;
    hasStudentMedia: boolean;
    consentConfirmed: boolean;
  }) => ActionOutcome;
  reviewEvidenceItem: (id: string, decision: "accept" | "return", note?: string) => ActionOutcome;
  addLabLog: (schoolId: string, weekStartsOn: string, timetabled: number, used: number) => ActionOutcome;
  logCheckIn: (input: {
    schoolId: string;
    done: string;
    due: string;
    blocked: string;
    nextStep: string;
    actionTitle?: string;
    actionOwnerId?: string;
    actionDueOn?: string;
  }) => ActionOutcome;
  toggleActionStatus: (actionId: string) => void;
  createRecoveryPlan: (input: {
    schoolId: string;
    pillarNumber: number;
    cause: string;
    ownerId: string;
    startsOn: string;
    dueOn: string;
    expectedResult: string;
  }) => ActionOutcome;
  saveScorecardAnswers: (schoolId: string, period: "start" | "q1" | "q2" | "q3" | "q4", answers: Record<string, string>) => void;
  signScorecard: (schoolId: string, period: "start" | "q1" | "q2" | "q3" | "q4", role: "principal" | "mentor") => ActionOutcome;
  releaseScorecard: (scorecardId: string, decision: "release" | "return", reason?: string) => ActionOutcome;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateActiveProfile: (fullName: string, phone: string, digestEnabled: boolean) => void;
  updateSetting: (key: string, value: string) => void;
  computeScorecardMetrics: (schoolId: string) => CalculatedMetric[];
  getUserName: (userId?: string) => string;
  getSchoolName: (schoolId: string | null) => string;
};

const DemoContext = React.createContext<DemoContextValue | null>(null);

function nowIso() {
  return new Date().toISOString();
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function DemoProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const [state, setState] = React.useState<DemoState>(() => createInitialDemoState());
  const [isHydrated, setIsHydrated] = React.useState(false);

  // Hydrate persisted session state cleanly on mount (Demo Mode only)
  React.useEffect(() => {
    if (!enabled) {
      setIsHydrated(true);
      return;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && Array.isArray(parsed.schools) && Array.isArray(parsed.activities)) {
          setState(parsed);
        }
      }
    } catch {
      // Ignore corrupt browser storage and keep clean initial demo state
    }
    setIsHydrated(true);
  }, [enabled]);

  // Persist changes in Demo Mode only
  React.useEffect(() => {
    if (!enabled || !isHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [enabled, isHydrated, state]);

  const appendLog = React.useCallback(
    (draft: DemoState, schoolId: string | null, action: string, entity: string, summary: string) => {
      const actor =
        draft.activeRole === "admin"
          ? "Ananya Kulkarni (Admin)"
          : draft.activeRole === "programme"
            ? "Rajeshwari Nair (Director)"
            : draft.activeRole === "ops"
              ? "Vikram Deshmukh (Ops)"
              : draft.activeRole === "mentor"
                ? "Dr. Meera Iyer (Mentor)"
                : draft.activeRole === "principal"
                  ? "Sunita Rao (Principal)"
                  : draft.activeRole === "coordinator"
                    ? "Arjun Malhotra (Coordinator)"
                    : draft.activeRole === "pillar_lead"
                      ? "Kavita Menon (Pillar Lead)"
                      : "Nikhil Verma (Teacher)";

      draft.auditLog = [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          at: nowIso(),
          actorName: actor,
          schoolId,
          action,
          entity,
          summary,
        },
        ...draft.auditLog,
      ];
    },
    [],
  );

  const mutate = React.useCallback(
    (fn: (draft: DemoState) => void) => {
      setState((prev) => {
        const next: DemoState = structuredClone(prev);
        fn(next);
        return next;
      });
    },
    [],
  );

  const getUserName = React.useCallback(
    (userId?: string) => {
      if (!userId) return "Unassigned";
      return state.users.find((u) => u.id === userId)?.fullName ?? "Staff member";
    },
    [state.users],
  );

  const getSchoolName = React.useCallback(
    (schoolId: string | null) => {
      if (!schoolId) return "Merapath Programme";
      return state.schools.find((s) => s.id === schoolId)?.name ?? "School";
    },
    [state.schools],
  );

  const computeScorecardMetrics = React.useCallback(
    (schoolId: string): CalculatedMetric[] => {
      const school = state.schools.find((s) => s.id === schoolId);
      const ind = state.indicators.find((i) => i.schoolId === schoolId);
      const acceptedReports = state.activities
        .filter((a) => a.schoolId === schoolId && a.status === "accepted" && a.report)
        .map((a) => ({ activity: a, report: a.report! }));

      const teacherComp = calculateRatioMetric(
        "teacher_competency",
        "Teacher competency",
        ind?.certifiedTeachers ?? 0,
        school?.teacherCount ?? 0,
      );

      const quizEntries = acceptedReports
        .filter((x) => x.report.quizAverage !== undefined && (x.report.quizRespondents ?? 0) > 0)
        .map((x) => ({
          quizAverage: x.report.quizAverage!,
          quizRespondents: x.report.quizRespondents!,
        }));
      const studentLearning = calculateWeightedQuizAverage(quizEntries);

      const eligibleSections = (school?.classSections.length ?? 0) * 4; // 4 demo capsule slots
      const cyberAwareness = calculateRatioMetric(
        "cyber_safety_awareness",
        "Cyber-safety awareness",
        ind?.cyberSectionsCompleted ?? 0,
        eligibleSections,
      );

      const aiLessons = acceptedReports.filter((x) => x.activity.type === "ai_lesson").length;
      const aiInTeaching = calculateCountMetric("ai_in_teaching", "AI in teaching", aiLessons);

      const innovationProjects = calculateCountMetric(
        "innovation_projects",
        "Innovation projects",
        ind?.testedPrototypes ?? 0,
      );

      const schoolLabs = state.labLogs.filter((l) => l.schoolId === schoolId);
      const timetabled = schoolLabs.reduce((s, l) => s + l.timetabled, 0);
      const used = schoolLabs.reduce((s, l) => s + l.used, 0);
      const labUtil = calculateRatioMetric("lab_utilisation", "Lab utilisation", used, timetabled);

      const industryCount = acceptedReports.filter((x) =>
        ["visit", "expert_talk", "mentor_session"].includes(x.activity.type),
      ).length;
      const industryEngagement = calculateCountMetric(
        "industry_engagement",
        "Industry engagement",
        industryCount,
      );

      return [
        teacherComp,
        studentLearning,
        cyberAwareness,
        aiInTeaching,
        innovationProjects,
        labUtil,
        industryEngagement,
      ];
    },
    [state.activities, state.indicators, state.labLogs, state.schools],
  );

  const value: DemoContextValue = {
    state,
    isHydrated,
    isDemoEnabled: enabled,
    resetDemo: () => {
      const fresh = createInitialDemoState();
      setState(fresh);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    },
    setActiveRole: (role, schoolId) => {
      mutate((draft) => {
        draft.activeRole = role;
        if (schoolId) draft.activeSchoolId = schoolId;
      });
    },
    setActiveSchool: (schoolId) => {
      mutate((draft) => {
        draft.activeSchoolId = schoolId;
      });
    },
    createSchool: (input) => {
      if (input.name.trim().length < 3) {
        return { ok: false, message: "School name must be at least 3 characters." };
      }
      const id = `sch-${Date.now()}`;
      const newSchool: DemoSchool = {
        id,
        name: input.name.trim(),
        board: input.board.trim(),
        city: input.city.trim(),
        state: input.state.trim(),
        udiseCode: input.udiseCode?.trim() || "",
        status: "onboarding",
        registeredOn: todayIso(),
        sessionLabel: "2026–27",
        sessionStartsOn: "2026-04-01",
        sessionEndsOn: "2027-03-31",
        teacherCount: Math.max(1, input.teacherCount),
        studentCount: Math.max(1, input.studentCount),
        onboardingItems: [
          { id: `ob-${id}-1`, schoolId: id, key: "agreement_signed", label: "Signed school programme agreement on file", isMandatory: true, status: "pending" },
          { id: `ob-${id}-2`, schoolId: id, key: "principal_assigned", label: "Principal invited and active", isMandatory: true, status: "pending" },
          { id: `ob-${id}-3`, schoolId: id, key: "coordinator_assigned", label: "FTSI Coordinator appointed and active", isMandatory: true, status: "pending" },
          { id: `ob-${id}-4`, schoolId: id, key: "session_opened", label: "Active academic session configured with aggregate counts", isMandatory: true, status: "completed", completedBy: "Vikram Deshmukh", completedAt: todayIso() },
          { id: `ob-${id}-5`, schoolId: id, key: "classes_added", label: "Class sections entered (aggregate boys/girls counts)", isMandatory: true, status: "pending" },
          { id: `ob-${id}-6`, schoolId: id, key: "mentor_assigned", label: "FTSI Mentor assignment approved by Programme Director", isMandatory: true, status: "pending" },
          { id: `ob-${id}-7`, schoolId: id, key: "launch_date_set", label: "Programme launch date agreed with school leadership", isMandatory: true, status: "pending" },
          { id: `ob-${id}-8`, schoolId: id, key: "policy_acknowledged", label: "Counts-and-links student privacy policy acknowledged", isMandatory: false, status: "pending" },
        ],
        classSections: [],
        clubChapters: [],
        pillarLeads: [],
      };
      mutate((draft) => {
        draft.schools.unshift(newSchool);
        draft.indicators.push({
          schoolId: id,
          certifiedTeachers: 0,
          aiCertifiedTeachers: 0,
          cyberCertifiedTeachers: 0,
          cyberSectionsCompleted: 0,
          testedPrototypes: 0,
        });
        appendLog(draft, id, "school.created", "schools", `Created demo school ${newSchool.name} with onboarding checklist.`);
      });
      return { ok: true, message: `${newSchool.name} added in Onboarding stage (demo session).` };
    },
    toggleOnboardingItem: (schoolId, itemId) => {
      mutate((draft) => {
        const s = draft.schools.find((x) => x.id === schoolId);
        const item = s?.onboardingItems.find((i) => i.id === itemId);
        if (!item) return;
        item.status = item.status === "completed" ? "pending" : "completed";
        item.completedAt = item.status === "completed" ? todayIso() : undefined;
        item.completedBy = item.status === "completed" ? "Vikram Deshmukh" : undefined;
        appendLog(draft, schoolId, "onboarding.updated", "onboarding_items", `${item.label} marked ${item.status}.`);
      });
    },
    activateSchool: (schoolId) => {
      const school = state.schools.find((s) => s.id === schoolId);
      if (!school) return { ok: false, message: "School not found." };
      const missing = school.onboardingItems.filter((i) => i.isMandatory && i.status !== "completed");
      if (missing.length > 0) {
        return {
          ok: false,
          message: `Blocked by BR-01: ${missing.length} mandatory onboarding item(s) remain incomplete (${missing[0]?.label}).`,
        };
      }
      mutate((draft) => {
        const s = draft.schools.find((x) => x.id === schoolId);
        if (s) s.status = "active";
        appendLog(draft, schoolId, "school.activated", "schools", `Activated ${school.name} after passing BR-01 check.`);
      });
      return { ok: true, message: `${school.name} is now Active.` };
    },
    decideMentorAssignment: (id, decision, note) => {
      const ma = state.mentorAssignments.find((m) => m.id === id);
      if (!ma) return { ok: false, message: "Assignment not found." };
      mutate((draft) => {
        if (decision === "approve") {
          // End any prior active mentor for that school
          for (const item of draft.mentorAssignments) {
            if (item.schoolId === ma.schoolId && item.status === "active") {
              item.status = "ended";
              item.endsOn = todayIso();
            }
          }
          const target = draft.mentorAssignments.find((m) => m.id === id);
          if (target) {
            target.status = "active";
            target.approvedBy = "Rajeshwari Nair";
            if (note) target.handoverNote = note;
          }
          const school = draft.schools.find((s) => s.id === ma.schoolId);
          const ob = school?.onboardingItems.find((i) => i.key === "mentor_assigned");
          if (ob) {
            ob.status = "completed";
            ob.completedBy = "Rajeshwari Nair";
            ob.completedAt = todayIso();
          }
          appendLog(draft, ma.schoolId, "mentor.approved", "mentor_assignments", `Approved mentor assignment for ${school?.name ?? "school"}.`);
        } else {
          const target = draft.mentorAssignments.find((m) => m.id === id);
          if (target) {
            target.status = "ended";
            target.endsOn = todayIso();
            if (note) target.handoverNote = note;
          }
          appendLog(draft, ma.schoolId, "mentor.ended", "mentor_assignments", `Ended mentor assignment.`);
        }
      });
      return {
        ok: true,
        message: decision === "approve" ? "Mentor assignment approved and active." : "Mentor assignment ended.",
      };
    },
    proposeMentorAssignment: (schoolId, mentorId, startsOn, note) => {
      mutate((draft) => {
        draft.mentorAssignments.unshift({
          id: `ma-${Date.now()}`,
          schoolId,
          mentorId,
          startsOn,
          endsOn: "2027-03-31",
          status: "proposed",
          handoverNote: note,
        });
        appendLog(draft, schoolId, "mentor.proposed", "mentor_assignments", `Proposed mentor assignment starting ${startsOn}.`);
      });
      return { ok: true, message: "Proposal created. Pending Programme Director approval." };
    },
    createInvitation: (input) => {
      if (!input.email.includes("@")) return { ok: false, message: "Enter a valid email address." };
      mutate((draft) => {
        const exp = new Date();
        exp.setDate(exp.getDate() + 7);
        draft.invitations.unshift({
          id: `inv-${Date.now()}`,
          email: input.email.trim().toLowerCase(),
          fullName: input.fullName.trim(),
          role: input.role,
          schoolId: input.schoolId,
          expiresAt: exp.toISOString().slice(0, 10),
          status: "pending",
          createdAt: todayIso(),
        });
        appendLog(draft, input.schoolId, "invitation.sent", "invitations", `Created 7-day invitation for ${input.email} (${input.role}).`);
      });
      return { ok: true, message: "Invitation recorded in demo session (no real email sent)." };
    },
    revokeInvitation: (id) => {
      mutate((draft) => {
        const inv = draft.invitations.find((i) => i.id === id);
        if (inv) {
          inv.status = "revoked";
          appendLog(draft, inv.schoolId, "invitation.revoked", "invitations", `Revoked invitation for ${inv.email}.`);
        }
      });
    },
    endMembership: (userId, membershipId) => {
      mutate((draft) => {
        const u = draft.users.find((x) => x.id === userId);
        const m = u?.memberships.find((x) => x.id === membershipId);
        if (m) {
          m.status = "ended";
          m.endsOn = todayIso();
          appendLog(draft, m.schoolId, "membership.ended", "school_memberships", `Ended ${m.role} membership for ${u?.fullName}.`);
        }
      });
    },
    addClassSection: (schoolId, grade, section, girls, boys) => {
      if (grade < 1 || grade > 12) return { ok: false, message: "Grade must be between 1 and 12." };
      const school = state.schools.find((s) => s.id === schoolId);
      if (school?.classSections.some((c) => c.grade === grade && c.section.toUpperCase() === section.toUpperCase())) {
        return { ok: false, message: `Class ${grade}-${section.toUpperCase()} already exists.` };
      }
      mutate((draft) => {
        const s = draft.schools.find((x) => x.id === schoolId);
        if (s) {
          s.classSections.push({
            id: `cs-${Date.now()}`,
            schoolId,
            grade,
            section: section.toUpperCase(),
            girlsCount: Math.max(0, girls),
            boysCount: Math.max(0, boys),
          });
          s.studentCount = s.classSections.reduce((sum, c) => sum + c.girlsCount + c.boysCount, 0);
        }
      });
      return { ok: true, message: `Added Class ${grade}-${section.toUpperCase()} (aggregate counts only).` };
    },
    setPillarLead: (schoolId, pillarNumber, userId) => {
      const school = state.schools.find((s) => s.id === schoolId);
      if (!school) return { ok: false, message: "School not found." };
      const currentlyLeading = school.pillarLeads.filter(
        (p) => p.userId === userId && p.pillarNumber !== pillarNumber,
      );
      if (currentlyLeading.length >= 2) {
        return {
          ok: false,
          message: "Blocked by rule [E, T7]: One person can lead at most two pillars in an academic session.",
        };
      }
      mutate((draft) => {
        const s = draft.schools.find((x) => x.id === schoolId);
        if (!s) return;
        const existing = s.pillarLeads.find((p) => p.pillarNumber === pillarNumber);
        if (existing) existing.userId = userId;
        else s.pillarLeads.push({ schoolId, pillarNumber, userId });
        appendLog(draft, schoolId, "pillar_lead.updated", "pillar_leads", `Assigned Pillar ${pillarNumber} lead.`);
      });
      return { ok: true, message: `Pillar ${pillarNumber} lead updated.` };
    },
    saveAuditAnswer: (schoolId, questionId, answer, note) => {
      if (answer !== "yes" && note.trim().length === 0) {
        return { ok: false, message: "Partly and No responses require a short note." };
      }
      mutate((draft) => {
        const audit = draft.audits.find((a) => a.schoolId === schoolId);
        if (!audit || audit.status === "locked") return;
        const existing = audit.answers.find((a) => a.questionId === questionId);
        if (existing) {
          existing.answer = answer;
          existing.note = note.trim();
        } else {
          audit.answers.push({ questionId, answer, note: note.trim() });
        }
        // Recalculate suggested level for the pillar
        const q = draft.auditQuestions.find((x) => x.id === questionId);
        if (q) {
          const pQuestions = draft.auditQuestions.filter((x) => x.pillarNumber === q.pillarNumber).map((x) => x.id);
          const pAnswers = audit.answers.filter((a) => pQuestions.includes(a.questionId)).map((a) => a.answer);
          const suggested = getSuggestedPillarLevel(pAnswers);
          const cur = audit.pillarLevels[q.pillarNumber];
          audit.pillarLevels[q.pillarNumber] = { level: cur?.level ?? suggested, suggestedLevel: suggested };
        }
      });
      return { ok: true, message: "Answer saved." };
    },
    setAuditLevel: (schoolId, pillarNumber, level) => {
      mutate((draft) => {
        const audit = draft.audits.find((a) => a.schoolId === schoolId);
        if (!audit || audit.status === "locked") return;
        const cur = audit.pillarLevels[pillarNumber];
        audit.pillarLevels[pillarNumber] = { level, suggestedLevel: cur?.suggestedLevel ?? level };
      });
    },
    setAuditGaps: (schoolId, gaps) => {
      mutate((draft) => {
        const audit = draft.audits.find((a) => a.schoolId === schoolId);
        if (!audit || audit.status === "locked") return;
        audit.gaps = gaps.filter((g) => g.trim().length > 0).slice(0, 3);
      });
    },
    signAndLockAudit: (schoolId, signerRole) => {
      const audit = state.audits.find((a) => a.schoolId === schoolId);
      if (!audit) return { ok: false, message: "Audit not found." };
      if (audit.answers.length < 18) {
        return { ok: false, message: `Blocked by BR-03: Only ${audit.answers.length} of 18 questions answered.` };
      }
      if (Object.keys(audit.pillarLevels).length < 6) {
        return { ok: false, message: "Blocked by BR-03: Confirm levels for all 6 pillars first." };
      }
      if (audit.gaps.length < 3) {
        return { ok: false, message: "Blocked by BR-03: Identify the top 3 gaps before locking." };
      }
      mutate((draft) => {
        const a = draft.audits.find((x) => x.schoolId === schoolId);
        if (!a) return;
        if (signerRole === "principal") {
          a.signedByPrincipalAt = nowIso();
          a.signedByPrincipalName = "Sunita Rao";
          if (a.status === "draft" || a.status === "verified") a.status = "principal_signed";
        } else {
          a.signedByMentorAt = nowIso();
          a.signedByMentorName = "Dr. Meera Iyer";
        }
        if (a.signedByPrincipalAt && a.signedByMentorAt) {
          a.status = "locked";
          a.lockedAt = nowIso();
          appendLog(draft, schoolId, "audit.locked", "audits", "Baseline readiness audit dual-signed and locked (BR-03).");
        } else {
          appendLog(draft, schoolId, `audit.signed_${signerRole}`, "audits", `${signerRole} signed readiness audit.`);
        }
      });
      return { ok: true, message: "Signature recorded." };
    },
    updatePlanTarget: (schoolId, targetId, agreedValue) => {
      mutate((draft) => {
        const plan = draft.annualPlans.find((p) => p.schoolId === schoolId);
        const tgt = plan?.targets.find((t) => t.id === targetId);
        if (tgt && plan?.status === "draft") tgt.agreedValue = Math.max(0, agreedValue);
      });
    },
    updatePlanGoals: (schoolId, goals) => {
      mutate((draft) => {
        const plan = draft.annualPlans.find((p) => p.schoolId === schoolId);
        if (plan && plan.status === "draft") plan.goals = goals.filter((g) => g.trim().length > 0);
      });
    },
    submitAnnualPlan: (schoolId) => {
      const plan = state.annualPlans.find((p) => p.schoolId === schoolId);
      if (!plan || plan.goals.length === 0) {
        return { ok: false, message: "Blocked by BR-05: Add at least one annual school goal before submitting." };
      }
      mutate((draft) => {
        const p = draft.annualPlans.find((x) => x.schoolId === schoolId);
        if (!p) return;
        p.status = "submitted";
        p.submittedAt = nowIso();
        p.returnReason = undefined;
        appendLog(draft, schoolId, "plan.submitted", "annual_plans", `Submitted Year Plan v${p.version} for principal approval.`);
      });
      return { ok: true, message: "Year plan submitted for Principal approval." };
    },
    decideAnnualPlan: (schoolId, decision, reason) => {
      if (decision === "return" && !reason?.trim()) {
        return { ok: false, message: "Provide a clear reason when returning a plan." };
      }
      mutate((draft) => {
        const p = draft.annualPlans.find((x) => x.schoolId === schoolId);
        if (!p) return;
        if (decision === "approve") {
          p.status = "approved";
          p.decidedByName = "Sunita Rao";
          p.decidedAt = nowIso();
          p.returnReason = undefined;
          appendLog(draft, schoolId, "plan.approved", "annual_plans", `Approved Year Plan v${p.version}.`);
        } else {
          p.status = "draft";
          p.returnReason = reason?.trim();
          appendLog(draft, schoolId, "plan.returned", "annual_plans", `Returned Year Plan v${p.version}: ${reason?.trim()}`);
        }
      });
      return { ok: true, message: decision === "approve" ? "Year plan approved." : "Year plan returned with reason." };
    },
    addBlockedDate: (schoolId, label, kind, startsOn, endsOn) => {
      if (endsOn < startsOn) return { ok: false, message: "End date must be on or after start date." };
      mutate((draft) => {
        draft.blockedDates.push({ id: `bd-${Date.now()}`, schoolId, label: label.trim(), kind, startsOn, endsOn });
      });
      return { ok: true, message: "Calendar block added." };
    },
    createActivity: (input) => {
      if (input.title.trim().length < 5) return { ok: false, message: "Title must be at least 5 characters." };
      if (input.objective.trim().length < 10) return { ok: false, message: "Objective must be at least 10 characters." };
      const allChecksDone = ["approval", "room_devices", "consent", "safety_plan"].every((k) => input.checksDone[k]);
      const holidayClash = state.blockedDates.find(
        (b) => b.schoolId === input.schoolId && input.plannedOn >= b.startsOn && input.plannedOn <= b.endsOn,
      );
      if (holidayClash && !input.clashOverrideReason?.trim()) {
        return {
          ok: false,
          message: `Blocked by BR-06: Date clashes with "${holidayClash.label}" (${holidayClash.startsOn} to ${holidayClash.endsOn}). Add an override reason.`,
        };
      }
      if (!allChecksDone) {
        return { ok: false, message: "Blocked by BR-07: Complete all four readiness checks before submitting for approval." };
      }
      mutate((draft) => {
        const id = `act-${Date.now()}`;
        draft.activities.unshift({
          id,
          schoolId: input.schoolId,
          pillarNumber: input.pillarNumber,
          linkedPillars: input.linkedPillars.filter((n) => n !== input.pillarNumber),
          type: input.type,
          title: input.title.trim(),
          objective: input.objective.trim(),
          plannedOn: input.plannedOn,
          startTime: input.startTime || "10:00",
          venue: input.venue.trim() || "School Campus",
          teacherId: input.teacherId,
          supportLevel: input.supportLevel,
          sectionsCovered: input.sectionsCovered,
          clashOverrideReason: input.clashOverrideReason?.trim() || undefined,
          status: "submitted",
          checks: [
            { key: "approval", label: "School approval obtained", isDone: true },
            { key: "room_devices", label: "Room & working devices checked", isDone: true },
            { key: "consent", label: "Parental consent (if needed)", isDone: true },
            { key: "safety_plan", label: "Safety & supervision plan", isDone: true },
          ],
        });
        appendLog(draft, input.schoolId, "activity.submitted", "activities", `Created & submitted activity "${input.title.trim()}".`);
      });
      return { ok: true, message: "Activity submitted for Principal approval." };
    },
    decideActivity: (activityId, decision, reason) => {
      if ((decision === "return" || decision === "cancel") && !reason?.trim()) {
        return { ok: false, message: "Provide a clear reason for this decision." };
      }
      mutate((draft) => {
        const a = draft.activities.find((x) => x.id === activityId);
        if (!a) return;
        if (decision === "approve") {
          a.status = "report_due";
          a.approvedByName = "Sunita Rao";
          a.approvedAt = nowIso();
          a.returnReason = undefined;
          appendLog(draft, a.schoolId, "activity.approved", "activities", `Approved "${a.title}".`);
        } else if (decision === "return") {
          a.status = "draft";
          a.returnReason = reason?.trim();
          appendLog(draft, a.schoolId, "activity.returned", "activities", `Returned "${a.title}": ${reason?.trim()}`);
        } else {
          a.status = "cancelled";
          a.cancelReason = reason?.trim();
          appendLog(draft, a.schoolId, "activity.cancelled", "activities", `Cancelled "${a.title}": ${reason?.trim()}`);
        }
      });
      return {
        ok: true,
        message: decision === "approve" ? "Activity approved. Report due 3 working days after delivery." : decision === "return" ? "Activity returned to draft." : "Activity cancelled.",
      };
    },
    submitActivityReport: (activityId, reportInput) => {
      const act = state.activities.find((a) => a.id === activityId);
      if (!act) return { ok: false, message: "Activity not found." };
      if (!reportInput.outcomeText.trim()) return { ok: false, message: "Enter the activity outcome summary." };
      const holidays = state.blockedDates
        .filter((b) => b.schoolId === act.schoolId && b.kind === "holiday")
        .map((b) => ({ startsOn: b.startsOn, endsOn: b.endsOn }));
      const dueOn = act.report?.dueOn ?? addWorkingDays(reportInput.conductedOn, 3, holidays);
      mutate((draft) => {
        const a = draft.activities.find((x) => x.id === activityId);
        if (!a) return;
        a.status = "report_submitted";
        a.report = {
          ...reportInput,
          id: a.report?.id ?? `rep-${Date.now()}`,
          activityId,
          dueOn,
          submittedAt: nowIso(),
          status: "submitted",
        };
        appendLog(draft, a.schoolId, "report.submitted", "activity_reports", `Submitted report for "${a.title}" (${reportInput.girls + reportInput.boys + reportInput.teachers + reportInput.guests} total attendance).`);
      });
      return { ok: true, message: `Report submitted for mentor review (due ${dueOn}).` };
    },
    reviewActivityReport: (activityId, decision, note) => {
      if (decision === "return" && !note?.trim()) {
        return { ok: false, message: "Provide one clear reason when returning a report." };
      }
      mutate((draft) => {
        const a = draft.activities.find((x) => x.id === activityId);
        if (!a || !a.report) return;
        a.report.reviewedAt = nowIso();
        a.report.reviewedByName = "Dr. Meera Iyer";
        a.report.reviewNote = note?.trim();
        if (decision === "accept") {
          a.report.status = "accepted";
          a.status = "accepted";
          appendLog(draft, a.schoolId, "report.accepted", "activity_reports", `Accepted report for "${a.title}". Now counts in scorecard.`);
        } else {
          // BR-11: Keeps original due_on date
          a.report.status = "returned";
          a.status = "report_due";
          appendLog(draft, a.schoolId, "report.returned", "activity_reports", `Returned report for "${a.title}": ${note?.trim()}`);
        }
      });
      return {
        ok: true,
        message: decision === "accept" ? "Report accepted — live scorecard metrics updated." : "Report returned with original due date preserved (BR-11).",
      };
    },
    addEvidenceItem: (input) => {
      if (input.storage === "link") {
        if (!input.url?.startsWith("https://")) {
          return { ok: false, message: "Evidence links must use secure https:// URLs." };
        }
      }
      if (input.hasStudentMedia && (!input.consentConfirmed || input.storage !== "link")) {
        return { ok: false, message: "Blocked by BR-10: Student media must use a school-drive https:// link with consent confirmed." };
      }
      mutate((draft) => {
        draft.evidenceItems.unshift({
          id: `ev-${Date.now()}`,
          schoolId: input.schoolId,
          requirementId: input.requirementId,
          title: input.title.trim(),
          evidenceOn: input.evidenceOn,
          storage: input.storage,
          url: input.storage === "link" ? input.url?.trim() : undefined,
          hasStudentMedia: input.hasStudentMedia,
          consentConfirmed: input.consentConfirmed,
          status: "added",
        });
        appendLog(draft, input.schoolId, "evidence.added", "evidence_items", `Added evidence "${input.title.trim()}".`);
      });
      return { ok: true, message: "Evidence item added and queued for mentor verification." };
    },
    reviewEvidenceItem: (id, decision, note) => {
      if (decision === "return" && !note?.trim()) {
        return { ok: false, message: "Enter a clear reason when returning evidence." };
      }
      mutate((draft) => {
        const e = draft.evidenceItems.find((x) => x.id === id);
        if (!e) return;
        e.status = decision === "accept" ? "accepted" : "returned";
        e.reviewNote = note?.trim();
        e.reviewedByName = "Dr. Meera Iyer";
        e.reviewedAt = nowIso();
        appendLog(draft, e.schoolId, `evidence.${e.status}`, "evidence_items", `${e.status} evidence "${e.title}".`);
      });
      return { ok: true, message: decision === "accept" ? "Evidence verified and accepted." : "Evidence returned for correction." };
    },
    addLabLog: (schoolId, weekStartsOn, timetabled, used) => {
      if (timetabled < 0 || used < 0) return { ok: false, message: "Counts cannot be negative." };
      if (used > timetabled) return { ok: false, message: "Used periods cannot exceed timetabled periods." };
      mutate((draft) => {
        draft.labLogs.push({ id: `lab-${Date.now()}`, schoolId, weekStartsOn, timetabled, used });
        appendLog(draft, schoolId, "lab_log.added", "lab_period_logs", `Logged ${used}/${timetabled} lab periods for week ${weekStartsOn}.`);
      });
      return { ok: true, message: "Lab utilisation logged — Scorecard Area 6 updated." };
    },
    logCheckIn: (input) => {
      if (!input.done.trim() || !input.nextStep.trim()) {
        return { ok: false, message: "Enter what was completed and the next step." };
      }
      mutate((draft) => {
        draft.checkIns.unshift({
          id: `ci-${Date.now()}`,
          schoolId: input.schoolId,
          mentorId: "u-mentor-1",
          heldOn: todayIso(),
          done: input.done.trim(),
          due: input.due.trim() || "No overdue items noted.",
          blocked: input.blocked.trim() || "No blockers reported.",
          nextStep: input.nextStep.trim(),
        });
        if (input.actionTitle?.trim() && input.actionDueOn) {
          draft.actions.unshift({
            id: `ac-${Date.now()}`,
            schoolId: input.schoolId,
            sourceType: "check_in",
            title: input.actionTitle.trim(),
            ownerId: input.actionOwnerId || "u-h-coord",
            dueOn: input.actionDueOn,
            status: "open",
          });
        }
        appendLog(draft, input.schoolId, "check_in.logged", "check_ins", "Logged weekly mentor check-in.");
      });
      return { ok: true, message: "Weekly check-in saved." };
    },
    toggleActionStatus: (actionId) => {
      mutate((draft) => {
        const a = draft.actions.find((x) => x.id === actionId);
        if (!a) return;
        a.status = a.status === "done" ? "open" : "done";
        a.completedAt = a.status === "done" ? nowIso() : undefined;
      });
    },
    createRecoveryPlan: (input) => {
      const start = new Date(`${input.startsOn}T00:00:00Z`).getTime();
      const end = new Date(`${input.dueOn}T00:00:00Z`).getTime();
      const diffDays = (end - start) / (1000 * 60 * 60 * 24);
      if (diffDays < 0 || diffDays > 30) {
        return { ok: false, message: "Blocked by BR-12: Recovery plan due date must be within 30 days of start." };
      }
      mutate((draft) => {
        draft.recoveryPlans.unshift({
          id: `rp-${Date.now()}`,
          schoolId: input.schoolId,
          pillarNumber: input.pillarNumber,
          quarter: "q1",
          cause: input.cause.trim(),
          ownerId: input.ownerId,
          startsOn: input.startsOn,
          dueOn: input.dueOn,
          expectedResult: input.expectedResult.trim(),
          status: "open",
        });
        appendLog(draft, input.schoolId, "recovery.created", "recovery_plans", `Created 30-day recovery plan for Pillar ${input.pillarNumber}.`);
      });
      return { ok: true, message: "30-day recovery plan created." };
    },
    saveScorecardAnswers: (schoolId, period, answers) => {
      mutate((draft) => {
        let sc = draft.scorecards.find((s) => s.schoolId === schoolId && s.period === period);
        if (!sc) {
          sc = { id: `sc-${Date.now()}`, schoolId, period, version: 1, status: "draft", answers: {} };
          draft.scorecards.push(sc);
        }
        if (sc.status === "released") return;
        sc.answers = { ...sc.answers, ...answers };
      });
    },
    signScorecard: (schoolId, period, role) => {
      const sc = state.scorecards.find((s) => s.schoolId === schoolId && s.period === period);
      if (sc?.status === "released") return { ok: false, message: "Released scorecards are frozen (BR-13)." };
      mutate((draft) => {
        let target = draft.scorecards.find((s) => s.schoolId === schoolId && s.period === period);
        if (!target) {
          target = { id: `sc-${Date.now()}`, schoolId, period, version: 1, status: "draft", answers: {} };
          draft.scorecards.push(target);
        }
        if (role === "principal") {
          target.principalSignedByName = "Sunita Rao";
          target.principalSignedAt = nowIso();
        } else {
          target.mentorSignedByName = "Dr. Meera Iyer";
          target.mentorSignedAt = nowIso();
        }
        if (target.principalSignedAt && target.mentorSignedAt) {
          target.status = "signed";
        } else {
          target.status = "ready";
        }
        appendLog(draft, schoolId, `scorecard.signed_${role}`, "scorecards", `${role} signed ${period.toUpperCase()} scorecard v${target.version}.`);
      });
      return { ok: true, message: `Scorecard signed by ${role}.` };
    },
    releaseScorecard: (scorecardId, decision, reason) => {
      const sc = state.scorecards.find((s) => s.id === scorecardId);
      if (!sc) return { ok: false, message: "Scorecard not found." };
      if (decision === "release" && (!sc.principalSignedAt || !sc.mentorSignedAt)) {
        return { ok: false, message: "Release blocked until both Principal and Mentor signatures are present." };
      }
      if (decision === "return" && !reason?.trim()) {
        return { ok: false, message: "Enter a clear reason when returning a scorecard." };
      }
      mutate((draft) => {
        const target = draft.scorecards.find((s) => s.id === scorecardId);
        if (!target) return;
        if (decision === "release") {
          target.status = "released";
          target.releasedByName = "Rajeshwari Nair";
          target.releasedAt = nowIso();
          appendLog(draft, target.schoolId, "scorecard.released", "scorecards", `Released & froze ${target.period.toUpperCase()} scorecard v${target.version} (BR-13).`);
        } else {
          target.status = "draft";
          target.returnReason = reason?.trim();
          appendLog(draft, target.schoolId, "scorecard.returned", "scorecards", `Returned scorecard: ${reason?.trim()}`);
        }
      });
      return {
        ok: true,
        message: decision === "release" ? "Scorecard released and frozen permanently (BR-13)." : "Scorecard returned to draft.",
      };
    },
    markNotificationRead: (id) => {
      mutate((draft) => {
        const n = draft.notifications.find((x) => x.id === id);
        if (n) n.readAt = n.readAt ?? nowIso();
      });
    },
    markAllNotificationsRead: () => {
      mutate((draft) => {
        const now = nowIso();
        draft.notifications.forEach((n) => {
          n.readAt = n.readAt ?? now;
        });
      });
    },
    updateActiveProfile: (fullName, phone, digestEnabled) => {
      mutate((draft) => {
        const u = draft.users[0];
        if (u) {
          u.fullName = fullName.trim() || u.fullName;
          u.phone = phone.trim();
          u.digestEnabled = digestEnabled;
        }
      });
    },
    updateSetting: (key, value) => {
      mutate((draft) => {
        const s = draft.settings.find((x) => x.key === key);
        if (s) {
          s.value = value.trim();
          s.updatedAt = todayIso();
          appendLog(draft, null, "setting.updated", "settings", `Updated setting "${s.label}" to "${s.value}".`);
        }
      });
    },
    computeScorecardMetrics,
    getUserName,
    getSchoolName,
  };

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo() {
  const ctx = React.useContext(DemoContext);
  if (!ctx) {
    throw new Error("useDemo must be used inside DemoProvider");
  }
  return ctx;
}
