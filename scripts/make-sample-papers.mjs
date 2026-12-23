// Renders Kaki's original sample papers to page images and writes their manifests.
// Usage: node scripts/make-sample-papers.mjs
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { COMING_SOON, SAMPLE_PAPERS } from "./sample-papers/data.mjs";

const ROOT = path.join(process.cwd(), "content", "papers");
const W = 1240; // A4 at 150 dpi
const H = 1754;

const esc = (s) => s; // Sample text is ours and may contain simple <b>/<u>/<br> markup.

function pageHtml(paper, page, index, count) {
  const cover =
    index === 0
      ? `<header>
          <p class="school">${paper.school} School</p>
          <h1>${paper.title}</h1>
          <p class="exam">${paper.exam} ${paper.year} · Sample paper · ${paper.minutes} minutes</p>
          <div class="lines"><span>Name: ____________________________</span><span>Class: P${paper.level} ( &nbsp;&nbsp; )</span></div>
          <ol class="instructions">${paper.instructions.map((i) => `<li>${i}</li>`).join("")}</ol>
        </header>`
      : "";
  const qs = page.questions
    .map((q) => {
      const body =
        q.kind === "mcq"
          ? `<ol class="opts">${q.options.map((o, i) => `<li><span>(${i + 1})</span> ${esc(o)}</li>`).join("")}</ol>
             <p class="bracket">( &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; )</p>`
          : q.kind === "short"
            ? `<div class="space" style="height:120px"></div><p class="ans">Ans: ______________________</p>`
            : `<div class="space" style="height:${q.space}px"></div><p class="ans">Ans: ______________________</p>`;
      return `<section class="q" data-n="${q.n}">
        <div class="row"><span class="n">${/^\d+$/.test(q.n) || /a$/.test(q.n) ? q.n.replace(/[a-z]$/, "") + "." : ""}</span>
          <div class="txt"><p>${esc(q.text)}</p>${body}</div>
          <span class="marks">[${q.marks}]</span></div>
      </section>`;
    })
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { width: ${W}px; height: ${H}px; background: #fff; color: #111; font: 27px/1.45 "Times New Roman", Georgia, serif; padding: 90px 110px; position: relative; }
    header { text-align: center; margin-bottom: 36px; }
    .school { font-size: 30px; letter-spacing: 1px; }
    h1 { font-size: 40px; margin: 6px 0; }
    .exam { font-size: 26px; color: #333; }
    .lines { display: flex; justify-content: space-between; margin: 34px 0 20px; text-align: left; }
    .instructions { text-align: left; font-size: 24px; padding-left: 30px; }
    .instructions li { margin: 4px 0; }
    h2 { font-size: 30px; text-decoration: underline; margin: 10px 0 24px; }
    .q { padding: 14px 0 22px; }
    .row { display: grid; grid-template-columns: 56px 1fr 60px; gap: 8px; }
    .n { font-weight: bold; }
    .marks { text-align: right; font-size: 22px; color: #333; }
    .opts { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 40px; margin-top: 12px; }
    .opts span { display: inline-block; width: 44px; }
    .bracket { text-align: right; margin-top: 6px; }
    .ans { text-align: right; margin-top: 8px; }
    footer { position: absolute; bottom: 50px; left: 0; right: 0; text-align: center; font-size: 22px; color: #444; }
  </style></head><body>
    ${cover}
    ${page.heading ? `<h2>${page.heading}</h2>` : ""}
    ${qs}
    <footer>Page ${index + 1} of ${count}</footer>
  </body></html>`;
}

const round = (v) => Math.round(v * 10000) / 10000;

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const index = [];

for (const paper of SAMPLE_PAPERS) {
  const dir = path.join(ROOT, paper.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(path.join(dir, "pages"), { recursive: true });
  const questions = [];
  const pages = [];
  for (let i = 0; i < paper.pages.length; i++) {
    await page.setContent(pageHtml(paper, paper.pages[i], i, paper.pages.length));
    const boxes = await page.$$eval(".q", (els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { n: el.getAttribute("data-n"), x: r.left, y: r.top, w: r.width, h: r.height };
      }),
    );
    for (const q of paper.pages[i].questions) {
      const b = boxes.find((x) => x.n === q.n);
      const pad = 16;
      const x = Math.max(0, b.x - pad);
      const y = Math.max(0, b.y - pad);
      questions.push({
        n: q.n,
        page: i,
        box: [round(x / W), round(y / H), round(Math.min(W - x, b.w + pad * 2) / W), round(Math.min(H - y, b.h + pad * 2) / H)],
        kind: q.kind,
        marks: q.marks,
        ...(q.kind === "mcq" ? { options: q.options.length } : {}),
        answer: q.answer,
        working: q.working,
      });
    }
    const png = path.join(dir, "pages", `${String(i + 1).padStart(3, "0")}.png`);
    await page.screenshot({ path: png });
    const webp = png.replace(/\.png$/, ".webp");
    execFileSync("magick", [png, "-quality", "82", webp]);
    await rm(png);
    pages.push({ src: `pages/${path.basename(webp)}`, width: W, height: H });
  }
  const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
  const meta = {
    id: paper.id, school: paper.school, exam: paper.exam, year: paper.year, level: paper.level,
    subject: paper.subject, minutes: paper.minutes, totalMarks, available: true, sample: true,
  };
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify({ ...meta, pages, sections: paper.sections, questions }, null, 2));
  index.push(meta);
  console.log(`${paper.id}: ${pages.length} pages, ${questions.length} questions, ${totalMarks} marks`);
}

await writeFile(path.join(ROOT, "index.json"), JSON.stringify([...index, ...COMING_SOON], null, 2));
await browser.close();
