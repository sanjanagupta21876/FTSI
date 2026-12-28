// Runs the app with sample data only. Supabase settings are blanked for this process.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const env = { ...process.env, NEXT_PUBLIC_DEMO_MODE: "true", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "" };
const run = (...args) => new Promise((done) => spawn(process.execPath, [next, ...args], { stdio: "inherit", env }).on("exit", (code) => done(code ?? 1)));

const failed = await run("build");
process.exit(failed || (await run("start", "-p", process.env.PORT ?? "3000")));
