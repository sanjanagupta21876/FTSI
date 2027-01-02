import { addPlainDays, formatDisplayDate } from "@/lib/dates";
import { PILLARS } from "@/lib/constants/pillars";
import type { MouRecord, SchoolRecord, WorkspaceState } from "./types";

/** An MOU that ends within these days needs a renewal. The daily job reminds the office at 60 and 30 days. */
export const MOU_RENEWAL_DAYS = 60;
export const MOU_FILE_LIMIT = 10 * 1024 * 1024;

/** What the system fills in for each school. An administrator must keep all but the first two in the wording. */
export const MOU_PLACEHOLDERS = {
  mou_number: "MOU number",
  school_address: "School address",
  school_name: "School name",
  start_date: "Start date",
  end_date: "End date",
  services: "The chosen pillars, as a list",
  commercial_terms: "Commercial terms",
  school_signatory: "Who signs for the school",
  ftsi_signatory: "Who signs for Merapath",
} as const;
export const MOU_REQUIRED = Object.keys(MOU_PLACEHOLDERS).slice(2);

/** Parts that Merapath still has to decide, written in square brackets. */
export const undecidedParts = (body: string) => body.match(/\[[^\]]*\]/g) ?? [];

type Details = Pick<MouRecord, "number" | "startsOn" | "endsOn" | "pillars" | "commercialTerms" | "ftsiName" | "ftsiTitle" | "schoolName" | "schoolTitle">;

/** The wording with one school's details. The same rule is in app.render_mou(). */
export function renderMou(wording: string, mou: Details, school: Pick<SchoolRecord, "name" | "city" | "state" | "profile">): string {
  const values: Record<keyof typeof MOU_PLACEHOLDERS, string> = {
    mou_number: mou.number,
    school_name: school.name,
    school_address: [school.profile?.address, school.city, `${school.state}${school.profile ? ` ${school.profile.pinCode}` : ""}`].filter(Boolean).join(", "),
    start_date: formatDisplayDate(mou.startsOn),
    end_date: formatDisplayDate(mou.endsOn),
    services: PILLARS.filter((p) => mou.pillars.includes(p.number)).map((p) => `- Pillar ${p.number}: ${p.name}`).join("\n"),
    commercial_terms: mou.commercialTerms,
    school_signatory: `${mou.schoolName}, ${mou.schoolTitle}`,
    ftsi_signatory: `${mou.ftsiName}, ${mou.ftsiTitle}`,
  };
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{{${key}}}`, () => value), wording);
}

export const schoolMous = (state: WorkspaceState, schoolId: string) => state.mous.filter((m) => m.schoolId === schoolId).sort((a, b) => b.version - a.version);

const OPEN: ReadonlyArray<MouRecord["status"]> = ["draft", "review", "changes", "agreed"];
export const isOpenMou = (m: MouRecord) => OPEN.includes(m.status);

export type MouPhase = MouRecord["status"] | "ending" | "ended" | "no_mou";
/** A signed MOU also says whether it is ending or has ended. */
export function mouPhase(mou: MouRecord | undefined, today: string): MouPhase {
  if (!mou) return "no_mou";
  if (mou.status !== "signed") return mou.status;
  return mou.endsOn < today ? "ended" : mou.endsOn <= addPlainDays(today, MOU_RENEWAL_DAYS) ? "ending" : "signed";
}

/** The MOU being prepared or signed now, and the last signed one. */
export function currentMous(state: WorkspaceState, schoolId: string) {
  const all = schoolMous(state, schoolId);
  return { open: all.find(isOpenMou), signed: all.find((m) => m.status === "signed"), all };
}
