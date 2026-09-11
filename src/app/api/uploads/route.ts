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
 * Server-side upload handler. The browser never sees storage credentials — it
 * posts the file here and gets back the stored key.
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new UnauthorizedError();

    const form = await request.formData();
    const file = form.get("file");
    const folderValue = String(form.get("folder") ?? "products");

    if (!(file instanceof File)) {
      throw new ValidationError("Attach a file to upload.");
    }
    if (!(folderValue in FOLDERS)) {
      throw new ValidationError("Unknown upload destination.");
    }

    const folder = folderValue as Folder;
    const config = FOLDERS[folder];

    if (!user.permissions.includes(config.permission)) {
      throw new ForbiddenError("You cannot upload files here.");
    }

    const allowed = config.image ? ALLOWED_IMAGE_TYPES : ALLOWED_ATTACHMENT_TYPES;
    if (!allowed.includes(file.type as never)) {
      throw new ValidationError(`Unsupported file type. Allowed: ${allowed.join(", ")}.`);
    }

    const maxBytes = config.image ? MAX_IMAGE_BYTES : MAX_ATTACHMENT_BYTES;
    if (file.size > maxBytes) {
      throw new ValidationError(
        `That file is too large. The limit is ${Math.round(maxBytes / 1024 / 1024)}MB.`,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let width: number | null = null;
    let height: number | null = null;

    if (file.type.startsWith("image/")) {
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

    const key = buildStorageKey(folder, file.type, file.name);
    const stored = await storage.upload({ key, body: buffer, contentType: file.type });

    return NextResponse.json({
      key: stored.key,
      url: stored.url,
      size: stored.size ?? file.size,
      mimeType: file.type,
      width,
      height,
    });
  } catch (error) {
    return apiError(error);
  }
}
