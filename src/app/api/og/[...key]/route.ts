import { NextResponse } from "next/server";
import sharp from "sharp";
import { storage } from "@/lib/storage";
import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from "@/lib/metadata";

const OG_FALLBACK_BACKGROUND = { r: 16, g: 16, b: 20 };
const OG_QUALITY = 80;

const SOURCE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif"]);

const extensionOf = (key: string): string => {
  const match = /\.[a-z0-9]+$/i.exec(key);
  return match ? match[0].toLowerCase() : "";
};

async function dominantColour(source: Buffer) {
  try {
    const { dominant } = await sharp(source).stats();
    return dominant;
  } catch {
    return OG_FALLBACK_BACKGROUND;
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const objectKey = key.map((segment) => decodeURIComponent(segment)).join("/");

  if (!objectKey || objectKey.includes("..")) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (!SOURCE_EXTENSIONS.has(extensionOf(objectKey))) {
    return new NextResponse("Not found", { status: 404 });
  }

  let object;
  try {
    object = await storage.getObject(objectKey);
  } catch (error) {
    console.error("[og] could not read object", objectKey, error);
    return new NextResponse("Upstream storage error", { status: 502 });
  }

  if (!object) return new NextResponse("Not found", { status: 404 });

  let card: Buffer;
  try {
    const source = Buffer.from(await new Response(object.body).arrayBuffer());
    const background = await dominantColour(source);

    card = await sharp(source)
      .resize(OG_IMAGE_WIDTH, OG_IMAGE_HEIGHT, { fit: "contain", background })
      .flatten({ background })
      .jpeg({ quality: OG_QUALITY, progressive: true })
      .toBuffer();
  } catch (error) {
    console.error("[og] could not render preview", objectKey, error);
    return new NextResponse("Could not render preview", { status: 502 });
  }

  return new NextResponse(new Uint8Array(card), {
    headers: {
      "content-type": "image/jpeg",
      "content-length": String(card.byteLength),
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
