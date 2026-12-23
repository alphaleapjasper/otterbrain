// Screenshots of any page at any size, several at a time. Never touches saved progress.
//   node scripts/shots.mjs <outDir> phone,desktop light,dark learn=/learn "home=/#full" ...
// Sizes: small, phone, tablet, desktop, wide. Add #full for the whole page.
// STATE=new starts a fresh student, SUBJECT=science picks a river, SIGNED_OUT=1 skips the local test sign-in.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const [out, sizes, schemes, ...routes] = process.argv.slice(2);
const SIZES = { small: { width: 360, height: 640 }, phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 }, wide: { width: 1920, height: 1080 } };
const base = process.env.BASE ?? "http://localhost:3210", LIMIT = Number(process.env.JOBS ?? 4), settle = Number(process.env.WAIT ?? 1500);
const NEW = { version: 1, savedAt: 1, onboarded: true, grade: "P6", subject: "maths", dailyGoal: 50, nickname: "", leaderboard: true, xp: 0, shells: 0, today: { day: null, xp: 0, tutorBonus: false }, week: { key: null, xp: 0, tier: 0 }, streak: { count: 0, lastDay: null, freezes: 0 }, bestStreak: 0, lastActiveDay: null, lessonsDone: 0, perfectLessons: 0, questionsAnswered: 0, photoQuestions: 0, championDay: false, comeback: false, papersDone: 0, bestPaperPercent: 0, fishCaught: 0, path: {}, badges: [], owned: [], outfit: "none" };
const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const MID = { ...NEW, xp: 640, shells: 85, today: { day, xp: 35, tutorBonus: true }, streak: { count: 5, lastDay: new Date(Date.now() + 8 * 3600e3 - 864e5).toISOString().slice(0, 10), freezes: 1 }, bestStreak: 5, lessonsDone: 14, perfectLessons: 3, questionsAnswered: 96, path: { "maths:whole-numbers": 5, "maths:fractions": 2, "science:diversity": 1 }, badges: ["first-splash", "busy-paws", "clean-catch", "warming-up", "unit-champ"], owned: ["cap"], outfit: process.env.OUTFIT ?? "cap" };
const state = process.env.STATE === "new" ? NEW : process.env.STATE === "none" ? null : { ...MID, subject: process.env.SUBJECT ?? "maths" };
await mkdir(out, { recursive: true });
const jobs = sizes.split(",").flatMap((name) => schemes.split(",").flatMap((scheme) => routes.map((r) => ({ name, scheme, r }))));
const browser = await chromium.launch(); const t0 = Date.now();
let storageState;
if (!process.env.SIGNED_OUT) { const c = await browser.newContext(); const p = await c.newPage(); await p.goto(base + "/auth/dev?next=/resources", { waitUntil: "domcontentloaded", timeout: 60000 }); storageState = await c.storageState(); await c.close(); }
async function run({ name, scheme, r }) {
  const i = r.indexOf("="); const slug = r.slice(0, i); let path = r.slice(i + 1); const full = path.endsWith("#full"); if (full) path = path.slice(0, -5);
  const ctx = await browser.newContext({ viewport: SIZES[name], colorScheme: scheme, deviceScaleFactor: 1, storageState, hasTouch: name !== "desktop" && name !== "wide" });
  await ctx.addInitScript((g) => { try { if (g && !sessionStorage.getItem("seeded")) { localStorage.setItem("kaki-game", g); sessionStorage.setItem("seeded", "1"); } } catch {} }, state && JSON.stringify(state));
  // Screenshots never touch the test student's saved progress.
  if (!process.env.LIVE) await ctx.route("**/api/game", (x) => x.fulfill({ status: 503, contentType: "application/json", body: '{"success":false,"error":"off"}' }));
  if (!process.env.LIVE) await ctx.route("**/api/quiz/warm", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"success":true,"data":{"ready":true}}' }));
  const page = await ctx.newPage(); const errors = [];
  page.on("response", (r) => r.status() >= 400 && !/api\/game/.test(r.url()) && errors.push(`${r.status()} ${r.url()}`)); page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/503/.test(m.text()) && errors.push(m.text().slice(0, 500)));
  await page.goto(base + path, { waitUntil: "load", timeout: 45000 }).catch((e) => errors.push(String(e)));
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await page.waitForTimeout(settle);
  if (full) { const h = await page.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < h; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(60); } await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400); }
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (over > 0) errors.push(`horizontal overflow ${over}px`);
  await page.screenshot({ path: `${out}/${name}-${scheme}-${slug}.png`, fullPage: full });
  if (errors.length) console.log(name, scheme, slug, "ERRORS:", [...new Set(errors)].slice(0, 3));
  await ctx.close();
}
let next = 0; await Promise.all(Array.from({ length: LIMIT }, async () => { while (next < jobs.length) await run(jobs[next++]); }));
await browser.close(); console.log(`${jobs.length} shots, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
