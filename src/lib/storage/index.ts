import { randomBytes } from "node:crypto";
import { env, isStorageConfigured } from "@/lib/env";
import { localStorage } from "@/lib/storage/local";
import { r2Storage } from "@/lib/storage/r2";
import type { StorageService } from "@/lib/storage/types";

export type { StorageService, StoredObject } from "@/lib/storage/types";

export const storage: StorageService =
  env.storage.driver === "local" || !isStorageConfigured() ? localStorage : r2Storage;

export const storageDriverName = storage.name;

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const ALLOWED_ATTACHMENT_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  "application/pdf",
] as const;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export function getPreviewUrl(key: string | null | undefined): string | null {
  if (!key || /^https?:\/\//i.test(key)) return null;
  return `/api/og/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export function buildStorageKey(folder: string, mimeType: string, name?: string): string {
  const ext = EXTENSIONS[mimeType] ?? "bin";
  const stamp = new Date().toISOString().slice(0, 10);
  const id = randomBytes(8).toString("hex");
  const safeName = name
    ? `-${name
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .slice(0, 40)}`
    : "";
  return `${folder}/${stamp}/${id}${safeName}.${ext}`;
}

/** Reads the intrinsic pixel dimensions out of a raw image buffer header. */
export function readImageDimensions(
  buffer: Buffer,
): { width: number; height: number } | null {
  if (buffer.length < 24) return null;

  // PNG
  if (buffer.readUInt32BE(0) === 0x89504e47) {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }

  // GIF
  if (buffer.toString("ascii", 0, 3) === "GIF") {
    return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
  }

  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset < buffer.length - 9) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      const isSof =
        marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof) {
        return {
          height: buffer.readUInt16BE(offset + 5),
          width: buffer.readUInt16BE(offset + 7),
        };
      }
      offset += 2 + buffer.readUInt16BE(offset + 2);
    }
    return null;
  }

  // WEBP (VP8X / VP8 / VP8L)
  if (
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    const format = buffer.toString("ascii", 12, 16);
    if (format === "VP8X") {
      return {
        width: 1 + buffer.readUIntLE(24, 3),
        height: 1 + buffer.readUIntLE(27, 3),
      };
    }
    if (format === "VP8 ") {
      return {
        width: buffer.readUInt16LE(26) & 0x3fff,
        height: buffer.readUInt16LE(28) & 0x3fff,
      };
    }
    if (format === "VP8L") {
      const bits = buffer.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
  }

  return null;
}
