import { createReadStream } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type {
  ListedObject,
  SignedUpload,
  SignedUploadInput,
  StorageService,
  StoredObject,
  StoredObjectBody,
  UploadInput,
} from "@/lib/storage/types";

const MIME_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

const ROOT = path.join(process.cwd(), ".uploads");

const resolve = (key: string): string => {
  const target = path.join(ROOT, key);
  if (!target.startsWith(ROOT)) throw new Error("Invalid storage key.");
  return target;
};

/*
 * Every filesystem call below is marked `turbopackIgnore`.
 *
 * The paths are computed at runtime, so Turbopack's static analysis gives up and
 * traces the entire project into the server bundle — shipping all source files
 * and the whole public folder with the deployment. Access here is always scoped
 * under `.uploads/` by `resolve()`, which also blocks traversal, so opting out of
 * tracing is safe and keeps builds small.
 */

/**
 * Filesystem driver used when R2 credentials are absent so local development and
 * self-hosted single-server deployments work out of the box.
 */
export const localStorage: StorageService = {
  name: "local",

  async upload({ key, body, contentType }: UploadInput): Promise<StoredObject> {
    const target = resolve(key);
    await mkdir(/* turbopackIgnore: true */ path.dirname(target), { recursive: true });
    await writeFile(/* turbopackIgnore: true */ target, body);
    return {
      key,
      url: localStorage.getUrl(key) as string,
      size: body.byteLength,
      mimeType: contentType,
    };
  },

  async delete(key: string): Promise<void> {
    if (!key) return;
    await rm(/* turbopackIgnore: true */ resolve(key), { force: true });
  },

  async deleteMany(keys: string[]): Promise<void> {
    await Promise.all(keys.filter(Boolean).map((key) => localStorage.delete(key)));
  },

  async list(prefix = ""): Promise<ListedObject[]> {
    const walk = async (dir: string): Promise<ListedObject[]> => {
      const entries = await readdir(/* turbopackIgnore: true */ dir, {
        withFileTypes: true,
      }).catch(() => []);

      const found: ListedObject[] = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          found.push(...(await walk(full)));
          continue;
        }
        const info = await stat(/* turbopackIgnore: true */ full).catch(() => null);
        if (!info?.isFile()) continue;
        found.push({
          key: path.relative(ROOT, full).split(path.sep).join("/"),
          size: info.size,
          lastModified: info.mtime,
        });
      }
      return found;
    };

    const objects = await walk(ROOT);
    return prefix ? objects.filter((object) => object.key.startsWith(prefix)) : objects;
  },

  async getObject(key: string): Promise<StoredObjectBody | null> {
    let target: string;
    try {
      target = resolve(key);
    } catch {
      return null;
    }

    try {
      const info = await stat(/* turbopackIgnore: true */ target);
      if (!info.isFile()) return null;
      return {
        body: Readable.toWeb(
          createReadStream(/* turbopackIgnore: true */ target),
        ) as ReadableStream<Uint8Array>,
        contentType:
          MIME_TYPES[path.extname(target).toLowerCase()] ?? "application/octet-stream",
        contentLength: info.size,
        lastModified: info.mtime,
      };
    } catch {
      return null;
    }
  },

  getUrl(key: string | null | undefined): string | null {
    if (!key) return null;
    if (/^https?:\/\//i.test(key)) return key;
    return `/api/files/${key.split("/").map(encodeURIComponent).join("/")}`;
  },

  async replace(
    oldKey: string | null | undefined,
    input: UploadInput,
  ): Promise<StoredObject> {
    const stored = await localStorage.upload(input);
    if (oldKey && oldKey !== input.key) {
      await localStorage.delete(oldKey).catch(() => undefined);
    }
    return stored;
  },

  async createSignedUpload({ key }: SignedUploadInput): Promise<SignedUpload> {
    // The local driver has no presigning; uploads go through the server route.
    return {
      key,
      uploadUrl: "/api/uploads",
      publicUrl: localStorage.getUrl(key) as string,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    };
  },
};

export const localStorageRoot = ROOT;
