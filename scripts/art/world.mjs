/** Renders river tiles. Usage: node scripts/art/world.mjs <outDir> [--draft] [--night] [name ...] */
import { glsl, isFresh, openStudio } from "./engine.mjs";
import { WORLDS, mapSource } from "./scenes.mjs";

const args = process.argv.slice(2); const out = args[0];
const draft = args.includes("--draft"), night = args.includes("--night");
const names = args.slice(1).filter((a) => !a.startsWith("--"));
export const TILE = { w: 1800, h: 900, unit: 100 };
const TILT = 0.9076; // 52 degrees: ground depth reads at 0.788, height at 0.616
const span = 9 / Math.sin(TILT);

const studio = await openStudio();
const [lib, world, trace] = await Promise.all([glsl("lib"), glsl("world"), glsl("trace")]);
for (const name of names.length ? names : Object.keys(WORLDS)) {
  if (isFresh(`${out}/${name}${night ? "-night" : ""}.webp`, "glsl/world.glsl", "scenes.mjs")) continue;
  const w = WORLDS[name]; const t = Date.now();
  await studio.compile(name, lib + world + mapSource(w.objects) + trace); const compiled = Date.now() - t;
  const d = 24;
  const base = { uCamTarget: [0, 0, 0], uCamPos: [0, Math.sin(TILT) * d, Math.cos(TILT) * d], uCamFov: -9, uCamShift: [0, 0], uSunDir: [-0.70, 1.0, 0.52], uGround: 0, uBounces: { int: 2 }, uSpan: span, ...w.look };
  const decal = w.blocks && { w: 1024, h: 256, text: w.blocks.map((s, i) => ({ s, x: 128 + i * 256, y: 136, font: "900 128px 'Arial Black', Arial" })) };
  const scale = draft ? 0.8 : 1.5;
  const job = { key: name, w: TILE.w * scale, h: TILE.h * scale, spp: draft ? 20 : 48, tiles: draft ? 1 : 3, quality: 0.82, decal, exposure: night ? 0.92 : 0.72, sat: 1.06 };
  const r = await studio.render(`${out}/${name}${night ? "-night" : ""}.webp`, { ...job, uniforms: { ...base, uNight: night ? 1 : 0 } });
  console.log(name, night ? "night" : "day", `compile ${compiled}ms`, `render ${r.ms}ms`, r.kb + "KB");
}
await studio.close();
