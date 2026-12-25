// Turns a paper PDF into page images + a manifest that Kaki can mark against.
//
//   node scripts/ingest-paper.mjs <file.pdf> --school "Name Primary" --year 2024 --level 6 \
//        --subject maths --exam Prelim [--minutes 60] [--total 100] [--id custom-id] [--concurrency 6] [--dry]
//
// Needs: pdftoppm (poppler), magick (ImageMagick), AI_API_KEY in the environment.
// The AI (DeepSeek V4.1 Flash on OpenRouter by default) finds each question's box, kind and marks, and reads the answer-key pages at the back.
// The answer pages are left out of the student's pages. Always check the result at
// /papers/dev/<id> (dev server) before publishing: AI boxes and answers can be wrong.
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod/v4";
import { tidyBoxes } from "../lib/papers/boxes.ts";
import { isPartOf } from "../lib/papers/numbering.ts";

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    school: { type: "string" },
    year: { type: "string" },
    level: { type: "string" },
    subject: { type: "string" },
    exam: { type: "string" },
    minutes: { type: "string" },
    id: { type: "string" },
    concurrency: { type: "string" },
    reuse: { type: "boolean", default: false },
    total: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const pdf = positionals[0];
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!pdf) fail("Usage: node scripts/ingest-paper.mjs <file.pdf> --school ... --year ... --level ... --subject ... --exam ...");
for (const k of ["school", "year", "level", "subject", "exam"]) if (!opt[k]) fail(`Missing --${k}`);
if (!["maths", "science", "english"].includes(opt.subject)) fail("--subject must be maths, science or english");
if (!["SA1", "SA2", "Prelim", "PSLE"].includes(opt.exam)) fail("--exam must be SA1, SA2, Prelim or PSLE");
if (!process.env.AI_API_KEY) fail("Set AI_API_KEY first.");

