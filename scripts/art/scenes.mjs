/**
 * River worlds. Each subject has its own river and each tile covers one unit of the path.
 * Positions are world units: x right, z towards the viewer; 100 CSS px per unit across.
 */
const rgb = (h) => [16, 8, 0].map((s) => Math.pow(((h >> s) & 255) / 255, 2.2));
const f = (n) => (Number.isInteger(n) ? `${n}.0` : String(n));
const v3 = (h) => `hex(0x${h.toString(16).padStart(6, "0")})`;

const near = (x, z, r, call) => ({ x, z, r, code: `{ NEAR(${f(x)}, ${f(z)}, ${f(r)}) h = U(h, ${call}); }` });
export const rain = (x, z, s = 1, seed = 0.3) => near(x, z, 1.0 * s, `rainTree(q, ${f(s)}, ${f(seed)})`);
export const tree = (x, z, s = 1, seed = 0.3) => near(x, z, 0.52 * s, `roundTree(q, ${f(s)}, ${f(seed)})`);
export const bush = (x, z, s = 1, seed = 0.3) => near(x, z, 0.52 * s, `bush(q, ${f(s)}, ${f(seed)})`);
export const palm = (x, z, s = 1, seed = 0.3) => near(x, z, 1.05 * s, `palm(q, ${f(s)}, ${f(seed)})`);
export const mangrove = (x, z, s = 1, seed = 0.3) => near(x, z, 0.72 * s, `mangrove(q, ${f(s)}, ${f(seed)})`);
export const hdb = (x, z, w, floors, a, b, n = -1, seed = 0.2) => near(x, z, Math.hypot(w, 0.5) + 0.08, `hdb(q, ${f(w)}, ${f(floors)}, ${v3(a)}, ${v3(b)}, vec4(${n < 0 ? "0.0, 0.0, 0.0, 0.0" : `${f(n * 0.25)}, 0.0, 0.25, 1.0`}), ${f(seed)})`);
export const shops = (x, z, n, seed = 0.2) => near(x, z, Math.hypot(n * 0.43, 0.75) + 0.1, `shophouses(q, ${f(n)}, ${f(seed)})`);
export const boat = (x, z, a = 0) => near(x, z, 1.05, `bumboat(q, ${f(a)})`);
export const lamp = (x, z) => near(x, z, 0.1, "lamp(q)");
export const bench = (x, z, a = 0) => near(x, z, 0.32, `bench(q, ${f(a)})`);
export const rock = (x, z, s = 1, seed = 0.3) => near(x, z, 0.32 * s, `rock(q, ${f(s)}, ${f(seed)})`);
export const lily = (x, z, s = 1, seed = 0.3) => near(x, z, 0.26 * s, `lily(q, ${f(s)}, ${f(seed)})`);
export const reeds = (x, z, s = 1, seed = 0.3) => near(x, z, 0.36 * s, `reeds(q, ${f(s)}, ${f(seed)})`);
export const heron = (x, z, a = 0) => near(x, z, 0.36, `heron(q, ${f(a)})`);
export const hut = (x, z, a = 0) => near(x, z, 0.95, `hut(q, ${f(a)})`);
export const play = (x, z, a = 0) => near(x, z, 0.9, `playground(q, ${f(a)})`);
export const court = (x, z, a = 0) => near(x, z, 1.1, `court(q, ${f(a)})`);
export const link = (x, z, len, a = 0) => near(x, z, len + 0.25, `linkway(q, ${f(len)}, ${f(a)})`);
export const umbrella = (x, z, c) => near(x, z, 0.36, `umbrella(q, ${v3(c)})`);
export const bridge = (z, c) => `if (abs(p.z - ${f(z)}) < 0.5) h = U(h, bridge(p, ${f(z)}, ${v3(c)})); else h.d = min(h.d, abs(p.z - ${f(z)}) - 0.3);`;
export const boardwalk = (side, off, z0, z1) => `h = U(h, boardwalk(p, ${f(side)}, ${f(off)}, ${f(z0)}, ${f(z1)}));`;

/**
 * Groups nearby objects so a ray far from a group tests one circle instead of every object in it.
 * This is what keeps a 60-object tile to a few seconds.
 */
