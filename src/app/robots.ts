import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products"],
        disallow: ["/dashboard", "/api", "/login", "/invoices"],
      },
    ],
    sitemap: `${env.appUrl}/sitemap.xml`,
  };
}
