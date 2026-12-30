// Fills a LOCAL or TEST Supabase project with two fictional schools and one person per role.
// It refuses any project that could hold real records. See docs/decisions/0002-live-data-pattern.md.
//
//   node --env-file=.env.local scripts/seed-test-project.mjs
//
// Local Supabase works as it is. For a hosted test project, also set FTSI_TEST_PROJECT to its
// project reference. FTSI_TEST_PASSWORD sets the shared password; otherwise one is made up and printed.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const stop = (message) => {
  console.error(`Stopped: ${message}`);
  process.exit(1);
};
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!url || !key) stop("set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for the test project.");

const host = new URL(url).hostname;
const isLocal = ["127.0.0.1", "localhost"].includes(host);
if (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") stop("this is a production environment.");
if (!isLocal && host.split(".")[0] !== process.env.FTSI_TEST_PROJECT?.trim())
  stop(`${host} is not local. If it is a project for testing only, set FTSI_TEST_PROJECT to its reference and run this again.`);

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }, what) => (error ? stop(`${what}: ${error.message}`) : data);

const SCHOOLS = [
  { id: "00000000-0000-4000-8000-00000000000a", name: "Sample School Alpha", board: "CBSE", city: "Sampletown", state: "Sample State", udise_code: "SAMPLE-ALPHA" },
  { id: "00000000-0000-4000-8000-00000000000b", name: "Sample School Beta", board: "ICSE", city: "Sampletown", state: "Sample State", udise_code: "SAMPLE-BETA" },
];
const PEOPLE = [
  { login: "admin", name: "Sample Administrator", internal: "admin" },
  { login: "director", name: "Sample Director", internal: "programme" },
  { login: "ops", name: "Sample Operations", internal: "ops" },
  { login: "mentor.one", name: "Sample Mentor One", internal: "mentor" },
  { login: "mentor.two", name: "Sample Mentor Two", internal: "mentor" },
  ...["alpha", "beta"].flatMap((s, i) =>
    [["principal", "Principal"], ["coordinator", "Coordinator"], ["pillar_lead", "Pillar Lead"], ["teacher", "Teacher"]].map(([role, label]) => ({
      login: `${role.replace("_", ".")}.${s}`, name: `Sample ${label} ${s === "alpha" ? "Alpha" : "Beta"}`, role, school: SCHOOLS[i].id,
    })),
  ),
];
const email = (p) => `${p.login}@ftsi-test.example`;

// A project with any other school or person in it is not an empty test project.
const others = must(await db.from("schools").select("name").not("udise_code", "like", "SAMPLE-%").limit(1), "reading schools");
const strangers = must(await db.from("profiles").select("id").not("email", "like", "%@ftsi-test.example").limit(1), "reading people");
if (!isLocal && (others.length || strangers.length)) stop("this project already holds schools or people that are not samples.");

const password = process.env.FTSI_TEST_PASSWORD?.trim() || randomBytes(12).toString("base64url");
const accounts = new Map();
for (let page = 1; ; page += 1) {
  const { users } = must(await db.auth.admin.listUsers({ page, perPage: 1000 }), "reading accounts");
  users.forEach((u) => accounts.set(u.email, u.id));
  if (users.length < 1000) break;
}

const year = Number(new Date().toISOString().slice(0, 4)) - (new Date().getUTCMonth() < 3 ? 1 : 0);
const items = [
  ["agreement_signed", "Signed school programme agreement on file", true],
  ["principal_assigned", "Principal invited and active", true],
  ["coordinator_assigned", "FTSI Coordinator appointed and active", true],
  ["session_opened", "Active academic session configured with aggregate counts", true],
  ["classes_added", "Class sections entered (aggregate boys/girls counts)", true],
  ["mentor_assigned", "FTSI Mentor assignment approved by Programme Director", true],
  ["launch_date_set", "Programme launch date agreed with school leadership", true],
  ["policy_acknowledged", "Counts-and-links student privacy policy acknowledged", false],
];
const once = { ignoreDuplicates: true };
must(await db.from("schools").upsert(SCHOOLS.map((s) => ({ ...s, status: "onboarding" })), { onConflict: "id", ...once }), "adding schools");
must(await db.from("onboarding_items").upsert(SCHOOLS.flatMap((s) => items.map(([k, label, is_mandatory]) => ({ school_id: s.id, key: k, label, is_mandatory }))), { onConflict: "school_id,key", ...once }), "adding setup items");
must(
  await db.from("academic_sessions").upsert(
    SCHOOLS.map((s) => ({ school_id: s.id, label: `${year}–${String(year + 1).slice(2)}`, starts_on: `${year}-04-01`, ends_on: `${year + 1}-03-31`, status: "active", teacher_count: 20 })),
    { onConflict: "school_id,label", ...once },
  ),
  "adding sessions",
);

for (const p of PEOPLE) {
  let id = accounts.get(email(p));
  if (id) must(await db.auth.admin.updateUserById(id, { password }), `updating ${p.login}`);
  else id = must(await db.auth.admin.createUser({ email: email(p), password, email_confirm: true }), `adding ${p.login}`).user.id;
  must(await db.from("profiles").upsert({ id, full_name: p.name, email: email(p) }), `adding the profile of ${p.login}`);
  const [table, row] = p.internal ? ["internal_roles", { user_id: id, role: p.internal }] : ["school_memberships", { user_id: id, role: p.role, school_id: p.school }];
  const has = must(await db.from(table).select("id").match(row).limit(1), `reading the role of ${p.login}`);
  if (!has.length) must(await db.from(table).insert(row), `adding the role of ${p.login}`);
}

console.log(`Ready. ${SCHOOLS.length} fictional schools and ${PEOPLE.length} people are in ${host}.`);
console.log(`Password for every account: ${process.env.FTSI_TEST_PASSWORD ? "the one in FTSI_TEST_PASSWORD" : password}`);
PEOPLE.forEach((p) => console.log(`  ${email(p)}  ${p.name}`));
console.log("Merapath accounts are asked to set up an authenticator app the first time they sign in.");
