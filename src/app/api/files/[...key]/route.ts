import { NextResponse } from "next/server";
import { storage } from "@/lib/storage";

/**
 * Serves stored files through the app, whichever driver is active.
 *
 * With R2 this means the bucket never has to be made public: objects are
 * streamed with the account's own credentials, so image URLs keep working
 * without exposing the bucket to the world. Set R2_PUBLIC_URL to an r2.dev
 * subdomain or custom domain to serve straight from Cloudflare's CDN instead —
 * `storage.getUrl` then stops pointing here.
 */

/**
 * The content type is derived from the key's extension, never from the metadata
 * the object store reports. A bucket is shared infrastructure: anything holding
 * the R2 token can write an object claiming `text/html`, and reflecting that on
 * the application's own origin would turn a stored file into stored XSS with
 * full same-origin access to the signed-in user's session.
 */
const INLINE_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
};

/** Safe to serve, but never rendered inline on this origin. */
const ATTACHMENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
};

const extensionOf = (key: string): string => {
  const match = /\.[a-z0-9]+$/i.exec(key);
  return match ? match[0].toLowerCase() : "";
};

/** Strips anything that could break out of the Content-Disposition quoting. */
const safeFilename = (key: string): string => {
  const base = key.split("/").pop() ?? "download";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100);
  return cleaned || "download";
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const objectKey = key.map((segment) => decodeURIComponent(segment)).join("/");

  if (!objectKey || objectKey.includes("..")) {
    return new NextResponse("Not found", { status: 404 });
  }

  const extension = extensionOf(objectKey);
  const inlineType = INLINE_TYPES[extension];
  const attachmentType = ATTACHMENT_TYPES[extension];

  // Unknown extensions are still served, but as an opaque download.
  const contentType = inlineType ?? attachmentType ?? "application/octet-stream";

  let object;
  try {
    object = await storage.getObject(objectKey);
  } catch (error) {
    console.error("[files] could not read object", objectKey, error);
    return new NextResponse("Upstream storage error", { status: 502 });
  }

  if (!object) return new NextResponse("Not found", { status: 404 });

  const securityHeaders = {
    // Stops the browser second-guessing the type we just pinned down.
    "x-content-type-options": "nosniff",
    // Belt and braces: even a served HTML document would have no privileges.
    "content-security-policy": "default-src 'none'; sandbox",
    "content-disposition": inlineType
      ? `inline; filename="${safeFilename(objectKey)}"`
      : `attachment; filename="${safeFilename(objectKey)}"`,
  };

  // Keys are content-addressed on upload, so a matching ETag is always current.
  const etag = object.etag;
  if (etag && request.headers.get("if-none-match") === etag) {
    object.body.cancel().catch(() => undefined);
    return new NextResponse(null, {
      status: 304,
      headers: { etag, ...securityHeaders },
    });
  }

  return new NextResponse(object.body as unknown as BodyInit, {
    headers: {
      "content-type": contentType,
      ...(object.contentLength !== undefined
        ? { "content-length": String(object.contentLength) }
        : {}),
      ...(etag ? { etag } : {}),
      "cache-control": "public, max-age=31536000, immutable",
      ...securityHeaders,
    },
  });
}
