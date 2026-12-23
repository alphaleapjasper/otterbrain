/** Throwaway students for end-to-end checks against the local Supabase only. */
import { chromium } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export const BASE = process.env.BASE_URL || "http://localhost:3210";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL_)) throw new Error("These checks only run against a local Supabase.");
export const admin = createClient(URL_, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

/** Makes a new student and a browser signed in as them. */
export async function newStudent(label, viewport = { width: 1280, height: 900 }) {
  const email = `e2e-${label}-${Date.now()}@kaki.test`;
  const made = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (made.error) throw made.error;
  const cookies = await signIn(email);
  const browser = await chromium.launch();
  const open = async () => {
    const ctx = await browser.newContext({ viewport });
    await ctx.addCookies(cookies);
    return ctx;
  };
  const page = await (await open()).newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  return { id: made.data.user.id, email, page, errors, open, close: () => browser.close() };
}

async function signIn(email) {
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  let jar = [];
  const client = createServerClient(URL_, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [], setAll: (c) => void (jar = c) } });
  const { error } = await client.auth.verifyOtp({ type: "magiclink", token_hash: link.data.properties.hashed_token });
  if (error) throw error;
  await new Promise((r) => setTimeout(r, 50));
  return jar.map(({ name, value }) => ({ name, value, url: BASE }));
}

export function checker(label) {
  let failed = 0;
  const t0 = Date.now();
  return {
    ok(name, pass, detail = "") {
      if (!pass) failed++;
      console.log(`${pass ? "✓" : "✗"} [${label} ${((Date.now() - t0) / 1000).toFixed(1)}s] ${name}${detail ? `: ${detail}` : ""}`);
    },
    get failed() {
      return failed;
    },
  };
}
