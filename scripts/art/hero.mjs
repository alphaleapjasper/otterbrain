/** Landing scene in layers, so the train can pass between them. Usage: node scripts/art/hero.mjs <outDir> [--draft] [--night] */
import { glsl, isFresh, openStudio } from "./engine.mjs";
import { rain, tree, bush, palm, hdb, shops, boat, lamp, reeds, lily, rock, umbrella, cluster, HEARTLAND, CORAL, AMBER, SKYB, PLUM, TEAL, LEAF } from "./scenes.mjs";
const args = process.argv.slice(2); const out = args[0], draft = args.includes("--draft"), night = args.includes("--night");
const Z = -5.4;
const look = { ...HEARTLAND, uAmp: 1.7, uCurve: 0, uWide: 1.75, uSpan: 34, uPath: 1 };
const rx = (z) => { const u = Math.min(1, Math.max(0, z / look.uSpan + 0.5)); return look.uAmp * 1.54 * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u) ** 2; };
const L = (fn, off, z, ...a) => fn(+(rx(z) - look.uWide - off).toFixed(2), z, ...a); const R = (fn, off, z, ...a) => fn(+(rx(z) + look.uWide + off).toFixed(2), z, ...a);
const far = [
  hdb(-9.6, -8.8, 1.9, 9, CORAL, AMBER, 0, 0.21), hdb(-5.6, -11.2, 1.9, 11, SKYB, 0x9fd0ff, 1, 0.5), hdb(3.6, -10.2, 1.8, 10, AMBER, CORAL, 2, 0.7), hdb(8.0, -8.7, 1.9, 8, LEAF, 0xbfe7a2, 3, 0.33), hdb(12.6, -10.6, 1.9, 11, PLUM, 0xffc3d3, 0, 0.9), hdb(-14.2, -10.4, 1.9, 10, TEAL, 0xb8ece2, 1, 0.62),
  rain(-7.6, -7.4, 1.3, 0.2), rain(-3.6, -8.4, 1.4, 0.6), rain(1.4, -7.8, 1.2, 0.4), rain(5.8, -7.2, 1.4, 0.8), rain(10.8, -7.4, 1.4, 0.1), rain(-12.0, -7.6, 1.5, 0.9), rain(15.0, -7.8, 1.5, 0.35), rain(-16.5, -7.4, 1.5, 0.5),
  ...[-17, -13.2, -9.6, -7.6, -3.4, -1.7, 0.1, 1.9, 5.6, 7.2, 10.4, 14.6, 17.8].map((x, i) => rain(x, -13.4 - (i % 2) * 0.7, 2.0 + (i % 3) * 0.25, ((i * 37) % 100) / 100)),
];
const front = [
  shops(-9.2, -2.2, 6, 0.12), shops(9.8, -2.9, 6, 0.55),
  L(rain, 1.6, -3.2, 1.25, 0.3), L(rain, 2.0, 1.2, 1.2, 0.72), R(rain, 1.2, -3.4, 1.2, 0.15), R(rain, 2.6, 0.2, 1.25, 0.5), rain(-10.4, 1.4, 1.3, 0.2), rain(10.6, 1.0, 1.3, 0.8), palm(-6.4, 0.4, 1.25, 0.4), palm(7.0, -0.9, 1.2, 0.7), palm(-12.9, -0.6, 1.3, 0.8), tree(12.9, 0.4, 1.3, 0.3),
  L(tree, 0.5, -0.8, 0.8, 0.6), R(tree, 0.55, 1.6, 0.85, 0.25), R(bush, 0.4, -1.4, 0.9, 0.8), L(bush, 0.36, 0.6, 0.8, 0.6), R(bush, 0.5, 3.0, 0.9, 0.92), L(bush, 0.4, 3.2, 0.9, 0.7), R(bush, 1.6, 2.4, 0.9, 0.3), bush(-6.9, 2.6, 1.0, 0.8), bush(7.4, 2.2, 1.0, 0.62), bush(-4.6, 3.8, 1.0, 0.3),
  L(lamp, 0.42, -2.0), R(lamp, 0.42, 0.4), L(lamp, 0.42, 2.1), R(lamp, 0.42, -2.6), umbrella(-7.0, -0.5, CORAL), umbrella(6.2, 0.7, TEAL), umbrella(-8.4, 0.4, AMBER), umbrella(8.6, -0.3, SKYB),
  R(reeds, -0.1, 0.9, 1.0, 0.3), L(reeds, -0.1, 2.7, 1.0, 0.7), R(rock, 0.0, 2.2, 1.0, 0.5), L(rock, 0.0, -0.1, 0.9, 0.2), R(lily, -0.45, 2.7, 1.2, 0.8), R(lily, -0.75, 3.1, 1.0, 0.2), L(lily, -0.5, 1.5, 1.2, 0.6), boat(+(rx(-1.2) - 0.35).toFixed(2), -1.2, 0.34),
];
const ground = `H h = terrain(p); h.c = mix(h.c, uGrassB, smoothstep(9.0, 16.0, abs(p.z)) * step(0.0, bankDist(p.xz)));`;
const scene = (head, objs, tail = "") => `H map(vec3 p) { ${head} if (p.y > 6.0) { h.d = min(h.d, p.y - 5.4); return h; }\n${cluster(objs, 3.4).join("\n")}\n${tail} return h; }\n`;
const V = `{ if (abs(p.z - (${Z.toFixed(1)})) < 1.0) h = U(h, viaduct(p, ${Z.toFixed(1)}, false)); else h.d = min(h.d, abs(p.z - (${Z.toFixed(1)})) - 0.7); }`;
const LAYERS = {
  back: scene(ground, [...far, V, ...front]),
  front: scene("H h = FAR;", front, `{ if (abs(p.z - (${Z.toFixed(1)})) < 1.0) h = U(h, viaduct(p, ${Z.toFixed(1)}, true)); else h.d = min(h.d, abs(p.z - (${Z.toFixed(1)})) - 0.7); }`),
  train: `H map(vec3 p) { return train(p - vec3(0.0, 2.04, ${Z.toFixed(1)})); }`,
};
const studio = await openStudio(); const [lib, world, trace] = await Promise.all([glsl("lib"), glsl("world"), glsl("trace")]);
const cam = { uCamPos: [0, 4.4, 12.6], uCamTarget: [0, 1.72, 0], uCamFov: 2.05, uSunDir: [-0.70, 1.0, 0.62], uGround: 0, uNight: night ? 1 : 0, uBounces: { int: 2 }, ...look };
const decal = { w: 1024, h: 256, text: ["127", "56", "210", "88"].map((s, i) => ({ s, x: 128 + i * 256, y: 136, font: "900 128px 'Arial Black', Arial" })) };
for (const [name, src] of Object.entries(LAYERS)) {
  if (isFresh(`${out}/hero-${name}${night ? "-night" : ""}.webp`, "glsl/world.glsl", "hero.mjs")) continue;
  const t = Date.now(); await studio.compile(name, lib + world + src + trace); const w = draft ? 1200 : 2800, h = draft ? 520 : 1213;
  const r = await studio.render(`${out}/hero-${name}${night ? "-night" : ""}.webp`, { key: name, w, h, spp: draft ? 16 : name === "back" ? 72 : 56, tiles: draft ? 1 : 3, quality: 0.86, decal, exposure: night ? 0.86 : 0.78, sat: 1.06, uniforms: { ...cam, uCamShift: [0, 0] } });
  console.log(name, Date.now() - t, "ms", r.kb, "KB");
}
await studio.close();