export function cluster(objects, cell = 2.6) {
  const loose = objects.filter((o) => typeof o === "string"); const groups = new Map();
  for (const o of objects.filter((x) => typeof x !== "string")) { const k = `${Math.round(o.x / cell)}:${Math.round(o.z / cell)}`; groups.set(k, [...(groups.get(k) ?? []), o]); }
  const blocks = [...groups.values()].map((g) => {
    const cx = g.reduce((t, o) => t + o.x, 0) / g.length, cz = g.reduce((t, o) => t + o.z, 0) / g.length; const r = Math.max(...g.map((o) => Math.hypot(o.x - cx, o.z - cz) + o.r));
    return `{ float gd = length(p.xz - vec2(${cx.toFixed(3)}, ${cz.toFixed(3)})) - ${r.toFixed(3)}; if (gd > 0.30) { h.d = min(h.d, gd); } else { ${g.map((o) => o.code).join(" ")} } }`;
  });
  return [...blocks, ...loose];
}
export const mapSource = (objects) => `H map(vec3 p) {\n  H h = terrain(p);\n  if (p.y > 3.6) { h.d = min(h.d, p.y - 3.3); return h; }\n  ${cluster(objects).join("\n  ")}\n  return h;\n}\n`;

const CORAL = 0xf2684a, AMBER = 0xffb43a, SKYB = 0x3b8eea, LEAF = 0x2aa577, PLUM = 0xe0557c, TEAL = 0x159a94;

const HEARTLAND = { uGrassA: rgb(0x86c266), uGrassB: rgb(0x72b25a), uBank: rgb(0xe3cd98), uWaterA: rgb(0x6fcdc4), uWaterB: rgb(0x1f93a0), uPathC: rgb(0xe8ddc8), uPath: 1, uWide: 1.12 };
const MANGROVE = { uGrassA: rgb(0x5fa85c), uGrassB: rgb(0x4c9650), uBank: rgb(0xae8f69), uWaterA: rgb(0x86cba6), uWaterB: rgb(0x2a8a78), uPathC: rgb(0xc98d5a), uPath: 0, uWide: 1.12 };
const QUAY = { uGrassA: rgb(0x8ac46d), uGrassB: rgb(0x76b45f), uBank: rgb(0xb9ae9c), uWaterA: rgb(0x68b9d6), uWaterB: rgb(0x2676b2), uPathC: rgb(0xe6d0b3), uPath: 3, uWide: 1.12 };
const S = (amp) => ({ uAmp: amp, uCurve: 0 }); const C = (amp) => ({ uAmp: amp, uCurve: 1 });
export const SPAN = 9 / Math.sin(0.9076);
export const bus = (x, z, a, c) => near(x, z, 0.55, `bus(q, ${f(a)}, ${v3(c)})`);
export const road = (x, w = 0.42) => `h = U(h, road(p, ${f(x)}, ${f(w)}));`;

/** Same centre line as river() in world.glsl, for placing things beside the water. */
export function riverX(look, z) {
  const u = Math.min(1, Math.max(0, z / SPAN + 0.5)); const w = Math.sin(Math.PI * u) ** 2;
  return look.uAmp * (look.uCurve ? w : 1.54 * Math.sin(2 * Math.PI * u) * w);
}
const beside = (look) => ({
  /** Left / right bank, `off` units from the water's edge (negative: in the water). */
  L: (fn, off, z, ...a) => fn(+(riverX(look, z) - look.uWide - off).toFixed(3), z, ...a),
  R: (fn, off, z, ...a) => fn(+(riverX(look, z) + look.uWide + off).toFixed(3), z, ...a),
});

function world(look, build, blocks) { const b = beside(look); return { look, blocks, objects: build(b.L, b.R) }; }

