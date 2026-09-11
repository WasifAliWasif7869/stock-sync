import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type {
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

/**
 * Filesystem driver used when R2 credentials are absent so local development and
 * self-hosted single-server deployments work out of the box.
 */
export const localStorage: StorageService = {
  name: "local",

  async upload({ key, body, contentType }: UploadInput): Promise<StoredObject> {
    const target = resolve(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body);
    return {
      key,
      url: localStorage.getUrl(key) as string,
      size: body.byteLength,
      mimeType: contentType,
    };
  },

  async delete(key: string): Promise<void> {
    if (!key) return;
    await rm(resolve(key), { force: true });
  },

  async deleteMany(keys: string[]): Promise<void> {
    await Promise.all(keys.filter(Boolean).map((key) => localStorage.delete(key)));
  },

  async getObject(key: string): Promise<StoredObjectBody | null> {
    let target: string;
    try {
      target = resolve(key);
    } catch {
      return null;
    }

    try {
      const info = await stat(target);
      if (!info.isFile()) return null;
      return {
        body: Readable.toWeb(
          createReadStream(target),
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
