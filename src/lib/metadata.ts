import type { Metadata } from "next";
import { getPreviewUrl, storage } from "@/lib/storage";
import { getSettings } from "@/modules/settings/service";

export const FALLBACK_SITE_NAME = "StockSync";

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

export interface PreviewSource {
  key: string;
  url: string;
  alt?: string | null;
}

export interface SiteBranding {
  siteName: string;
  logo: PreviewSource | null;
}

export interface SharePreview {
  title: string;
  description: string;
  url?: string;
  images?: PreviewSource[];
}

export async function getSiteBranding(): Promise<SiteBranding> {
  const settings = await getSettings().catch(() => null);
  const logoUrl = storage.getUrl(settings?.logoKey);

  return {
    siteName: settings?.businessName.trim() || FALLBACK_SITE_NAME,
    logo: settings?.logoKey && logoUrl ? { key: settings.logoKey, url: logoUrl } : null,
  };
}

const toOgImage = (image: PreviewSource, fallbackAlt: string) => {
  const previewUrl = getPreviewUrl(image.key);
  const alt = image.alt ?? fallbackAlt;

  return previewUrl
    ? {
        url: previewUrl,
        alt,
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        type: "image/jpeg",
      }
    : { url: image.url, alt };
};

export function sharePreview(
  branding: SiteBranding,
  page: SharePreview,
): Pick<Metadata, "openGraph" | "twitter"> {
  const hasOwnImages = Boolean(page.images?.length);

  const sources = hasOwnImages
    ? (page.images ?? [])
    : branding.logo
      ? [branding.logo]
      : [];

  const images = sources.map((image) =>
    toOgImage(image, hasOwnImages ? page.title : branding.siteName),
  );

  return {
    openGraph: {
      type: "website",
      siteName: branding.siteName,
      title: page.title,
      description: page.description,
      ...(page.url ? { url: page.url } : {}),
      ...(images.length ? { images } : {}),
    },
    twitter: {
      card: images.length ? "summary_large_image" : "summary",
      title: page.title,
      description: page.description,
      ...(images.length ? { images: images.map((image) => image.url) } : {}),
    },
  };
}
