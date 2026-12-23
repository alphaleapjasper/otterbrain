import { cropRect, strokePath, strokesIn, type Stroke } from "./crop";
import type { PublicPaper, PublicQuestion } from "./schema";
import { LINE_HEIGHT, noteBounds, notesIn, type TextNote } from "./text-notes";

const images = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = images.get(src);
  if (cached) return cached;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
  images.set(src, p);
  p.catch(() => images.delete(src));
  return p;
}

/**
 * Draws one question's box from its page with the student's ink on top and
 * returns it as a JPEG data URL (long edge ≤ 1568 px).
 */
export async function renderQuestionCrop(
  paper: PublicPaper,
  q: PublicQuestion,
  strokes: readonly Stroke[],
  notes: readonly TextNote[] = [],
): Promise<string> {
  const page = paper.pages[q.page];
  const img = await loadImage(page.src);
  const rect = cropRect(q.box, img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = rect.width;
  canvas.height = rect.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.width, rect.height);

  // Strokes are in the manifest's page coordinates; the image may be a different size.
  const toImage = img.naturalWidth / page.width;
  const out = rect.width / rect.sw;
  ctx.setTransform(toImage * out, 0, 0, toImage * out, -rect.sx * out, -rect.sy * out);
  for (const s of strokesIn(strokes, rect, toImage)) {
    ctx.globalAlpha = s.tool === "highlighter" ? 0.38 : 1;
    ctx.fillStyle = s.color;
    ctx.fill(new Path2D(strokePath(s)));
  }
  // Typed text boxes, in the same font the student saw.
  ctx.globalAlpha = 1;
  ctx.textBaseline = "middle";
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  for (const n of notesIn(notes, q.box, page.width, page.height)) {
    const b = noteBounds(n);
    ctx.font = `${n.size}px ${family}`;
    const lines = n.text.split("\n");
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(b.x, b.y, Math.max(...lines.map((l) => ctx.measureText(l).width)) + n.size * 0.4, b.h);
    ctx.fillStyle = n.color;
    lines.forEach((line, i) => ctx.fillText(line, n.x, n.y + (i + 0.5) * n.size * LINE_HEIGHT));
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}

export const base64Of = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);
