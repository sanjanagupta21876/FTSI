/**
 * Six FTSI Pillars and programme lifecycle metadata (Blueprint Chapters 5, 7, 15).
 */
export type PillarMeta = {
  number: number;
  name: string;
  shortName: string;
  /** Address of its public page: /pillars/<slug>. */
  slug: string;
};

export const PILLARS: readonly PillarMeta[] = [
  { number: 1, name: "AI-Enabled School", shortName: "AI", slug: "ai-enabled-school" },
  { number: 2, name: "Cyber-Safe School", shortName: "Cyber", slug: "cyber-safe-school" },
  { number: 3, name: "Innovation and SIC Excellence", shortName: "Innovation", slug: "innovation-and-sic" },
  { number: 4, name: "Startup, IPR and Incubation", shortName: "Startup & IPR", slug: "startup-ipr-incubation" },
  { number: 5, name: "Industry and Institution Connect", shortName: "Industry", slug: "industry-and-institution-connect" },
  { number: 6, name: "Capacity Building and Recognition", shortName: "Capacity", slug: "capacity-building-and-recognition" },
] as const;

/** The eight FTSI implementation stages, in delivery order (April to March). */
export const IMPLEMENTATION_STAGES = [
  { key: "register", name: "Register", description: "School agreement, team, session and mentor in place", moveOn: "the coordinator is named" },
  { key: "audit", name: "Audit", description: "Readiness baseline answered, signed and locked", moveOn: "the baseline is agreed" },
  { key: "plan", name: "Plan", description: "Year plan approved by the Principal", moveOn: "the Principal signs the plan" },
  { key: "train", name: "Train", description: "Teacher training delivered and accepted", moveOn: "certified teachers are in place" },
  { key: "engage", name: "Engage", description: "AI lessons and cyber-safety capsules running", moveOn: "every class has taken part" },
  { key: "connect", name: "Connect", description: "Industry visits, talks and mentor sessions held", moveOn: "visit reports are filed" },
  { key: "build", name: "Build", description: "Lab prototypes and startup workshops under way", moveOn: "prototypes are tested" },
  { key: "assess", name: "Assess", description: "Quarterly scorecards signed and released", moveOn: "next year's goals are set" },
] as const;

export type StageKey = (typeof IMPLEMENTATION_STAGES)[number]["key"];

/** Operating cycle followed by every activity. */
export const OPERATING_CYCLE = ["Design", "Plan", "Implement", "Record", "Improve"] as const;

export type SchoolStatus = "prospect" | "onboarding" | "active" | "paused" | "closed";
export type AuditStatus = "draft" | "verified" | "principal_signed" | "locked";
export type PlanStatus = "draft" | "submitted" | "approved" | "superseded";
export type ActivityStatus =
  | "draft"
  | "submitted"
  | "approved"
  | "report_due"
  | "report_submitted"
  | "accepted"
  | "cancelled";
export type ReportStatus = "draft" | "submitted" | "accepted" | "returned";
export type EvidenceStatus = "added" | "accepted" | "returned";
export type ScorecardStatus = "draft" | "ready" | "signed" | "released";

export type AuditLevelStage = "Foundation" | "Growing" | "Strong";

/** BR-04: Pillar total is sum of six levels (6 to 24). */
export function getAuditStage(totalScore: number): AuditLevelStage {
  if (totalScore >= 18) return "Strong";
  if (totalScore >= 12) return "Growing";
  return "Foundation";
}

/** Section 7.7: Suggested pillar level from 3 question answers (Yes=2, Partly=1, No=0). */
export function getSuggestedPillarLevel(answers: Array<"yes" | "partly" | "no">): 1 | 2 | 3 | 4 {
  const score = answers.reduce((sum, a) => {
    if (a === "yes") return sum + 2;
    if (a === "partly") return sum + 1;
    return sum;
  }, 0);
  if (score >= 6) return 4;
  if (score >= 4) return 3;
  if (score >= 2) return 2;
  return 1;
}
