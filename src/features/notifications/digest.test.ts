import { describe, expect, it } from "vitest";
import { digestEmail, sendDigests, type Digest } from "./digest";

const digest = (email: string): Digest => ({ email, ids: [`${email}-1`], items: [{ title: "Report due tomorrow: Safe passwords", path: "/school/s/activities/a" }] });

describe("daily summary email", () => {
  it("carries only the item name and a link", () => {
    const { text, subject } = digestEmail(digest("a@example.com"), "https://app.example/");
    expect(subject).toBe("Your FTSI items for today");
    expect(text).toBe("Report due tomorrow: Safe passwords\nhttps://app.example/school/s/activities/a\n\nChange this email: https://app.example/profile");
  });
  it("never links outside the app", () => {
    expect(digestEmail({ ...digest("a@example.com"), items: [{ title: "x", path: "https://evil.example" }] }, "https://app.example").text).not.toContain("evil");
  });
  it("gives a failed email back and does not loop on it", async () => {
    const released: string[] = [];
    let batches = 0;
    const result = await sendDigests({
      claim: async () => (batches++ ? [digest("again")] : [digest("a"), digest("b")]),
      release: async (ids) => void released.push(...ids),
      send: async (m) => ({ ok: m.to !== "b" }),
      mayContinue: () => true,
    }, "https://app.example");
    expect(result).toEqual({ sent: 1, failed: 1 });
    expect(released).toEqual(["b-1"]);
    expect(batches).toBe(1);
  });
  it("stops when time runs out and gives the rest back", async () => {
    const released: string[] = [];
    let checks = 0;
    const result = await sendDigests({ claim: async () => [digest("a"), digest("b")], release: async (ids) => void released.push(...ids), send: async () => ({ ok: true }), mayContinue: () => checks++ < 2 }, "https://app.example");
    expect(result).toEqual({ sent: 1, failed: 1 });
    expect(released).toEqual(["b-1"]);
  });
});
