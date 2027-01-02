import type { ClassSectionRecord, SchoolRecord, UserRecord } from "@/lib/workspace/types";
import type { SchoolRole } from "@/lib/constants/roles";
import { DECCAN_PROFILE, LAKESIDE_PROFILE } from "./registrations";
import { ONBOARDING_ITEMS } from "@/lib/workspace/reference";

/** Fictional people and schools. Every address uses the reserved .example domain. */
const merapath = (
  id: string,
  fullName: string,
  phoneEnd: string,
  role: UserRecord["internalRoles"][number],
): UserRecord => ({
  id,
  fullName,
  email: `${fullName.replace(/^Dr\. /, "").toLowerCase().replace(/ /g, ".")}@merapath.example`,
  phone: `+91 00000 110${phoneEnd}`,
  digestEnabled: true,
  internalRoles: [role],
  memberships: [],
  isActive: true,
});

const staff = (
  id: string,
  fullName: string,
  schoolId: string,
  role: SchoolRole,
  startsOn = "2026-04-01",
): UserRecord => ({
  id,
  fullName,
  email: `${fullName.toLowerCase().replace(/ /g, ".")}@${schoolId.replace("sch-", "")}.example`,
  phone: "",
  digestEnabled: true,
  internalRoles: [],
  memberships: [{ id: `m-${id}`, schoolId, role, status: "active", startsOn, endsOn: null }],
  isActive: true,
});

export const USERS: UserRecord[] = [
  merapath("u-admin", "Ananya Kulkarni", "01", "admin"),
  merapath("u-director", "Rajeshwari Nair", "02", "programme"),
  merapath("u-ops", "Vikram Deshmukh", "03", "ops"),
  merapath("u-mentor-1", "Dr. Meera Iyer", "04", "mentor"),
  merapath("u-mentor-2", "Rohan Joshi", "05", "mentor"),

  staff("u-h-principal", "Sunita Rao", "sch-horizon", "principal"),
  staff("u-h-coord", "Arjun Malhotra", "sch-horizon", "coordinator"),
  staff("u-h-lead", "Kavita Menon", "sch-horizon", "pillar_lead"),
  staff("u-h-lead-2", "Farhan Sheikh", "sch-horizon", "pillar_lead"),
  staff("u-h-teacher", "Nikhil Verma", "sch-horizon", "teacher"),

  staff("u-s-principal", "Prakash Sharma", "sch-saraswati", "principal", "2026-04-06"),
  staff("u-s-coord", "Neha Chatterjee", "sch-saraswati", "coordinator", "2026-04-06"),
  staff("u-s-lead", "Mahesh Gupta", "sch-saraswati", "pillar_lead", "2026-04-06"),
  staff("u-s-teacher", "Ritu Saxena", "sch-saraswati", "teacher", "2026-04-06"),

  staff("u-n-principal", "Deepak Bhatia", "sch-northstar", "principal", "2026-04-10"),
  staff("u-n-coord", "Lakshmi Prasad", "sch-northstar", "coordinator", "2026-04-10"),
  staff("u-n-lead", "Imran Qureshi", "sch-northstar", "pillar_lead", "2026-04-10"),
  staff("u-n-teacher", "Divya Shetty", "sch-northstar", "teacher", "2026-04-10"),

  staff("u-l-principal", "Thomas Kurian", "sch-lakeside", "principal", "2026-11-18"),
  staff("u-l-coord", "Anjali Nambiar", "sch-lakeside", "coordinator", "2026-11-18"),
  staff("u-l-lead", "Joseph Mathew", "sch-lakeside", "pillar_lead", "2026-11-20"),
  staff("u-l-teacher", "Sneha Pillai", "sch-lakeside", "teacher", "2026-11-20"),

  staff("u-d-principal", "Harish Reddy", "sch-deccan", "principal", "2026-12-08"),
];

function onboarding(schoolId: string, completedOn: string, pending: string[] = []) {
  return ONBOARDING_ITEMS.map((item, i) => {
    const done = !pending.includes(item.key);
    return {
      id: `ob-${schoolId}-${i + 1}`,
      schoolId,
      ...item,
      status: done ? ("completed" as const) : ("pending" as const),
      ...(done
        ? {
            completedBy: item.key === "mentor_assigned" ? "Rajeshwari Nair" : "Vikram Deshmukh",
            completedAt: completedOn,
          }
        : {}),
    };
  });
}

/** Sections written as "6A": [girls, boys]. Totals are the only student data held. */
function sections(schoolId: string, rows: Record<string, [number, number]>): ClassSectionRecord[] {
  return Object.entries(rows).map(([name, [girlsCount, boysCount]]) => ({
    id: `cs-${schoolId}-${name}`,
    schoolId,
    grade: Number.parseInt(name, 10),
    section: name.replace(/\d+/, ""),
    girlsCount,
    boysCount,
  }));
}

