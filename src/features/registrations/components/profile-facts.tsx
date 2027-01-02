import { Facts } from "@/components/shared/kit";
import { PillarMark } from "@/components/shared/pillar-mark";
import { Badge } from "@/components/ui/badge";
import { ANSWERS, INITIATIVES, INNOVATION_LAB, INTERNET, SCHOOL_CATEGORIES, STUDENT_GROUPS, SURVEY, keysOf } from "../options";
import type { SchoolProfile } from "../types";

type P = { profile: SchoolProfile };

/** How to reach the school and how large it is. */
export function ProfileSchool({ profile: p }: P) {
  const groups = keysOf(STUDENT_GROUPS).flatMap((k) => (p.studentGroups[k] === null ? [] : [`${STUDENT_GROUPS[k]}: ${p.studentGroups[k]}`]));
  return (
    <Facts items={[
      ["Address", `${p.address}, PIN ${p.pinCode}`],
      ["School email", p.schoolEmail],
      ["School phone", p.schoolPhone],
      ["Website", p.website && <a key="w" href={p.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{p.website}</a>],
      ["Category", SCHOOL_CATEGORIES[p.category]],
      ["Affiliation number", p.affiliationNo || "Not given"],
      ["Medium", p.medium],
      ["Started in", p.establishedYear ?? "Not given"],
      ["Non-teaching staff", String(p.nonTeachingCount)],
      ["Sections", String(p.sectionCount)],
      ["Students by class", groups.join(", ") || "Not given"],
    ]} />
  );
}

export function ProfileFacilities({ profile: p }: P) {
  return (
    <Facts items={[
      ["Computer labs", String(p.computerLabs)], ["Science labs", String(p.scienceLabs)], ["Smart classrooms", String(p.smartClassrooms)],
      ["Internet", INTERNET[p.internet]], ["Innovation lab", INNOVATION_LAB[p.innovationLab]], ["Digital learning tools", p.digitalTools || "None named"], ["Other facilities", p.otherFacilities || "None named"],
    ]} />
  );
}

export function ProfileWishes({ profile: p }: P) {
  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {p.pillars.map((n) => <li key={n} className="flex flex-wrap items-center gap-2"><PillarMark number={n} className="text-sm" />{n === p.topPillar && <Badge variant="primary">Most important</Badge>}</li>)}
      </ul>
      <Facts items={[["Already doing", p.initiatives.map((i) => INITIATIVES[i]).join(", ") || "None of these yet"], ["Expects", p.expectations || "Nothing added"], ["Wants to improve first", p.improve]]} />
    </div>
  );
}

/** The short survey. It gives no score, because only the readiness audit sets a school's level. */
export function ProfileSurvey({ profile: p }: P) {
  const order = { no: 0, partly: 1, yes: 2 } as const;
  return (
    <ul className="divide-y divide-border">
      {keysOf(SURVEY).sort((a, b) => order[p.survey[a]] - order[p.survey[b]]).map((k) => (
        <li key={k} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
          <div><p className="text-sm font-medium text-ink">{SURVEY[k].area}</p><p className="text-xs text-ink-muted">{SURVEY[k].question}</p></div>
          <Badge variant={p.survey[k] === "yes" ? "success" : p.survey[k] === "partly" ? "attention" : "danger"}>{ANSWERS[p.survey[k]]}</Badge>
        </li>
      ))}
    </ul>
  );
}
export const SURVEY_NOTE = "The school's own first answers, given before joining. This is not the readiness audit.";
