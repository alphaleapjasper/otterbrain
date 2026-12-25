// The main student journey in demo mode: no Docker, no sign-in, no AI credit.
//   node .claude/skills/verify/journey.mjs <outDir>          (BASE=http://localhost:3211 by default)
// Prints one ✓ or ✗ line per check and exits 1 if any check fails.
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const OUT = process.argv[2] ?? "/tmp/otterbrain-verify";
const BASE = process.env.BASE ?? "http://localhost:3211";
const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };
// Answers to the sample quiz in lib/quiz/mock.ts, matched by words in the question.
const ANSWERS = [
  { match: /largest/, option: 3 },
  { match: /ribbon/, option: 0 },
  { match: /stickers/, text: "18" },
  { match: /improper/, text: "9/4" },
  { match: /What is/, option: 1 },
];

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
let failed = 0;

async function journey(size) {
  const check = (name, pass, detail = "") => {
    if (!pass) failed += 1;
    console.log(`${pass ? "✓" : "✗"} [${size}] ${name}${detail ? `: ${detail}` : ""}`);
  };
  const context = await browser.newContext({ viewport: SIZES[size] });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const shot = (name) => page.screenshot({ path: `${OUT}/${size}-${name}.png` });
  const button = (name) => page.getByRole("button", { name });

  async function answer(wrong = false) {
    await page.locator('[role=radio], input[placeholder="Type your answer"]').first().waitFor();
    const text = await page.locator("body").innerText();
    const known = ANSWERS.find((a) => a.match.test(text));
    if (!known) throw new Error(`No sample answer for: ${text.slice(0, 120)}`);
    if (known.text) await page.getByPlaceholder("Type your answer").fill(wrong ? "0.121" : known.text);
    else await page.getByRole("radio").nth((known.option + (wrong ? 1 : 0)) % 4).click();
    await button("Check").click();
  }

  try {
    await page.goto(`${BASE}/learn`);
    await page.waitForURL(/\/welcome/);
    check("a new student is welcomed first", true);
    await button("Let’s go").click();
    await button("P6").click();
    await button(/Maths/).click();
    await button(/Steady/).click();
    await page.waitForURL(/\/learn\/lesson/);

    await answer(true);
    await page.getByText(/Try once more/).waitFor();
    check("a first miss gives a hint, not the answer", (await page.getByText(/^Answer:/).count()) === 0);
    await shot("1-second-go");

    let answered = 0;
    const done = page.getByRole("heading", { name: "Lesson done!" });
    while (answered < 10 && !(await done.isVisible())) {
      await answer();
      await button("Continue").waitFor();
      answered += 1;
      await button("Continue").click();
      await page.waitForTimeout(700);
      if (await button("Let’s go").isVisible()) await button("Let’s go").click();
    }
    await done.waitFor();
    await page.waitForTimeout(1200);
    check("a lesson can be finished", true, `${answered} answers`);
    await shot("2-lesson-done");

    await page.goto(`${BASE}/papers`);
    const paper = page.getByRole("link", { name: /Mangrove/ }).or(page.getByRole("button", { name: /Mangrove/ })).first();
    await paper.waitFor();
    await shot("3-papers");
    await paper.click();
    await page.waitForURL(/\/papers\/./);
    await page.waitForLoadState("networkidle");
    check("a paper opens", true, new URL(page.url()).pathname);
    await shot("4-paper");
  } catch (e) {
    await shot("failed");
    check("journey finished", false, String(e).slice(0, 300));
  }
  check("no page errors", errors.length === 0, [...new Set(errors)].slice(0, 4).join(" | "));
  await context.close();
}

await Promise.all(Object.keys(SIZES).map(journey));
await browser.close();
console.log(failed ? `${failed} failed` : "all passed", `· screenshots in ${OUT}`);
process.exit(failed ? 1 : 0);
