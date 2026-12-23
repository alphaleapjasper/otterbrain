import "server-only";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import {
  catalogSchema,
  manifestSchema,
  toPublicPaper,
  type Manifest,
  type PaperMeta,
  type PublicPaper,
} from "./schema";

/**
 * Where paper content lives. Today it is the local `content/papers` folder;
 * a Supabase Storage version can implement the same interface later.
 */
export interface PaperCatalog {
  list(): Promise<PaperMeta[]>;
  manifest(id: string): Promise<Manifest | null>;
  pageFile(id: string, index: number): Promise<{ bytes: Buffer; type: string } | null>;
}

const ROOT = path.join(process.cwd(), "content", "papers");
const ID = /^[a-z0-9-]{3,80}$/;
const TYPES: Record<string, string> = { ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };

/** The samples are in git. Papers you add yourself are listed in the local file, which isn't. */
const LISTS = ["index.json", "index.local.json"];

async function readList(name: string): Promise<PaperMeta[]> {
  const raw = await readFile(path.join(ROOT, name), "utf8").catch(() => "[]");
  try {
    return catalogSchema.parse(JSON.parse(raw));
  } catch (e) {
    console.error(`content/papers/${name} is invalid`, e instanceof Error ? e.message.slice(0, 400) : e);
    return [];
  }
}

class FileCatalog implements PaperCatalog {
  private manifests = new Map<string, Promise<Manifest | null>>();

  async list(): Promise<PaperMeta[]> {
    const listed = (await Promise.all(LISTS.map(readList))).flat();
    // School papers stay out of git, so a deployed copy may not have them. List only what can be opened.
    const here = await Promise.all(listed.map((p) => !p.available || access(path.join(ROOT, p.id, "manifest.json")).then(() => true, () => false)));
    return listed.filter((_, i) => here[i]);
  }

  manifest(id: string): Promise<Manifest | null> {
    if (!ID.test(id)) return Promise.resolve(null);
    const cached = this.manifests.get(id);
    if (cached && process.env.NODE_ENV === "production") return cached;
    const loading = readFile(path.join(ROOT, id, "manifest.json"), "utf8")
      .then((raw) => {
        const parsed = manifestSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) {
          console.error(`Paper ${id} manifest is invalid`, parsed.error.issues.slice(0, 3));
          return null;
        }
        return parsed.data;
      })
      .catch(() => null);
    this.manifests.set(id, loading);
    return loading;
  }

  async pageFile(id: string, index: number) {
    const m = await this.manifest(id);
    const page = m?.pages[index];
    if (!m || !page) return null;
    // Page paths are relative to the paper folder and may not climb out of it.
    const dir = path.join(ROOT, id);
    const file = path.resolve(dir, page.src);
    if (!file.startsWith(dir + path.sep)) return null;
    const type = TYPES[path.extname(file).toLowerCase()];
    if (!type) return null;
    const bytes = await readFile(file).catch(() => null);
    return bytes ? { bytes, type } : null;
  }
}

export const catalog: PaperCatalog = new FileCatalog();

export const pageUrl = (id: string) => (index: number) => `/api/papers/${id}/pages/${index}`;

export async function publicPaper(id: string): Promise<PublicPaper | null> {
  const m = await catalog.manifest(id);
  return m ? toPublicPaper(m, pageUrl(id)) : null;
}
