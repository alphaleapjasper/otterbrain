/** The tutor answers a real question; a paper with handwriting is marked and banded. */
import { mkdir } from "node:fs/promises";
import { BASE, admin, checker, newStudent } from "./session.mjs";

const OUT = process.argv[2] || "/tmp/kaki-e2e"; await mkdir(OUT, { recursive: true });
const t = checker("paper"); const s = await newStudent("paper"); const { page } = s; const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });

try {
  await page.goto(`${BASE}/tutor`); const box = page.getByRole("textbox", { name: "Your question" }); await box.fill("Check my working: 10% of 240 is 32"); await box.press("Enter");
  await page.getByRole("list", { name: "Quick replies" }).waitFor({ timeout: 60000 }); await page.waitForTimeout(400); await shot("t1-tutor");
  t.ok("the tutor replies", (await page.getByRole("list", { name: "Conversation" }).innerText()).length > 60);

  await page.goto(`${BASE}/papers/sample-p6-maths-sa2-mangrove`); const el = page.locator("#page-0"); await el.waitFor(); await page.waitForTimeout(800); const b = await el.boundingBox();
  // A "3" inside question 2's brackets.
  const x0 = b.x + b.width * 0.84, y0 = b.y + b.height * 0.52, k = b.width * 0.008; const three = [[0, 0], [1, -0.6], [2, 0], [1.2, 1], [2, 2], [1, 2.6], [0, 2]];
  await page.mouse.move(x0, y0); await page.mouse.down(); for (const [dx, dy] of three) await page.mouse.move(x0 + dx * k, y0 + dy * k, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(700); await shot("t2-ink");
  await page.waitForTimeout(600); await page.reload(); await page.locator("#page-0").waitFor(); await page.waitForTimeout(700); t.ok("ink survives a reload", await page.getByLabel("1 of 23 questions written on").count() > 0);
  await page.getByRole("button", { name: "Hand in", exact: true }).click(); await page.getByRole("button", { name: "Mark my paper" }).click(); await page.waitForURL(/papers\/results/);
  for (let i = 0; i < 90; i++) { await page.waitForTimeout(700); const c = page.getByRole("button", { name: "Continue" }); if (await c.count()) { await c.click(); continue; } if (await page.getByRole("heading", { name: "Your answers" }).count()) break; }
  await page.waitForTimeout(1800); await shot("t3-results"); t.ok("a mostly blank paper gets no band", await page.getByText("You tried 1 of 23 questions.").isVisible());
  await page.getByRole("tab", { name: /All/ }).click(); await page.getByRole("button", { name: /^Question 2:/ }).click(); await page.getByRole("dialog").waitFor(); await page.waitForTimeout(600); await shot("t4-q2");
  const q2 = (await page.getByRole("dialog").innerText()).replace(/\s+/g, " "); t.ok("handwriting is read and marked right", /Correct/.test(q2), q2.slice(0, 120));
  const saved = (await admin.from("paper_attempts").select("id").eq("user_id", s.id).single()).data; const other = await (await s.open()).newPage(); await other.goto(`${BASE}/progress`); await other.locator(`a[href*="${saved.id}"]`).click(); await other.getByText("The handwriting stays on the device").waitFor({ timeout: 15000 }); await other.waitForTimeout(900); await other.screenshot({ path: `${OUT}/t5-other-device.png` }); t.ok("a marked paper opens on another device", true);
} catch (e) { await shot("paper-failed"); t.ok("finished", false, String(e).slice(0, 400)); }
if (s.errors.length) t.ok("no page errors", false, JSON.stringify([...new Set(s.errors)].slice(0, 4)));
await admin.auth.admin.deleteUser(s.id); await s.close(); process.exit(t.failed ? 1 : 0);
