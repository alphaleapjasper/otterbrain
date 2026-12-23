import { getStroke } from "perfect-freehand";

/** One ink stroke, in the page's own pixel coordinates (the manifest's width × height). */
export interface Stroke {
  id: string;
  tool: "pen" | "highlighter";
  color: string;
  size: number;
  points: [number, number, number][];
}

export const MAX_EDGE = 1568;

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  /** Output size, scaled so the long edge is at most MAX_EDGE. */
  width: number;
  height: number;
}

/** Turns a normalised question box into a pixel crop of an image of the given size. */
export function cropRect(box: readonly [number, number, number, number], imgW: number, imgH: number, maxEdge = MAX_EDGE): CropRect {
  const sx = Math.max(0, Math.floor(box[0] * imgW));
  const sy = Math.max(0, Math.floor(box[1] * imgH));
  const sw = Math.max(1, Math.min(imgW - sx, Math.ceil(box[2] * imgW)));
  const sh = Math.max(1, Math.min(imgH - sy, Math.ceil(box[3] * imgH)));
  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  return { sx, sy, sw, sh, width: Math.round(sw * scale), height: Math.round(sh * scale) };
}

/** Strokes that touch a crop, so only relevant ink is drawn. */
export function strokesIn(strokes: readonly Stroke[], rect: Pick<CropRect, "sx" | "sy" | "sw" | "sh">, scale = 1): Stroke[] {
  const x0 = rect.sx / scale;
  const y0 = rect.sy / scale;
  const x1 = (rect.sx + rect.sw) / scale;
  const y1 = (rect.sy + rect.sh) / scale;
  return strokes.filter((s) => s.points.some(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1));
}

const PEN_OPTIONS = { thinning: 0.55, smoothing: 0.5, streamline: 0.45, simulatePressure: true } as const;

/** perfect-freehand outline of a stroke, as an SVG path. */
export function strokePath(stroke: Pick<Stroke, "points" | "size" | "tool">, last = true): string {
  const realPressure = stroke.points.some(([, , p]) => p !== 0.5);
  const outline = getStroke(stroke.points, {
    size: stroke.size,
    ...PEN_OPTIONS,
    thinning: stroke.tool === "highlighter" ? 0 : PEN_OPTIONS.thinning,
    simulatePressure: !realPressure,
    last,
  });
  if (!outline.length) return "";
  const d = outline.reduce<string[]>((acc, [x0, y0], i, arr) => {
    const [x1, y1] = arr[(i + 1) % arr.length];
    acc.push(`${x0.toFixed(1)},${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)},${((y0 + y1) / 2).toFixed(1)}`);
    return acc;
  }, ["M", `${outline[0][0].toFixed(1)},${outline[0][1].toFixed(1)}`, "Q"]);
  return `${d.join(" ")} Z`;
}

/** True when any stroke on the page touches the question box. */
export function hasInkIn(strokes: readonly Stroke[], box: readonly [number, number, number, number], pageW: number, pageH: number): boolean {
  return strokesIn(strokes, cropRect(box, pageW, pageH)).length > 0;
}