const level = Number(opt.level);
const year = Number(opt.year);
const slug = (s) => s.toLowerCase().replace(/primary|school/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const id = opt.id ?? `${slug(opt.school)}-p${level}-${opt.subject}-${opt.exam.toLowerCase()}-${year}`;
if (!/^[a-z0-9-]{3,80}$/.test(id)) fail(`Bad id ${id}`);

const ROOT = path.join(process.cwd(), "content", "papers");
const dir = path.join(ROOT, id);
const model = process.env.AI_MODEL || "deepseek/deepseek-v4.1-flash-1214";
const baseUrl = (process.env.AI_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");

async function readPage(jpegBase64, schema, prompt = PROMPT) {
  const jsonSchema = z.toJSONSchema(schema);
  delete jsonSchema.$schema;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.AI_API_KEY}`, "X-Title": "Kaki" },
      body: JSON.stringify({
        model,
        max_tokens: 12000,
        temperature: 0.1,
        reasoning_effort: "medium",
        response_format: { type: "json_schema", json_schema: { name: "page", schema: jsonSchema } },
        messages: [
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpegBase64}` } },
              { type: "text", text: prompt },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      if (attempt < 2 && [429, 500, 502, 503, 504].includes(res.status)) {
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
        continue;
      }
      throw new Error(`AI request failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    }
    const data = await res.json();
    const text = (data.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "");
    let json;
    try {
      json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    } catch {
      return null;
    }
    const parsed = schema.safeParse(json);
    return parsed.success ? parsed.data : null;
  }
}

// 1. Render pages.
const tmp = await mkdtemp(path.join(os.tmpdir(), "kaki-ingest-"));
console.log("Rendering pages…");
execFileSync("pdftoppm", ["-r", "150", "-png", path.resolve(pdf), path.join(tmp, "p")]);
const pngs = (await readdir(tmp)).filter((f) => f.endsWith(".png")).sort();
if (!pngs.length) fail("No pages rendered.");

const pageSchema = z.object({
  kind: z.enum(["cover", "questions", "answers", "blank", "other"]),
  paper: z.enum(["1", "2", "unknown"]),
  booklet: z.enum(["A", "B", "none"]),
  markRules: z.array(z.object({ from: z.number(), to: z.number(), marks: z.number() })),
  questions: z.array(
    z.object({
      n: z.string(),
      kind: z.enum(["mcq", "short", "open"]),
      marks: z.number(),
      options: z.number(),
      box: z.array(z.number()),
      confidence: z.enum(["high", "medium", "low"]),
    }),
  ),
  answers: z.array(z.object({ paper: z.enum(["1", "2", "unknown"]), n: z.string(), answer: z.string(), working: z.string() })),
});

const answersSchema = z.object({ answers: pageSchema.shape.answers });
const ANSWERS_PROMPT = `This is an answer-key page of a Singapore primary school exam paper. List EVERY answer on it, in reading order.
Include grid tables of multiple-choice answers (cells like "Q1 | 4 | Q2 | 3": question 1's answer is option 4), and every worked-solution box.
The page may instead be a reduced reprint of the question paper (often several pages per sheet) with the answers handwritten or
circled next to each question, e.g. "(3)" beside an MCQ or a working ending in the answer: read each question's number and that written answer.
For each: paper ("1" or "2" from the nearest heading such as "Booklet A", "Booklet B" (both Paper 1) or "Paper 2"; "unknown" if none on this page),
n (the question number with part letter, e.g. "7a"), answer (MCQ: just the option number; otherwise the final answer, "|" between accepted alternatives; use the "Answer:" line when there is one),
working (the model method, short, or "").`;

const PROMPT = `This is one page of a Singapore primary school ${opt.subject} exam paper (P${level} ${opt.exam} ${year}).
Classify the page: "cover" (title/instructions only), "questions", "answers" (an answer key or worked solutions), "blank" or "other".
Many papers have Paper 1 (Booklet A and Booklet B) and Paper 2, and question numbers restart at 1 in Paper 2.
- paper: "1" or "2" if the page header, cover or footer shows which paper it belongs to, else "unknown".
- booklet: "A" or "B" if the page shows which booklet of Paper 1 it is in, else "none".
- markRules: instructions on this page like "Questions 1 to 10 carry 1 mark each", as {from, to, marks}. Empty if none.
For a questions page, list every question or question part that the student answers, top to bottom:
- n: the printed number, with the part letter for parts ("17", "17a", "17b").
- kind: "mcq" if the student picks one numbered option, "short" for a single short answer, "open" for working or explanations.
- marks: the marks shown for it (in brackets or margins). Use your best estimate when not shown and lower confidence.
- options: number of MCQ options, else 0.
- box: [x, y, width, height] as fractions of the page (0–1) covering the question text, its diagram, options and the space for the answer.
For any page with an answer key (including a grid of MCQ answers under a "Booklet A" heading), list each answer: paper ("1", "2" or "unknown" from the nearest heading on this page), n, answer (MCQ: just the option number; otherwise the final answer, with "|" between accepted alternatives), and working (the model method, or "").
Return empty lists when there is nothing of that kind.`;

// Answer keys hide on pages that look like covers (a header and an MCQ grid), so those get an answers-only read too.
const needsAnswerRead = (read) => read.kind !== "questions" && read.kind !== "blank" || read.answers.length > 0;
async function refocus(read, jpeg) {
  // API errors (quota, auth) stop the run instead of quietly emptying the answer key.
  const focused = await readPage(jpeg.toString("base64"), answersSchema, ANSWERS_PROMPT);
  if (!focused) return;
  if (focused.answers.length >= read.answers.length) read.answers = focused.answers;
  read.refocused = true;
}
const pageJpeg = (i) => execFileSync("magick", [path.join(tmp, pngs[i]), "-resize", "1568x1568>", "-quality", "85", "jpeg:-"], { maxBuffer: 64 * 1024 * 1024 });

// Read pages in parallel, then walk them in order (paper/booklet carry forward).
const concurrency = Math.max(1, Number(opt.concurrency) || 6);
const reads = new Array(pngs.length);
let next = 0;
let done = 0;
async function worker() {
  while (next < pngs.length) {
    const i = next++;
    const png = path.join(tmp, pngs[i]);
    const jpeg = execFileSync("magick", [png, "-resize", "1568x1568>", "-quality", "85", "jpeg:-"], { maxBuffer: 64 * 1024 * 1024 });
    let read = null;
    for (let tries = 0; tries < 3 && !read; tries++) read = await readPage(jpeg.toString("base64"), pageSchema);
    if (!read) fail(`Page ${i + 1} couldn't be read.`);
    reads[i] = read;
    done++;
    console.log(`  page ${i + 1}/${pngs.length} (${done} done): ${read.kind} p${read.paper}${read.booklet !== "none" ? read.booklet : ""}${read.questions.length ? ` ${read.questions.length}q` : ""}${read.answers.length ? ` ${read.answers.length}a` : ""}`);
  }
}
if (!opt.dry) await rm(path.join(dir, "pages"), { recursive: true, force: true });
await mkdir(path.join(dir, "pages"), { recursive: true });
const cacheFile = path.join(dir, "reads.json");
const cached = opt.reuse ? JSON.parse(await readFile(cacheFile, "utf8").catch(() => "null")) : null;
if (cached?.length === pngs.length) {
  console.log("Using cached page reads.");
  cached.forEach((r, i) => (reads[i] = r));
} else {
  console.log(`Reading ${pngs.length} pages, ${concurrency} at a time…`);
  await Promise.all(Array.from({ length: concurrency }, worker));
}