function school(
  base: Omit<SchoolRecord, "studentCount" | "sessionLabel" | "sessionStartsOn" | "sessionEndsOn" | "clubChapters" | "pillarLeads"> & {
    leads?: Record<number, string>;
    clubs?: Array<[name: string, championId: string, day: string]>;
  },
): SchoolRecord {
  const { leads = {}, clubs = [], ...rest } = base;
  return {
    ...rest,
    sessionLabel: "2026–27",
    sessionStartsOn: "2026-04-01",
    sessionEndsOn: "2027-03-31",
    studentCount: rest.classSections.reduce((sum, c) => sum + c.girlsCount + c.boysCount, 0),
    clubChapters: clubs.map(([name, teacherChampionId, meetingDay], i) => ({
      id: `cl-${rest.id}-${i + 1}`,
      schoolId: rest.id,
      name,
      teacherChampionId,
      meetingDay,
    })),
    pillarLeads: Object.entries(leads).map(([pillar, userId]) => ({
      schoolId: rest.id,
      pillarNumber: Number(pillar),
      userId,
    })),
  };
}

export const SCHOOLS: SchoolRecord[] = [
  school({
    id: "sch-horizon",
    name: "Horizon Public School",
    board: "CBSE",
    city: "Pune",
    state: "Maharashtra",
    udiseCode: "DEMO-HPS-01",
    status: "active",
    registeredOn: "2026-04-01",
    teacherCount: 30,
    onboardingItems: onboarding("sch-horizon", "2026-04-04"),
    classSections: sections("sch-horizon", {
      "6A": [19, 21], "6B": [20, 19], "7A": [20, 20], "7B": [18, 21], "8A": [18, 22], "8B": [21, 18],
      "9A": [21, 19], "9B": [17, 20], "10A": [19, 20], "10B": [18, 19], "11A": [17, 21], "11B": [16, 18],
    }),
    leads: { 1: "u-h-lead", 3: "u-h-lead", 2: "u-h-lead-2", 4: "u-h-lead-2", 5: "u-h-coord", 6: "u-h-coord" },
    clubs: [
      ["Horizon School Innovation Council", "u-h-lead", "Wednesday"],
      ["Cyber-Safety Ambassadors", "u-h-teacher", "Friday"],
    ],
  }),
  school({
    id: "sch-saraswati",
    name: "Saraswati Vidya Mandir",
    board: "State Board",
    city: "Jaipur",
    state: "Rajasthan",
    udiseCode: "DEMO-SVM-02",
    status: "active",
    registeredOn: "2026-04-06",
    teacherCount: 24,
    onboardingItems: onboarding("sch-saraswati", "2026-04-10"),
    classSections: sections("sch-saraswati", {
      "6A": [18, 22], "7A": [19, 20], "8A": [20, 21], "8B": [18, 19], "9A": [17, 23], "10A": [19, 19],
    }),
    leads: { 1: "u-s-lead", 3: "u-s-lead", 2: "u-s-coord", 6: "u-s-coord" },
    clubs: [["Saraswati Innovation Club", "u-s-lead", "Thursday"]],
  }),
  school({
    id: "sch-northstar",
    name: "Northstar Heritage School",
    board: "CBSE",
    city: "Bengaluru",
    state: "Karnataka",
    udiseCode: "DEMO-NHS-03",
    status: "active",
    registeredOn: "2026-04-10",
    teacherCount: 35,
    onboardingItems: onboarding("sch-northstar", "2026-04-24"),
    classSections: sections("sch-northstar", {
      "7A": [21, 20], "8A": [20, 22], "8B": [19, 20], "9A": [19, 21], "9B": [18, 22], "10A": [22, 18],
    }),
    leads: { 1: "u-n-lead", 2: "u-n-lead" },
    clubs: [["Northstar Innovation Council", "u-n-lead", "Tuesday"]],
  }),
  school({
    id: "sch-lakeside",
    name: "Lakeside Model School",
    board: "ICSE",
    city: "Kochi",
    state: "Kerala",
    udiseCode: "DEMO-LMS-04",
    profile: LAKESIDE_PROFILE,
    status: "active",
    registeredOn: "2026-11-16",
    teacherCount: 22,
    onboardingItems: onboarding("sch-lakeside", "2026-12-04"),
    classSections: sections("sch-lakeside", { "6A": [17, 18], "7A": [18, 17], "8A": [16, 19], "9A": [18, 16] }),
    leads: { 1: "u-l-lead" },
  }),
  school({
    id: "sch-deccan",
    name: "Deccan Valley Academy",
    board: "ICSE",
    city: "Hyderabad",
    state: "Telangana",
    udiseCode: "DEMO-DVA-05",
    profile: DECCAN_PROFILE,
    status: "onboarding",
    registeredOn: "2026-12-07",
    teacherCount: 28,
    onboardingItems: onboarding("sch-deccan", "2026-12-14", ["agreement_signed", "coordinator_assigned", "mentor_assigned", "policy_acknowledged"]),
    classSections: sections("sch-deccan", { "6A": [16, 18], "7A": [17, 19], "8A": [18, 17] }),
  }),
];
