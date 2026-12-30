import { describe, expect, it } from "vitest";
import { execute, type CommandInput, type CommandName } from "./engine";
import { createInitialDemoState } from "./seed";
import { openQuestions, reviewQueue } from "@/lib/workspace/selectors";
import type { ActingAs, WorkspaceState } from "@/lib/workspace/types";

const H = "sch-horizon";
const as = {
  coordinator: { userId: "u-h-coord", role: "coordinator", schoolId: H },
  teacher: { userId: "u-h-teacher", role: "teacher", schoolId: H },
  mentor: { userId: "u-mentor-1", role: "mentor", schoolId: null },
  otherMentor: { userId: "u-mentor-2", role: "mentor", schoolId: null },
} satisfies Record<string, ActingAs>;

function demo() {
  let state: WorkspaceState = createInitialDemoState();
  return {
    get state() { return state; },
    do<K extends CommandName>(session: ActingAs, name: K, input: CommandInput<K>) {
      const result = execute({ ...state, session }, name, input);
      if (result.outcome.ok) state = result.state;
      return result.outcome;
    },
  };
}

describe("review queue", () => {
  it("mixes reports and evidence, oldest first, from assigned schools only", () => {
    const { state } = demo();
    const queue = reviewQueue(state, as.mentor);
    expect(new Set(queue.map((q) => q.kind))).toEqual(new Set(["report", "evidence"]));
    expect(queue.map((q) => q.at)).toEqual(queue.map((q) => q.at).sort());
    expect(queue.some((q) => q.schoolId === "sch-saraswati")).toBe(false);
  });
});

describe("broken evidence link", () => {
  it("lets the school replace an accepted record once the link is reported", () => {
    const d = demo();
    const item = d.state.evidenceItems.find((e) => e.schoolId === H && e.status === "accepted" && e.url)!;
    const fix = { id: item.id, schoolId: H, requirementId: item.requirementId, evidenceOn: item.evidenceOn, storage: "link" as const, url: "https://drive.example/new", hasStudentMedia: false, consentConfirmed: false };
    expect(d.do(as.coordinator, "saveEvidence", fix).ok).toBe(false);
    expect(d.do(as.otherMentor, "reportBrokenLink", { id: item.id }).ok).toBe(false);
    expect(d.do(as.mentor, "reportBrokenLink", { id: item.id }).ok).toBe(true);
    expect(d.do(as.mentor, "reportBrokenLink", { id: item.id }).ok).toBe(false);
    expect(d.do(as.coordinator, "saveEvidence", fix).ok).toBe(true);
    expect(d.state.evidenceItems.find((e) => e.id === item.id)).not.toHaveProperty("linkBrokenAt");
    expect(d.state.evidenceItems.find((e) => e.id === item.id)?.status).toBe("added");
  });
});

describe("help needed", () => {
  it("is asked by the Coordinator and answered by the school's own mentor", () => {
    const d = demo();
    const about = { schoolId: H, pillarNumber: 3 };
    expect(d.do(as.mentor, "writeHelp", { ...about, text: "Do you need help?" }).ok).toBe(false);
    expect(d.do(as.teacher, "writeHelp", { ...about, text: "We need more kits." }).ok).toBe(false);
    expect(d.do(as.coordinator, "writeHelp", { ...about, text: "Call 98765 43210 please" }).ok).toBe(false);
    expect(d.do(as.coordinator, "writeHelp", { ...about, text: "We need two more kits." }).ok).toBe(true);
    expect(openQuestions(d.state, H).some((q) => q.pillarNumber === 3)).toBe(true);
    expect(d.do(as.otherMentor, "writeHelp", { ...about, text: "I will bring them." }).ok).toBe(false);
    expect(d.do(as.mentor, "writeHelp", { ...about, text: "I will bring them." }).ok).toBe(true);
    expect(openQuestions(d.state, H).some((q) => q.pillarNumber === 3)).toBe(false);
  });
});