// Some keys reprint the whole paper with answers filled in: once Paper 2 has started,
// a page that goes back to Paper 1 / Booklet A / question 1 begins the answer section.
let answerStart = reads.length;
{
  let inPaper2 = false;
  let p2Highest = 0;
  for (let i = 0; i < reads.length; i++) {
    const r = reads[i];
    const nums = r.questions.map((q) => Number.parseInt(q.n.replace(/^Q\s*/i, ""), 10)).filter(Number.isFinite);
    // The numbering jumping well back (to Q1) means a reprint of the paper with answers.
    const restarts = nums.length > 0 && Math.min(...nums) <= 1 && p2Highest >= 4;
    if (inPaper2 && (r.kind === "answers" || (p2Highest >= 2 && restarts))) {
      answerStart = i;
      break;
    }
    if (r.paper === "2") inPaper2 = true;
    if (inPaper2) p2Highest = Math.max(p2Highest, ...nums, 0);
  }
}
const isAnswerPage = (i) => reads[i].kind === "answers" || (i >= answerStart && reads[i].kind !== "blank");
const todo = reads.map((_, i) => i).filter((i) => !reads[i].refocused && (needsAnswerRead(reads[i]) || isAnswerPage(i)));
if (todo.length) console.log(`Reading ${todo.length} possible answer-key pages…`);
for (let k = 0; k < todo.length; k += concurrency) {
  await Promise.all(todo.slice(k, k + concurrency).map((i) => refocus(reads[i], pageJpeg(i))));
}
await writeFile(cacheFile, JSON.stringify(reads));

const twoPapers = reads.some((r) => r.paper === "2" || r.answers.some((a) => a.paper === "2"));
const qid = (paper, n) => {
  const clean = n.replace(/^Q\s*/i, "").replace(/[()\s.]/g, "").toLowerCase();
  return twoPapers && paper === "2" ? `P2-${clean}` : clean;
};

// "a", "b" with no number belong to the question before them.
let lastBase = "";
const withBase = (n) => {
  const clean = n.replace(/^Q\s*/i, "").replace(/[()\s.]/g, "").toLowerCase();
  if (/^\d/.test(clean)) {
    lastBase = clean.match(/^\d+/)[0];
    return clean;
  }
  return /^[a-h]|^[ivx]+$/.test(clean) && lastBase ? lastBase + clean : clean;
};

const pages = [];
const keys = new Map();
let paper = "1";
let booklet = "A";
let answerPaper = "1";
const markRules = [];
// Answers on answer-key pages win over stray "answers" read off question pages.
for (const pass of [true, false]) {
  answerPaper = "1";
  lastBase = "";
  for (let i = 0; i < reads.length; i++) {
    if (isAnswerPage(i) !== pass) continue;
    for (const a of reads[i].answers) {
      if (a.paper !== "unknown") answerPaper = a.paper;
      const k = qid(answerPaper, withBase(a.n));
      if (!keys.has(k)) keys.set(k, a);
    }
  }
}
lastBase = "";
for (let i = 0; i < pngs.length; i++) {
  const read = reads[i];
  const png = path.join(tmp, pngs[i]);
  if (isAnswerPage(i) || (read.answers.length >= 3 && !read.questions.length)) continue;
  if (read.paper !== "unknown") paper = read.paper;
  if (read.booklet !== "none") booklet = read.booklet;
  if (paper === "2") booklet = "none";
  for (const r of read.markRules ?? []) markRules.push({ ...r, paper });
  if (read.kind === "blank") continue;
  const dims = execFileSync("magick", ["identify", "-format", "%w %h", png]).toString().trim().split(" ").map(Number);
  const index = pages.length;
  const name = `${String(index + 1).padStart(3, "0")}.webp`;
  if (!opt.dry) execFileSync("magick", [png, "-quality", "82", path.join(dir, "pages", name)]);
  const section = paper === "2" ? "Paper 2" : twoPapers ? `Paper 1 Booklet ${booklet}` : `Booklet ${booklet}`;
  pages.push({ src: `pages/${name}`, width: dims[0], height: dims[1], questions: read.questions.map((q) => ({ ...q, n: qid(paper, withBase(q.n)), section })), index });
}
await rm(tmp, { recursive: true, force: true });

