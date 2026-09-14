import { NextResponse } from "next/server";
import type { MetadataRoute } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { storage } from "@/lib/storage";
import { getSettings } from "@/modules/settings/service";

const FALLBACK_NAME = "StockSync";
const FALLBACK_DESCRIPTION =
  "Inventory, sales, purchasing and financials for small and medium businesses.";
const SHORT_NAME_LIMIT = 12;

type ManifestIcon = NonNullable<MetadataRoute.Manifest["icons"]>[number];

const LOGO_MIME_TYPES: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

const BUNDLED_ICONS: ManifestIcon[] = [
  { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  {
    src: "/icons/icon-maskable-192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "maskable",
  },
  {
    src: "/icons/icon-maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
];

function toShortName(name: string): string {
  if (name.length <= SHORT_NAME_LIMIT) return name;

  let short = "";
  for (const word of name.split(/\s+/)) {
    const next = short ? `${short} ${word}` : word;
    if (next.length > SHORT_NAME_LIMIT) break;
    short = next;
  }

  return short || name.slice(0, SHORT_NAME_LIMIT);
}

function logoIcon(logoKey: string | null): ManifestIcon[] {
  const src = storage.getUrl(logoKey);
  if (!logoKey || !src) return [];

  const [path] = logoKey.split("?");
  const extension = path?.split(".").pop()?.toLowerCase() ?? "";
  const type = LOGO_MIME_TYPES[extension];

  return [{ src, sizes: "any", purpose: "any", ...(type ? { type } : {}) }];
}

async function buildManifest(): Promise<MetadataRoute.Manifest> {
  const [user, settings] = await Promise.all([
    getSessionUser().catch(() => null),
    getSettings().catch(() => null),
  ]);

  const businessName = settings?.businessName.trim();
  const displayName = user && businessName ? businessName : FALLBACK_NAME;

  return {
    id: "/dashboard",
    name: `${displayName} — Business Manager`,
    short_name: toShortName(displayName),
    description:
      user && businessName
        ? `Inventory, sales, purchasing and financials for ${businessName}.`
        : FALLBACK_DESCRIPTION,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#101014",
    theme_color: "#101014",
    categories: ["business", "productivity", "finance"],
    orientation: "any",
    icons: [...logoIcon(settings?.logoKey ?? null), ...BUNDLED_ICONS],
    shortcuts: [
      {
        name: "New sale",
        short_name: "Sale",
        url: "/dashboard/sales/new",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Products",
        short_name: "Products",
        url: "/dashboard/products",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Inventory",
        short_name: "Stock",
        url: "/dashboard/inventory",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}

export async function GET() {
  const manifest = await buildManifest();

  return NextResponse.json(manifest, {
    headers: {
      "content-type": "application/manifest+json",
      "cache-control": "private, no-store",
    },
  });
}
