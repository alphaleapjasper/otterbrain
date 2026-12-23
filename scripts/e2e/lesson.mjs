/** Onboarding, a real lesson with one miss, asking Kaki, progress on a second device, second catch, account deletion. */
import { mkdir } from "node:fs/promises";
import { BASE, admin, checker, newStudent } from "./session.mjs";

const OUT = process.argv[2] || "/tmp/kaki-e2e"; await mkdir(OUT, { recursive: true });
const t = checker("lesson"); const s = await newStudent("lesson", { width: 390, height: 844 }); const { page } = s;
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
const rows = async (table, cols = "*") => (await admin.from(table).select(cols).eq("user_id", s.id)).data ?? [];

try {
  await page.goto(`${BASE}/learn`); await page.waitForURL(/\/welcome/, { timeout: 30000 });
  t.ok("new students are welcomed first", true);
  await page.getByRole("button", { name: "Let’s go" }).click(); await page.getByRole("button", { name: "P6" }).click(); await page.getByRole("button", { name: /Maths/ }).click(); await page.getByRole("button", { name: /Steady/ }).click();
  await page.waitForURL(/\/learn\/lesson/); const asked = Date.now();
  const field = page.locator('[role=radio], input[placeholder="Type your answer"]').first();
  await field.waitFor({ timeout: 110000 }); t.ok("first lesson opens", true, `${((Date.now() - asked) / 1000).toFixed(1)}s to the first question`);

  const quiz = (await rows("quizzes", "id, total"))[0]; const key = (await admin.from("quiz_keys").select("questions").eq("quiz_id", quiz.id).single()).data.questions;
  t.ok("a lesson has six questions", quiz.total === 6, String(quiz.total));
  t.ok("questions come with hints", key.filter((q) => q.hint).length >= 4, `${key.filter((q) => q.hint).length} of ${key.length}`);

  const fill = async (q, off) => {
    if (q.kind === "mcq") await page.getByRole("radio").nth((q.answerIndex + off) % q.options.length).click();
    else await page.getByPlaceholder("Type your answer").fill(off ? `0.12${off}` : q.answers[0].replace(/\$/g, ""));
    await page.getByRole("button", { name: "Check" }).click();
  };
  const next = async () => { await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(450); };
  const right = async (q) => { await fill(q, 0); await page.getByRole("button", { name: "Continue" }).waitFor({ timeout: 15000 }); };
  if (key[0].hint) { await page.getByRole("button", { name: "Give me a hint" }).click(); await page.waitForTimeout(500); await shot("1-hint"); }
  await fill(key[0], 1); await page.getByText(/Try once more/).waitFor(); await page.waitForTimeout(500); await shot("2-second-go");
  t.ok("a first miss gives a hint, not the answer", (await page.getByText(/^Answer:/).count()) === 0 && (await page.getByLabel("Right answer").count()) === 0);
  await page.getByRole("button", { name: "Leave lesson" }).click(); await page.getByRole("dialog", { name: "Leave this lesson?" }).waitFor(); await page.getByRole("button", { name: "Keep going" }).click(); await page.waitForTimeout(400); t.ok("leaving asks first", true);
  await fill(key[0], 2); await page.getByRole("button", { name: "Continue" }).waitFor(); await page.waitForTimeout(600); await shot("2-missed");
  await page.getByRole("button", { name: "Ask Kaki why" }).click(); const dialog = page.getByRole("dialog"); await dialog.waitFor();
  await dialog.getByRole("list", { name: "Quick replies" }).waitFor({ timeout: 60000 }); const reply = await dialog.getByRole("list", { name: "Conversation" }).innerText(); await shot("3-ask-kaki");
  t.ok("Kaki answers inside the lesson", reply.length > 40, reply.replace(/\s+/g, " ").slice(0, 110)); await dialog.getByRole("button", { name: "Close" }).click(); await dialog.waitFor({ state: "hidden" });
  await next(); await fill(key[1], 1); await page.getByText(/Try once more/).waitFor(); await right(key[1]); t.ok("fixing it on the second go counts", await page.getByText("Got it!").isVisible()); await next();
  for (const q of key.slice(2)) { await right(q); await next(); }
  await page.getByText("One question to try again").waitFor(); await page.getByRole("button", { name: "Let’s go" }).click(); await page.waitForTimeout(450); await right(key[0]); await next();
  await page.getByRole("heading", { name: "Lesson done!" }).waitFor(); await page.waitForTimeout(1700); await shot("4-done");
  t.ok("the miss is promised back", await page.getByText("2 questions got away.").isVisible());
  for (let i = 0; i < 6 && !/\/learn$/.test(page.url()); i++) { await page.getByRole("button", { name: "Continue" }).click(); await page.waitForTimeout(900); if (i === 0) await shot("5-celebrate"); }
  await page.waitForURL(/\/learn$/); await page.getByRole("button", { name: "Whole numbers lesson 1: done" }).waitFor(); t.ok("the first stone is done", true);

  await page.waitForTimeout(2600); const saved = (await rows("game_states", "state"))[0]?.state; t.ok("progress is saved to the account", saved?.xp > 0 && saved?.path?.["maths:whole-numbers"] === 1, `${saved?.xp} XP`);
  const other = await (await s.open()).newPage(); const seen = []; other.on("framenavigated", (f) => seen.push(f.url())); await other.goto(`${BASE}/learn`); await other.getByRole("button", { name: "Whole numbers lesson 1: done" }).waitFor({ timeout: 20000 }); t.ok("a second device shows the same progress, without onboarding", !seen.some((u) => u.includes("/welcome"))); await other.context().close();

  const missed = await rows("review_items"); t.ok("both missed questions are waiting", missed.length === 2 && missed.every((m) => m.box === 0), missed[0]?.due_on);
  await admin.from("review_items").update({ due_on: "2020-01-01" }).eq("user_id", s.id); await page.goto(`${BASE}/learn`);
  await page.getByRole("button", { name: "2 missed questions to catch" }).click(); await page.waitForURL(/\/review/); 
  for (let i = 0; i < 2; i++) { await field.waitFor(); const text = await page.locator("main").innerText(); const q = missed.find((m) => text.replace(/\s+/g, "").includes(m.question.prompt.replace(/\$[^$]*\$|\s+/g, "").slice(0, 18)))?.question ?? missed[i].question; await right(q); await page.waitForTimeout(500); if (!i) await shot("6-caught"); await next(); }
   await page.getByRole("heading", { name: "Caught them all!" }).waitFor(); await page.waitForTimeout(1200); await shot("7-review-done");
  t.ok("a caught question moves along", (await rows("review_items")).every((r) => r.box === 1));

  await page.goto(`${BASE}/report`); await page.getByRole("heading", { name: /6 questions over 1 day/ }).waitFor(); await shot("8-report"); t.ok("the parent report counts the week", true);
  await page.goto(`${BASE}/settings`); await page.getByRole("button", { name: "Delete account" }).click(); await page.getByRole("dialog").getByRole("textbox").fill(s.email); await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click(); await page.waitForURL(`${BASE}/`, { timeout: 20000 });
  t.ok("deleting the account removes everything", (await admin.auth.admin.getUserById(s.id)).data.user === null && (await rows("quizzes")).length === 0);
} catch (e) { await shot("lesson-failed"); t.ok("finished", false, String(e).slice(0, 400)); await admin.auth.admin.deleteUser(s.id); }
if (s.errors.length) t.ok("no page errors", false, JSON.stringify([...new Set(s.errors)].slice(0, 4)));
await s.close(); process.exit(t.failed ? 1 : 0);
