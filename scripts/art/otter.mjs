/**
 * Renders Kaki: every pose, every outfit, and short loops.
 * Usage: node scripts/art/otter.mjs <outDir> [--draft] [--stills|--loops|--heads] [pose ...]
 */
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { glsl, isFresh, openStudio } from "./engine.mjs";
import { POSES, WEAR } from "./poses.mjs";

const args = process.argv.slice(2);
const out = args[0]; const draft = args.includes("--draft");
const only = ["--stills", "--loops", "--heads", "--peek"].filter((f) => args.includes(f)); const want = (f) => only.length === 0 || only.includes(f);
const picked = args.slice(1).filter((a) => !a.startsWith("--")); const names = picked.length ? picked : Object.keys(POSES);
/** Poses that also come in every outfit, and poses that move. */
const DRESSED = ["wave", "swim", "cheer", "proud", "think"]; const LOOPS = ["wave", "swim", "cheer", "think", "mark", "sleep"];
const FRAMES = 20;

const CAMERA = { uCamPos: [0, 1.75, 7.6], uCamTarget: [0, 1.06, 0], uCamFov: 2.72, uCamShift: [0.045, 0], uSunDir: [-0.62, 1.05, 0.85], uGround: 1, uNight: 0, uBounces: { int: 2 } };
const cameraFor = (pose) =>
  pose === "trophy" ? { ...CAMERA, uCamTarget: [0, 1.32, 0], uCamFov: 2.35 }
  : pose === "swim" ? { ...CAMERA, uCamPos: [0, 3.9, 6.6], uCamTarget: [0, 1.34, 0], uCamFov: 3.3, uCamShift: [0, 0], uGround: 0 }
  : pose === "cheer" ? { ...CAMERA, uCamTarget: [0, 1.16, 0], uCamFov: 2.6 } : CAMERA;
/** Waving from behind the skyline on the landing page. */
const PEEK = { ...CAMERA, uCamPos: [0, 1.7, 7.6], uCamTarget: [0.10, 1.30, 0], uCamFov: 3.75, uCamShift: [0, 0], uGround: 0 };
const HEAD = { ...CAMERA, uCamPos: [0, 1.62, 7.6], uCamTarget: [0, 1.46, 0], uCamFov: 5.1, uCamShift: [0, 0], uGround: 0 };

const studio = await openStudio();
await studio.compile("otter", (await glsl("lib")) + (await glsl("otter")) + (await glsl("trace")));
const MODEL = ["glsl/otter.glsl", "poses.mjs"];
const file = (pose, wear) => `${pose}${wear === "none" ? "" : `-${wear}`}`;
const shot = (dest, pose, wear, t, size, spp, quality, cam, extra = {}) => studio.render(dest, { key: "otter", w: size, h: size, spp, quality, uniforms: { ...(cam ?? cameraFor(pose)), ...POSES[pose](t), ...extra, uWear: { int: WEAR[wear] } } });

if (want("--stills")) for (const pose of names) for (const wear of DRESSED.includes(pose) ? Object.keys(WEAR) : ["none"]) {
  if (isFresh(`${out}/${file(pose, wear)}.webp`, ...MODEL)) continue;
  const r = await shot(`${out}/${file(pose, wear)}.webp`, pose, wear, 0.12, draft ? 360 : 720, draft ? 40 : 96, 0.9); console.log(file(pose, wear), r.kb + "KB");
}
if (want("--heads")) for (const wear of Object.keys(WEAR)) if (!isFresh(`${out}/head${wear === "none" ? "" : `-${wear}`}.webp`, ...MODEL)) await shot(`${out}/head${wear === "none" ? "" : `-${wear}`}.webp`, "wave", wear, 0.12, draft ? 200 : 384, draft ? 40 : 128, 0.92, wear === "crown" ? { ...HEAD, uCamTarget: [0, 1.60, 0], uCamFov: 4.35 } : HEAD, { uMouth: 0, uHead: [0, 0, 0], uHandR: [0.47, 0.4, 0.2], uElbowR: [0.49, 0.6, 0.06] });
if (want("--loops")) for (const pose of names.filter((n) => LOOPS.includes(n))) {
  if (isFresh(`${out}/${pose}-loop.webp`, ...MODEL)) continue;
  const dir = await mkdtemp(path.join(tmpdir(), "kaki-loop-")); await mkdir(out, { recursive: true });
  for (let i = 0; i < FRAMES; i++) { const t = i / FRAMES; const blink = pose !== "cheer" && pose !== "sleep" && i === 13 ? { uEyes: 4 } : {}; await shot(`${dir}/${String(i).padStart(2, "0")}.webp`, pose, "none", t, draft ? 200 : 400, draft ? 16 : 56, "png", undefined, blink); }
  execFileSync("magick", ["-delay", pose === "cheer" ? "4" : pose === "sleep" ? "14" : "8", "-loop", "0", "-dispose", "Background", `${dir}/*.webp`, "-quality", "72", "-define", "webp:method=6", "-define", "webp:alpha-quality=80", `${out}/${pose}-loop.webp`]);
  await rm(dir, { recursive: true }); console.log(`${pose}-loop done`);
}
if (want("--peek")) {
  const dir = await mkdtemp(path.join(tmpdir(), "kaki-peek-")); const frames = 24;
  for (let i = 0; i < frames; i++) await shot(`${dir}/${String(i).padStart(2, "0")}.webp`, "wave", "none", i / frames, draft ? 240 : 640, draft ? 16 : 120, "png", PEEK, i === 15 ? { uEyes: 4 } : {});
  execFileSync("magick", ["-delay", "7", "-loop", "0", "-dispose", "Background", `${dir}/*.webp`, "-quality", "76", "-define", "webp:method=6", "-define", "webp:alpha-quality=85", `${out}/peek-loop.webp`]);
  await rm(dir, { recursive: true }); await shot(`${out}/peek.webp`, "wave", "none", 0.12, draft ? 240 : 900, draft ? 40 : 96, 0.9, PEEK); console.log("peek done");
}
await studio.close();
