import { NextResponse } from "next/server";
import { apiError } from "@/lib/http/route";
import { getSessionUser } from "@/lib/auth/session";
import { ForbiddenError, UnauthorizedError, ValidationError } from "@/lib/http/errors";
import {
  ALLOWED_ATTACHMENT_TYPES,
  ALLOWED_IMAGE_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_IMAGE_BYTES,
  buildStorageKey,
  readImageDimensions,
  storage,
} from "@/lib/storage";
import { fetchRemoteImage } from "@/lib/storage/remote";
import { isKeyReferenced } from "@/lib/storage/references";

const FOLDERS = {
  products: { permission: "product.update", image: true },
  categories: { permission: "category.manage", image: true },
  brands: { permission: "brand.manage", image: true },
  expenses: { permission: "expense.manage", image: false },
  settings: { permission: "settings.manage", image: true },
} as const;

type Folder = keyof typeof FOLDERS;

const MIN_IMAGE_DIMENSION = 64;
const MAX_IMAGE_DIMENSION = 8000;

/**
 * Releases bytes an editor discarded before they were ever saved. A key that a
 * record still owns is kept: dropping an image from a form and then abandoning
 * that form must not destroy the live image, and the owning record's update
 * already deletes what it releases.
 */
export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new UnauthorizedError();

    const key = new URL(request.url).searchParams.get("key")?.trim();
    if (!key) throw new ValidationError("A storage key is required.");

    const folderValue = key.split("/")[0] ?? "";
    if (!(folderValue in FOLDERS) || key.includes("..")) {
      throw new ValidationError("Unknown upload destination.");
    }

    const config = FOLDERS[folderValue as Folder];
    if (!user.permissions.includes(config.permission)) {
      throw new ForbiddenError("You cannot remove files here.");
    }

    if (await isKeyReferenced(key)) {
      return NextResponse.json({ deleted: false, reason: "in_use" });
    }

    await storage.delete(key).catch(() => undefined);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return apiError(error);
  }
}

/**
 * Server-side upload handler. The browser never sees storage credentials — it
 * posts the file here and gets back the stored key.
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new UnauthorizedError();

    const form = await request.formData();
    const file = form.get("file");
    const sourceUrl = form.get("url");
    const folderValue = String(form.get("folder") ?? "products");

    if (!(folderValue in FOLDERS)) {
      throw new ValidationError("Unknown upload destination.");
    }

    const folder = folderValue as Folder;
    const config = FOLDERS[folder];

    if (!user.permissions.includes(config.permission)) {
      throw new ForbiddenError("You cannot upload files here.");
    }

    let buffer: Buffer;
    let contentType: string;
    let originalName: string;

    if (file instanceof File) {
      const allowed = config.image ? ALLOWED_IMAGE_TYPES : ALLOWED_ATTACHMENT_TYPES;
      if (!allowed.includes(file.type as never)) {
        throw new ValidationError(
          `Unsupported file type. Allowed: ${allowed.join(", ")}.`,
        );
      }

      const maxBytes = config.image ? MAX_IMAGE_BYTES : MAX_ATTACHMENT_BYTES;
      if (file.size > maxBytes) {
        throw new ValidationError(
          `That file is too large. The limit is ${Math.round(maxBytes / 1024 / 1024)}MB.`,
        );
      }

      buffer = Buffer.from(await file.arrayBuffer());
      contentType = file.type;
      originalName = file.name;
    } else if (typeof sourceUrl === "string" && sourceUrl.trim()) {
      if (!config.image) {
        throw new ValidationError("Only images can be imported from a URL.");
      }
      const remote = await fetchRemoteImage(sourceUrl.trim());
      buffer = remote.buffer;
      contentType = remote.contentType;
      originalName = remote.fileName;
    } else {
      throw new ValidationError("Attach a file or provide an image URL.");
    }

    let width: number | null = null;
    let height: number | null = null;

    if (contentType.startsWith("image/")) {
      const dimensions = readImageDimensions(buffer);
      if (dimensions) {
        width = dimensions.width;
        height = dimensions.height;
        if (
          width < MIN_IMAGE_DIMENSION ||
          height < MIN_IMAGE_DIMENSION ||
          width > MAX_IMAGE_DIMENSION ||
          height > MAX_IMAGE_DIMENSION
        ) {
          throw new ValidationError(
            `Images must be between ${MIN_IMAGE_DIMENSION}px and ${MAX_IMAGE_DIMENSION}px on each side.`,
          );
        }
      }
    }

    const key = buildStorageKey(folder, contentType, originalName);
    const stored = await storage.upload({ key, body: buffer, contentType });

    return NextResponse.json({
      key: stored.key,
      url: stored.url,
      size: stored.size ?? buffer.byteLength,
      mimeType: contentType,
      width,
      height,
    });
  } catch (error) {
    return apiError(error);
  }
}