export const WORLDS = {
  // Maths: the Kallang River through the heartland.
  "maths-a": world({ ...HEARTLAND, ...S(0.72) }, (L, R) => [
    hdb(-5.6, -2.5, 1.75, 7, CORAL, AMBER, 0, 0.21), hdb(-6.9, 1.35, 1.5, 6, PLUM, 0xffc3d3, 1, 0.71), hdb(6.3, -1.0, 1.8, 7, SKYB, 0x9fd0ff, 2, 0.55),
    L(rain, 1.55, -3.6, 1.0, 0.21), L(rain, 1.75, 0.95, 1.05, 0.62), L(tree, 1.55, -1.1, 0.9, 0.4), L(tree, 0.36, 3.55, 0.62, 0.9), L(rain, 1.9, 3.75, 1.1, 0.12),
    R(rain, 1.05, -2.7, 1.0, 0.44), R(tree, 0.42, 0.62, 0.72, 0.7), R(rain, 1.35, 2.9, 1.1, 0.8), R(tree, 1.25, 0.9, 0.95, 0.2), R(tree, 0.55, -4.0, 0.6, 0.52),
    tree(8.0, 1.2, 1.1, 0.35), rain(7.4, 4.0, 1.1, 0.3), rain(-8.2, -4.0, 1.0, 0.77), tree(-3.7, -1.4, 0.85, 0.63), rain(4.3, 1.5, 0.9, 0.55), tree(-8.3, 3.8, 1.0, 0.1),
    play(-4.7, 3.0, 0.3), court(6.2, 2.3, 0.10), link(-5.0, -0.55, 1.4),
    L(bush, 0.30, -2.3, 0.62, 0.8), L(bush, 0.26, 0.3, 0.55, 0.3), L(bush, 0.28, 2.3, 0.6, 0.65), R(bush, 0.36, -1.5, 0.66, 0.55), R(bush, 0.30, 1.75, 0.6, 0.92), R(bush, 0.4, 3.95, 0.6, 0.3), bush(4.3, -1.9, 0.8, 0.9), bush(-3.9, 1.9, 0.7, 0.6), bush(7.9, 3.0, 0.8, 0.8),
    L(bench, 1.42, 2.2, 1.45), L(lamp, 0.48, -1.35), L(lamp, 0.48, 1.45), R(lamp, 0.42, -0.45), R(lamp, 0.42, 2.75),
    R(rock, 0.02, -3.3, 0.6, 0.2), R(rock, 0.05, 1.15, 0.5, 0.6), L(rock, 0.02, -0.5, 0.5, 0.4), L(rock, 0.04, 2.9, 0.6, 0.7), R(reeds, -0.08, -2.1, 0.7, 0.3), L(reeds, -0.10, 1.85, 0.7, 0.7), R(lily, -0.30, 2.35, 0.8, 0.8), R(lily, -0.20, 2.75, 0.6, 0.2), L(lily, -0.28, -3.0, 0.75, 0.3),
  ], ["127", "128", "131"]),
  "maths-b": world({ ...HEARTLAND, ...S(-0.72) }, (L, R) => [
    hdb(5.7, -2.6, 1.8, 7, LEAF, 0xbfe7a2, 0, 0.41), hdb(-6.3, -0.4, 1.8, 8, AMBER, CORAL, 1, 0.13), hdb(6.9, 1.5, 1.45, 6, TEAL, 0xb8ece2, 2, 0.83),
    R(rain, 1.6, -3.4, 0.95, 0.51), R(rain, 1.7, 1.2, 1.05, 0.12), R(tree, 0.5, 3.45, 0.66, 0.4), R(rain, 1.5, 3.95, 1.05, 0.92), R(tree, 0.42, -1.3, 0.72, 0.8), R(tree, 1.3, -0.5, 0.9, 0.35),
    L(rain, 1.6, -2.7, 1.0, 0.84), L(tree, 1.65, 0.65, 0.95, 0.2), L(rain, 1.8, 2.7, 1.1, 0.3), L(tree, 0.36, -3.7, 0.6, 0.6),
    rain(-7.8, -3.9, 1.1, 0.4), rain(-7.9, 3.7, 1.1, 0.67), tree(8.3, -0.5, 1.0, 0.9), rain(8.0, 4.1, 1.0, 0.2), tree(-3.9, 1.4, 0.8, 0.7),
    court(-5.2, 2.5, -0.08), play(4.8, 3.2, -0.4), link(-5.6, 1.15, 1.5),
    L(bush, 0.28, -1.7, 0.6, 0.78), L(bush, 0.3, 0.9, 0.62, 0.55), L(bush, 0.28, 3.1, 0.58, 0.95), R(bush, 0.32, -2.4, 0.62, 0.62), R(bush, 0.34, 0.45, 0.6, 0.3), R(bush, 0.3, 2.35, 0.64, 0.9), bush(3.8, 0.3, 0.8, 0.7), bush(-4.0, 3.9, 0.8, 0.8),
    L(bench, 1.42, -0.9, 1.45), L(lamp, 0.48, -2.7), L(lamp, 0.48, 0.1), L(lamp, 0.48, 2.4), R(lamp, 0.42, -3.1), R(lamp, 0.42, 1.55),
    L(rock, 0.02, -0.7, 0.6, 0.3), R(rock, 0.04, -0.25, 0.55, 0.8), R(rock, 0.02, 2.9, 0.6, 0.1), R(reeds, -0.10, 1.9, 0.7, 0.4), L(reeds, -0.08, -2.2, 0.7, 0.6), L(lily, -0.30, 1.9, 0.8, 0.7), L(lily, -0.22, 2.3, 0.6, 0.3), R(lily, -0.28, -3.2, 0.7, 0.9),
  ], ["203", "204", "210"]),
  "maths-c": world({ ...HEARTLAND, ...C(0.62) }, (L, R) => [
    hdb(-5.9, -2.2, 1.9, 8, SKYB, AMBER, 0, 0.91), hdb(6.5, -2.4, 1.6, 6, CORAL, 0xffd0bf, 1, 0.31), hdb(6.6, 1.2, 1.7, 7, PLUM, AMBER, 2, 0.61),
    L(rain, 1.7, -3.7, 0.9, 0.33), L(rain, 1.75, -0.2, 1.05, 0.72), L(rain, 1.8, 3.3, 1.15, 0.2), L(tree, 0.36, 1.05, 0.66, 0.82), L(tree, 1.6, 1.4, 0.9, 0.4),
    R(tree, 0.5, -3.3, 0.7, 0.2), R(rain, 1.3, -1.6, 0.95, 0.62), R(rain, 1.45, 3.0, 1.05, 0.42), R(tree, 0.48, 2.0, 0.7, 0.9), R(tree, 1.6, 0.4, 0.9, 0.55),
    rain(-8.1, 0.7, 1.1, 0.5), tree(-7.9, 3.7, 1.1, 0.3), rain(8.1, 4.0, 1.1, 0.15), tree(8.5, -0.6, 0.9, 0.6), tree(-3.8, 0.9, 0.85, 0.15),
    play(-5.3, 1.9, 0.9), court(5.6, 3.5, 0.05), link(6.4, -0.75, 1.3),
    L(bush, 0.28, -2.6, 0.62, 0.9), L(bush, 0.28, 2.5, 0.6, 0.6), L(bush, 0.3, -0.7, 0.55, 0.3), R(bush, 0.32, -2.3, 0.62, 0.8), R(bush, 0.3, 0.7, 0.62, 0.56), R(bush, 0.32, 3.6, 0.6, 0.3), bush(-3.9, 3.9, 0.8, 0.7), bush(4.6, -3.6, 0.8, 0.9),
    L(bench, 1.42, 0.35, 1.45), L(lamp, 0.48, -1.7), L(lamp, 0.48, 1.8), R(lamp, 0.42, -0.6), R(lamp, 0.42, 2.75),
    L(rock, 0.03, -1.9, 0.6, 0.3), R(rock, 0.02, -1.5, 0.55, 0.5), R(rock, 0.03, 1.4, 0.6, 0.9), L(reeds, -0.08, 0.4, 0.75, 0.2), R(reeds, -0.10, 2.7, 0.7, 0.8), R(lily, -0.28, -0.3, 0.8, 0.75), R(lily, -0.22, 0.1, 0.6, 0.3), L(lily, -0.28, 3.1, 0.7, 0.9),
  ], ["56", "57", "61"]),
  // Science: the mangroves at the river mouth.
  "science-a": world({ ...MANGROVE, ...S(0.72) }, (L, R) => [
    boardwalk(-1, 0.95, -5.8, 5.8),
    L(mangrove, 0.12, -3.3, 0.95, 0.2), L(mangrove, 0.05, -0.6, 0.9, 0.6), L(mangrove, 0.10, 2.4, 1.0, 0.9), R(mangrove, 0.15, -2.1, 1.0, 0.4), R(mangrove, 0.08, 0.9, 0.95, 0.75), R(mangrove, 0.18, 3.6, 0.95, 0.15),
    L(rain, 2.3, -2.4, 1.2, 0.3), L(rain, 2.2, 0.9, 1.2, 0.8), L(rain, 2.6, 3.7, 1.2, 0.5), R(rain, 1.5, -3.5, 1.1, 0.6), R(rain, 1.6, 2.3, 1.2, 0.1), R(rain, 1.7, -0.4, 1.0, 0.95),
    mangrove(-5.3, -3.6, 1.3, 0.7), mangrove(-5.5, -0.4, 1.25, 0.3), rain(-7.3, 1.6, 1.4, 0.2), rain(-7.2, -2.2, 1.3, 0.6), palm(-5.2, 2.8, 1.1, 0.4), palm(-6.4, 4.0, 1.2, 0.8), hut(5.4, 0.8, 0.0), rain(7.3, -1.3, 1.4, 0.45), mangrove(5.2, -2.7, 1.25, 0.15), rain(7.4, 2.9, 1.3, 0.75), palm(5.6, 3.5, 1.1, 0.2), rain(7.6, -4.0, 1.2, 0.9), mangrove(-8.4, 4.0, 1.2, 0.5),
    R(heron, -0.18, -0.55, 0.4), L(reeds, -0.05, 0.7, 0.95, 0.3), R(reeds, -0.05, 2.6, 0.95, 0.7), L(reeds, -0.02, -2.1, 0.85, 0.5), L(lily, -0.30, 1.4, 1.0, 0.8), L(lily, -0.42, 1.9, 0.8, 0.2), R(lily, -0.30, -3.2, 1.0, 0.6), R(lily, -0.35, -2.8, 0.75, 0.3), R(lily, -0.26, 1.7, 0.85, 0.9),
    R(bush, 0.7, 1.8, 0.8, 0.2), R(bush, 0.62, -1.1, 0.75, 0.6), R(rock, 0.05, 0.1, 0.8, 0.3), L(rock, 0.0, 3.4, 0.8, 0.8), bush(-3.9, -0.5, 0.9, 0.3), bush(4.2, 4.0, 0.9, 0.7), bush(3.9, -1.3, 0.9, 0.3),
  ]),
  "science-b": world({ ...MANGROVE, ...S(-0.72) }, (L, R) => [
    boardwalk(-1, 0.95, -5.8, 5.8),
    R(mangrove, 0.12, -3.2, 0.95, 0.5), R(mangrove, 0.08, -0.4, 1.0, 0.1), R(mangrove, 0.12, 2.6, 0.95, 0.8), L(mangrove, 0.08, -1.9, 0.9, 0.35), L(mangrove, 0.06, 1.1, 0.95, 0.7), L(mangrove, 0.10, 3.7, 0.9, 0.95),
    L(rain, 2.4, -3.3, 1.2, 0.7), L(rain, 2.3, -0.2, 1.15, 0.15), L(rain, 2.5, 2.8, 1.25, 0.9), R(rain, 1.6, -1.9, 1.15, 0.25), R(rain, 1.55, 1.1, 1.1, 0.55), R(rain, 1.6, 3.9, 1.1, 0.85),
    hut(-5.7, 0.5, 0.0), rain(-7.5, -2.0, 1.35, 0.4), mangrove(-5.6, -3.4, 1.25, 0.8), palm(-5.4, 3.3, 1.15, 0.6), rain(-7.6, 2.4, 1.3, 0.1), mangrove(5.4, -3.6, 1.3, 0.3), rain(7.3, -2.2, 1.35, 0.65), palm(5.3, 0.0, 1.15, 0.9), rain(7.2, 1.3, 1.35, 0.35), mangrove(5.5, 2.9, 1.25, 0.6), rain(7.6, 4.1, 1.2, 0.2),
    L(heron, -0.16, -0.5, 2.6), R(reeds, -0.04, 0.9, 0.95, 0.4), L(reeds, -0.05, 2.4, 0.9, 0.2), R(reeds, -0.02, -1.9, 0.85, 0.9), R(lily, -0.30, 1.7, 1.0, 0.7), R(lily, -0.40, 2.1, 0.8, 0.3), L(lily, -0.30, -3.0, 1.0, 0.95), L(lily, -0.42, -2.6, 0.75, 0.2), L(lily, -0.28, 0.2, 0.85, 0.5),
    R(bush, 0.7, 0.4, 0.8, 0.8), R(bush, 0.66, 3.3, 0.8, 0.3), L(rock, 0.02, 0.5, 0.75, 0.5), R(rock, 0.03, -2.5, 0.8, 0.7), bush(-3.9, 1.3, 0.9, 0.62), bush(4.1, -0.6, 0.9, 0.3),
  ]),
  "science-c": world({ ...MANGROVE, ...C(-0.62) }, (L, R) => [
    boardwalk(1, 0.95, -5.8, 5.8),
    L(mangrove, 0.12, -3.0, 1.0, 0.6), L(mangrove, 0.10, 0.1, 0.95, 0.25), L(mangrove, 0.14, 3.1, 1.0, 0.85), R(mangrove, 0.08, -1.7, 0.92, 0.45), R(mangrove, 0.06, 1.4, 0.95, 0.05), R(mangrove, 0.1, 3.9, 0.85, 0.7),
    L(rain, 1.6, -1.5, 1.15, 0.5), L(rain, 1.6, 1.7, 1.15, 0.3), L(rain, 1.7, 4.0, 1.1, 0.95), R(rain, 2.4, -3.1, 1.2, 0.2), R(rain, 2.3, 0.2, 1.2, 0.75), R(rain, 2.4, 3.2, 1.2, 0.4),
    palm(-5.0, -3.4, 1.15, 0.3), hut(5.9, 1.4, 0.0), mangrove(-5.6, -0.2, 1.3, 0.9), rain(-7.4, -2.0, 1.35, 0.15), rain(-7.3, 1.8, 1.35, 0.6), palm(-5.5, 3.2, 1.2, 0.7), rain(7.4, -1.8, 1.35, 0.85), mangrove(5.6, -3.0, 1.25, 0.4), rain(7.8, 3.3, 1.3, 0.3), palm(5.6, 3.9, 1.1, 0.1),
    L(heron, -0.18, 1.7, 2.8), R(heron, -0.16, -0.4, 0.3), L(reeds, -0.04, -1.3, 0.95, 0.8), R(reeds, -0.05, 2.7, 0.9, 0.3), L(lily, -0.30, -2.0, 1.0, 0.9), L(lily, -0.42, -1.6, 0.8, 0.2), R(lily, -0.30, 0.6, 1.0, 0.6), R(lily, -0.42, 1.0, 0.75, 0.3), L(lily, -0.28, 2.4, 0.85, 0.7),
    L(bush, 0.72, -2.2, 0.8, 0.7), L(bush, 0.70, 0.9, 0.8, 0.3), L(rock, 0.02, 1.0, 0.8, 0.4), R(rock, 0.03, -2.6, 0.75, 0.9), bush(-4.0, 0.8, 0.9, 0.56), bush(4.0, 1.6, 0.9, 0.8),
  ]),
  // English: shophouses and bumboats on the quays.
  "english-a": world({ ...QUAY, ...S(0.72) }, (L, R) => [
    shops(-6.2, -2.5, 5, 0.12), shops(6.5, -0.7, 5, 0.55), shops(-6.5, 1.5, 5, 0.75),
    bridge(-5.02, CORAL),
    L(rain, 1.95, -3.7, 0.9, 0.3), L(rain, 1.95, 0.35, 0.95, 0.7), L(rain, 2.0, 3.6, 1.05, 0.15), R(rain, 1.95, -2.9, 0.95, 0.5), R(rain, 1.9, 1.1, 0.95, 0.9), R(rain, 1.9, 3.8, 1.0, 0.4),
    palm(-3.7, -1.2, 0.95, 0.6), palm(8.0, 2.4, 1.0, 0.3), rain(5.2, 2.9, 1.0, 0.65), rain(-8.2, 3.9, 1.1, 0.5), tree(-4.6, 3.5, 0.9, 0.2), rain(7.9, -3.8, 1.1, 0.8), tree(4.5, -3.4, 0.9, 0.7), tree(7.4, 4.1, 1.0, 0.45),
    L(umbrella, 0.75, -2.6, CORAL), L(umbrella, 0.80, 1.5, TEAL), L(umbrella, 1.2, 2.15, AMBER), R(umbrella, 0.80, -2.1, SKYB), R(umbrella, 0.78, 2.5, CORAL), R(umbrella, 1.2, 0.4, AMBER),
    L(lamp, 0.25, -3.3), L(lamp, 0.25, 0.4), L(lamp, 0.25, 2.8), R(lamp, 0.25, -2.7), R(lamp, 0.25, 1.4), R(lamp, 0.25, 3.5), L(bush, 0.5, 3.4, 0.5, 0.9), R(bush, 0.55, -3.5, 0.5, 0.6), R(bush, 0.55, 0.0, 0.5, 0.8), L(bush, 0.5, -0.4, 0.5, 0.65),
    R(bench, 0.6, 1.95, 1.65), L(bench, 0.62, -1.9, 1.45),
  ]),
  "english-b": world({ ...QUAY, ...S(-0.72) }, (L, R) => [
    shops(6.3, -2.4, 5, 0.32), shops(-6.6, -0.6, 5, 0.9), shops(6.6, 1.6, 5, 0.05),
    L(rain, 1.95, -3.0, 0.95, 0.6), L(rain, 1.95, 1.3, 1.0, 0.2), L(rain, 1.95, 3.9, 1.0, 0.85), R(rain, 1.95, -3.7, 0.9, 0.1), R(rain, 1.95, 0.2, 0.95, 0.45), R(rain, 2.0, 3.5, 1.0, 0.7),
    palm(3.8, -1.3, 0.95, 0.2), palm(-8.0, 2.6, 1.05, 0.8), rain(-5.3, 3.0, 1.05, 0.35), rain(-7.9, -3.8, 1.1, 0.55), tree(-4.6, -3.3, 0.9, 0.9), rain(8.1, 4.0, 1.1, 0.25), tree(4.6, 3.6, 0.9, 0.6), tree(-7.3, 4.1, 1.0, 0.3),
    L(umbrella, 0.78, -1.9, AMBER), L(umbrella, 0.80, 2.5, SKYB), L(umbrella, 1.2, 0.3, CORAL), R(umbrella, 0.78, -2.5, TEAL), R(umbrella, 0.80, 1.4, CORAL), R(umbrella, 1.2, 2.0, AMBER),
    L(lamp, 0.25, -2.6), L(lamp, 0.25, 0.9), L(lamp, 0.25, 3.3), R(lamp, 0.25, -3.2), R(lamp, 0.25, 0.4), R(lamp, 0.25, 2.8), R(bush, 0.5, 3.4, 0.5, 0.7), L(bush, 0.55, -3.5, 0.5, 0.92), L(bush, 0.55, 0.0, 0.5, 0.58), R(bush, 0.5, -0.5, 0.5, 0.8),
    L(bench, 0.6, 1.9, 1.45), R(bench, 0.62, -1.8, 1.65),
  ]),
  "english-c": world({ ...QUAY, ...C(0.62) }, (L, R) => [
    shops(-6.3, -2.2, 5, 0.65), shops(6.9, -2.3, 4, 0.22), shops(-6.5, 1.9, 5, 0.4), shops(6.7, 1.4, 5, 0.85),
    bridge(-5.02, SKYB),
    L(rain, 1.95, -3.7, 0.9, 0.9), L(rain, 1.95, -0.1, 0.95, 0.4), L(rain, 1.95, 3.8, 1.0, 0.65), R(rain, 1.95, -2.9, 0.9, 0.3), R(rain, 1.9, 0.5, 0.95, 0.75), R(rain, 1.95, 3.6, 1.0, 0.2),
    rain(-8.3, -0.3, 1.0, 0.6), palm(-3.9, 1.5, 0.95, 0.4), rain(8.2, 3.9, 1.1, 0.5), palm(5.0, 3.9, 1.0, 0.7), tree(4.9, -3.6, 0.9, 0.5), tree(-4.9, 4.1, 0.9, 0.15),
    L(umbrella, 0.78, -2.4, TEAL), L(umbrella, 0.80, 2.4, CORAL), L(umbrella, 1.2, -1.3, AMBER), R(umbrella, 0.78, -1.7, CORAL), R(umbrella, 0.80, 2.7, SKYB), R(umbrella, 1.2, -0.7, AMBER),
    L(lamp, 0.25, -3.1), L(lamp, 0.25, 0.3), L(lamp, 0.25, 3.0), R(lamp, 0.25, -2.5), R(lamp, 0.25, 0.2), R(lamp, 0.25, 3.3), L(bush, 0.5, 3.5, 0.5, 0.6), R(bush, 0.55, -3.4, 0.5, 0.8), L(bush, 0.55, -0.6, 0.5, 0.9), R(bush, 0.5, 2.0, 0.5, 0.55),
    R(bench, 0.6, -0.2, 1.65), L(bench, 0.62, 1.9, 1.45),
  ]),
};
export { rgb, S, C, HEARTLAND, MANGROVE, QUAY, CORAL, AMBER, SKYB, LEAF, PLUM, TEAL };