// 2. Merge questions with the answer key.
const clamp = (v) => Math.min(1, Math.max(0, Math.round(v * 10000) / 10000));
const review = [];
const stemAll = pages.flatMap((p) => p.questions);
// A bare stem ("13") whose parts ("13a", "13b") are listed too would be counted twice.
for (const p of pages) {
  p.questions = p.questions.filter((q) => {
    const hasParts = stemAll.some((o) => isPartOf(o.n, q.n));
    if (hasParts) review.push(`Q${q.n}: dropped the stem, its parts are listed`);
    return !hasParts;
  });
}

// Apply "Questions 1 to 10 carry 1 mark each" rules; a rule's marks are split among a question's parts.
const all = pages.flatMap((p) => p.questions);
const base = (n) => n.replace(/[a-z]+$/, "");
for (const q of all) {
  const num = Number.parseInt(q.n.replace(/^P2-/, ""), 10);
  const qPaper = q.n.startsWith("P2-") ? "2" : "1";
  const rule = markRules.find((r) => r.paper === qPaper && num >= r.from && num <= r.to);
  if (!rule) continue;
  const parts = all.filter((o) => base(o.n) === base(q.n));
  const at = parts.indexOf(q);
  const share = Math.floor(rule.marks / parts.length);
  q.marks = Math.max(1, at === parts.length - 1 ? rule.marks - share * (parts.length - 1) : share);
}

const questions = [];
const sections = [];
const seen = new Set();
for (const p of pages) {
  for (const q of p.questions) {
    if (seen.has(q.n)) {
      review.push(`Q${q.n}: listed twice (kept the first, on an earlier page)`);
      continue;
    }
    seen.add(q.n);
    const last = sections.at(-1);
    if (last?.title === q.section) last.to = q.n;
    else sections.push({ title: q.section, from: q.n, to: q.n });
    const [x, y, w, h] = q.box.map(clamp);
    const key = keys.get(q.n);
    let answer = key?.answer?.trim() || "?";
    if (q.kind === "mcq") {
      const digit = answer.match(/[1-5]/)?.[0];
      if (!digit) review.push(`Q${q.n}: MCQ answer "${answer}" is not an option number`);
      answer = digit ?? "1";
    }
    if (!key) review.push(`Q${q.n}: no answer found in the answer key`);
    if (q.confidence !== "high") review.push(`Q${q.n}: ${q.confidence} confidence in box or marks`);
    questions.push({
      n: q.n,
      page: p.index,
      box: [x, y, Math.max(0.01, Math.min(w, 1 - x)), Math.max(0.01, Math.min(h, 1 - y))],
      kind: q.kind,
      marks: Math.min(10, Math.max(1, Math.round(q.marks))),
      ...(q.kind === "mcq" ? { options: Math.min(5, Math.max(2, q.options || 4)) } : {}),
      answer: answer.slice(0, 400),
      ...(key?.working ? { working: key.working.slice(0, 2000) } : {}),
    });
  }
}
// AI boxes are rough: widen them to the text width and run each down to the next question.
questions.splice(0, questions.length, ...tidyBoxes(questions));
const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
if (opt.total && Number(opt.total) !== totalMarks) review.push(`Marks add up to ${totalMarks}, but the paper is out of ${opt.total}`);
const meta = {
  id,
  school: opt.school,
  exam: opt.exam,
  year,
  level,
  subject: opt.subject,
  minutes: Number(opt.minutes) || 60,
  totalMarks,
  available: true,
  sample: false,
};
const manifest = { ...meta, pages: pages.map(({ src, width, height }) => ({ src, width, height })), sections, questions };

if (opt.dry) {
  console.log(JSON.stringify(manifest, null, 2));
} else {
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  const indexFile = path.join(ROOT, "index.local.json");
  const index = JSON.parse(await readFile(indexFile, "utf8").catch(() => "[]")).filter((p) => p.id !== id);
  await writeFile(indexFile, JSON.stringify([...index, meta], null, 2));
}

console.log(`\n${id}: ${pages.length} pages, ${questions.length} questions, ${totalMarks} marks.`);
if (review.length) {
  console.log("\nCheck these before publishing:");
  for (const r of review) console.log(` - ${r}`);
}
console.log(`\nReview the boxes and answers at http://localhost:3210/papers/dev/${id}`);
console.log("Then run: npx vitest run lib/papers   (validates every manifest)");
