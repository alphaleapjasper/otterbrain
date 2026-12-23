/** Renders icons and stepping stones. Usage: node scripts/art/props.mjs <outDir> [--draft] [name ...] */
import { glsl, openStudio } from "./engine.mjs";
import { rgb } from "./scenes.mjs";
const args = process.argv.slice(2); const out = args[0], draft = args.includes("--draft"); const names = args.slice(1).filter((a) => !a.startsWith("--"));

const tint = (a, b) => ({ uTint: rgb(a), uTint2: rgb(b) });
const FRONT = { uCamPos: [0, 1.5, 7.2], uCamTarget: [0, 0, 0], uCamFov: 2.95 };
const TILT = { uCamPos: [0, 0.788 * 12, 0.616 * 12], uCamTarget: [0, 0.10, 0], uCamFov: -2.9 };
const icon = (fn, turn = 0.32, extra = {}) => ({ src: `H map(vec3 p) { p.xz = rot(${turn.toFixed(2)}) * p.xz; return ${fn}(p); }`, cam: FRONT, size: 256, ...extra });
const PAL = { maths: [0xf4743b, 0xffa877], science: [0x1d9e6c, 0x62d3a3], english: [0x2f7de1, 0x86bbff], done: [0xffbe1a, 0xffe28a], locked: [0xa9b8b1, 0xc6d1ca] };

export const PROPS = {
  flame: icon("flame", 0.15), shell: icon("shell", 0.28), bolt: icon("bolt", 0.38), heart: icon("heart", 0.25), freeze: icon("freeze", 0.6), trophy: icon("trophy", 0.25),
  star: icon("star", 0.25, { uniforms: tint(0xffb31a, 0xffd84a) }), papers: icon("papers", 0.35, { uniforms: tint(0xffc629, 0xffc629) }), chat: icon("chat", 0.32), chart: icon("chart", 0.45), map: icon("mapi", 0.35, { cam: { ...FRONT, uCamPos: [0, 3.6, 6.4] } }),
  abacus: icon("abacus", 0.32), flask: icon("flask", 0.1), book: icon("book", 0.42, { decal: "A" }), bulb: icon("bulb", 0.1), camera: icon("camera", 0.34), pencil: icon("pencil", 0.2), target: icon("target", 0.12), timer: icon("timer", 0.32),
  fish: icon("fish", 0.0, { uniforms: tint(0xff7a3d, 0xffd9a8) }), "fish-blue": icon("fish", 0.0, { uniforms: tint(0x2f8fe8, 0xc4e6ff) }), "fish-green": icon("fish", 0.0, { uniforms: tint(0x1fa37a, 0xc4f5dd) }),
  paw: icon("paw", 0.25), rocket: icon("rocket", 0.2), medal: icon("medal", 0.25), lens: icon("lens", 0.25), lock: icon("lockp", 0.32), gift: icon("gift", 0.5),
  ...Object.fromEntries(Object.entries(PAL).flatMap(([k, [a, b]]) => [
    [`stone-${k}`, { src: "H map(vec3 p) { return stone(p, 0.80, false); }", cam: TILT, size: 288, uniforms: tint(a, b) }],
    [`gate-${k}`, { src: "H map(vec3 p) { return flagstone(p); }", cam: { ...TILT, uCamTarget: [0, 0.36, 0], uCamFov: -3.5 }, size: 348, uniforms: tint(a, b) }],
  ])),
};

const studio = await openStudio(); const [lib, props, trace] = await Promise.all([glsl("lib"), glsl("props"), glsl("trace")]);
for (const name of names.length ? names : Object.keys(PROPS)) {
  const p = PROPS[name]; await studio.compile(p.src, lib + props + p.src + "\n" + trace); const size = draft ? 180 : p.size;
  const decal = p.decal && { w: 1024, h: 256, text: [{ s: p.decal, x: 128, y: 138, font: "900 190px 'Arial Black', Arial" }] };
  const r = await studio.render(`${out}/${name}.webp`, { key: p.src, w: size, h: size, spp: draft ? 32 : 160, decal, exposure: 0.90, sat: 1.1, quality: 0.92, uniforms: { uCamShift: [0, 0], uSunDir: [-0.62, 1.05, 0.85], uGround: 0, uNight: 0, uBounces: { int: 2 }, uTint: [1, 1, 1], uTint2: [1, 1, 1], ...p.cam, ...p.uniforms } });
  if (!draft) console.log(name, r.ms + "ms", r.kb + "KB");
}
await studio.close(); console.log("props done");
