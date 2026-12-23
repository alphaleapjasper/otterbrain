import type { ChatImage } from "./tutor/types";

export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_EDGE = 1568; // Long edge that keeps vision quality without wasting tokens.

export class ImageError extends Error {}

/** Decode, rotate, downscale and re-encode as JPEG in the browser. */
export async function prepareImage(file: File, rotateQuarterTurns = 0): Promise<ChatImage> {
  if (!file.type.startsWith("image/")) throw new ImageError("That file isn't a picture.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ImageError("That picture is too large. Try one under 12 MB.");

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new ImageError("We couldn't open that picture.");
  });
  return renderBitmap(bitmap, rotateQuarterTurns);
}

export function rotateImage(image: ChatImage, quarterTurns: number): Promise<ChatImage> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = async () => {
      try {
        const bitmap = await createImageBitmap(el);
        resolve(await renderBitmap(bitmap, quarterTurns));
      } catch (e) {
        reject(e);
      }
    };
    el.onerror = () => reject(new ImageError("We couldn't rotate that picture."));
    el.src = image.src;
  });
}

async function renderBitmap(bitmap: ImageBitmap, quarterTurns: number): Promise<ChatImage> {
  const turns = ((quarterTurns % 4) + 4) % 4;
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const swap = turns % 2 === 1;
  const canvas = document.createElement("canvas");
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("Your browser couldn't process the picture.");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turns * Math.PI) / 2);
  ctx.drawImage(bitmap, -w / 2, -h / 2, w, h);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return {
    id: crypto.randomUUID(),
    src: dataUrl,
    base64: dataUrl.slice(dataUrl.indexOf(",") + 1),
    width: canvas.width,
    height: canvas.height,
  };
}

/** Wraps a JPEG data URL we made ourselves (e.g. a marked question) as a chat image. */
export async function imageFromDataUrl(dataUrl: string): Promise<ChatImage> {
  const el = new Image();
  el.src = dataUrl;
  await el.decode();
  return {
    id: crypto.randomUUID(),
    src: dataUrl,
    base64: dataUrl.slice(dataUrl.indexOf(",") + 1),
    width: el.naturalWidth,
    height: el.naturalHeight,
  };
}
