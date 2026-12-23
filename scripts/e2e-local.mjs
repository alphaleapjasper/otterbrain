// End-to-end checks against the local Supabase and the real AI (uses a little of your AI credit).
// The two journeys are independent, so they run at the same time.
//   node --env-file=.env.local scripts/e2e-local.mjs [outDir]
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const run = (name) => new Promise((done) => spawn(process.execPath, [path.join(here, "e2e", `${name}.mjs`), ...process.argv.slice(2)], { stdio: "inherit", env: process.env }).on("exit", done));
const codes = await Promise.all(["lesson", "tutor-paper"].map(run));
process.exit(codes.some(Boolean) ? 1 : 0);
