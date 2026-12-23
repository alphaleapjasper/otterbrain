/** Kaki's poses. `t` runs 0..1 through one loop so a pose can also be animated. */
const TAU = Math.PI * 2;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const BASE = {
  uHandL: [-0.47, 0.60, 0.24], uElbowL: [-0.49, 0.78, 0.06],
  uHandR: [0.47, 0.60, 0.24], uElbowR: [0.49, 0.78, 0.06],
  uHead: [0, 0, 0], uBody: [0, 0, 1], uTail: [1.02, 0.52, -0.30],
  uEyes: 0, uLook: [0, 0], uMouth: 0, uBrow: 0, uProp: { int: 0 }, uWater: 0, uTurn: [0, 0, 0],
};
const breathe = (t) => 1 + 0.012 * Math.sin(t * TAU);

export const POSES = {
  wave: (t) => {
    const w = Math.sin(t * TAU * 2);
    return { ...BASE, uHandR: [0.80 + 0.10 * w, 1.42 - 0.02 * Math.abs(w), 0.22], uElbowR: [0.64, 1.02, 0.12], uHead: [0.02, 0, 0.07 + 0.02 * Math.sin(t * TAU)], uBody: [0, 0, breathe(t)], uTail: [1.02, 0.52 + 0.05 * Math.sin(t * TAU), -0.30], uMouth: 1 };
  },
  think: (t) => ({ ...BASE, uHandR: [0.27, 1.03, 0.56], uElbowR: [0.60, 0.80, 0.30], uHandL: [-0.12, 0.72, 0.44], uElbowL: [-0.52, 0.72, 0.20], uHead: [-0.06, -0.10, -0.10 + 0.03 * Math.sin(t * TAU)], uLook: [0.9, 1.4], uMouth: 4, uBrow: 0.8, uBody: [0, 0, breathe(t)] }),
  cheer: (t) => {
    const j = Math.max(0, Math.sin(t * TAU)); const land = Math.max(0, -Math.sin(t * TAU));
    return { ...BASE, uHandL: [-0.76, 1.52 + 0.06 * j, 0.10], uElbowL: [-0.64, 1.14, 0.06], uHandR: [0.76, 1.52 + 0.06 * j, 0.10], uElbowR: [0.64, 1.14, 0.06], uHead: [-0.10, 0, 0], uEyes: 1, uMouth: 1, uBody: [0, 0.20 * j, 1 + 0.05 * j - 0.07 * land], uTail: [1.02, 0.66 + 0.10 * j, -0.30] };
  },
  oops: (t) => ({ ...BASE, uHandL: [-0.56, 1.24, 0.56], uElbowL: [-0.70, 0.92, 0.26], uHandR: [0.56, 1.24, 0.56], uElbowR: [0.70, 0.92, 0.26], uHead: [0.05, 0.05 * Math.sin(t * TAU), 0.05], uEyes: 3, uMouth: 3, uBrow: -1, uTail: [0.98, 0.22, -0.30] }),
  proud: (t) => ({ ...BASE, uHandL: [-0.40, 0.66, 0.26], uElbowL: [-0.72, 0.80, 0.02], uHandR: [0.40, 0.66, 0.26], uElbowR: [0.72, 0.80, 0.02], uHead: [-0.10, 0, 0.03], uEyes: 1, uMouth: 0, uBody: [0, 0, 1.015 + 0.012 * Math.sin(t * TAU)] }),
  mark: (t) => ({ ...BASE, uHandL: [-0.46, 0.50, 0.50], uElbowL: [-0.60, 0.72, 0.20], uHandR: [0.36, 0.66 + 0.02 * Math.sin(t * TAU * 2), 0.60], uElbowR: [0.62, 0.70, 0.24], uHead: [0.10, 0.10, 0.03], uLook: [-0.8, -1.0], uMouth: 0, uProp: { int: 2 }, uBody: [0, 0, breathe(t)] }),
  teach: (t) => ({ ...BASE, uHandR: [0.70, 1.06 + 0.03 * Math.sin(t * TAU), 0.34], uElbowR: [0.60, 0.78, 0.20], uHandL: [-0.38, 0.66, 0.30], uElbowL: [-0.66, 0.80, 0.04], uHead: [0, -0.05, 0.05], uMouth: 1, uProp: { int: 1 }, uBody: [0, 0, breathe(t)] }),
  trophy: (t) => ({ ...BASE, uHandL: [-0.25, 2.12 + 0.03 * Math.sin(t * TAU), 0.02], uElbowL: [-0.70, 1.52, 0.00], uHandR: [0.25, 2.12 + 0.03 * Math.sin(t * TAU), 0.02], uElbowR: [0.70, 1.52, 0.00], uHead: [0.02, 0, 0], uEyes: 1, uMouth: 1, uProp: { int: 3 }, uBody: [0, 0, breathe(t)], uTail: [1.02, 0.66, -0.30] }),
  sleep: (t) => ({ ...BASE, uHandL: [-0.14, 0.72, 0.42], uElbowL: [-0.50, 0.76, 0.16], uHandR: [0.14, 0.72, 0.42], uElbowR: [0.50, 0.76, 0.16], uHead: [0.16, 0, 0.16], uEyes: 2, uMouth: 4, uBody: [0.05, 0, 1 + 0.02 * Math.sin(t * TAU)], uTail: [0.98, 0.20, -0.20] }),
  swim: (t) => {
    const s = Math.sin(t * TAU);
    return { ...BASE, uHandL: [-0.52, 1.03 + 0.05 * s, 0.42], uElbowL: [-0.58, 0.88, 0.16], uHandR: [0.52, 1.03 - 0.05 * s, 0.42], uElbowR: [0.58, 0.88, 0.16], uHead: [0.02, 0, 0.05 * s], uMouth: 0, uWater: 0.98 - 0.02 * Math.sin(t * TAU * 2) };
  },
};
export const WEAR = { none: 0, cap: 1, glasses: 2, scarf: 3, flower: 4, crown: 5 };
export { mix };
