import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, SITE_INDEXABLE, absoluteUrl } from "@/lib/site";

/** The public pages only (never notes). Empty on staging. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_INDEXABLE) return [];
  const lastModified = new Date();
  return PUBLIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified,
    changeFrequency: "monthly",
    priority: page.path === "/" ? 1 : page.path === "/privacy" || page.path === "/terms" ? 0.3 : 0.7,
  }));
}
