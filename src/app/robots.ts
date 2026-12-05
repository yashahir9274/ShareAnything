import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, SITE_INDEXABLE, absoluteUrl } from "@/lib/site";

/**
 * Notes live at any /<name>, so crawlers get an allow-list: the public pages (exact match, `$`) and the files
 * they need to render. Everything else, every note, file page and the start screen, stays blocked.
 * Staging (SITE_INDEXABLE off) blocks everything.
 */

// Search engines and AI assistants named explicitly, so it's clear they're welcome on the public pages.
const CRAWLERS = [
  "*",
  "Googlebot",
  "Bingbot",
  "Google-Extended",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "Applebot-Extended",
  "DuckAssistBot",
  "meta-externalagent",
  "Amazonbot",
];

const ASSETS = [
  "/_next/static/",
  "/_next/image",
  "/opengraph-image",
  "/twitter-image",
  "/icon",
  "/apple-icon",
  "/favicon.ico",
  "/logo.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
  "/llms.txt",
  "/sitemap.xml",
  // IndexNow key file (deploy/production/indexnow.sh): search engines fetch it to confirm our submissions.
  "/e8ca7222a4b9c00c003f189942132a0f.txt",
];

export default function robots(): MetadataRoute.Robots {
  if (!SITE_INDEXABLE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      {
        userAgent: CRAWLERS,
        allow: [...PUBLIC_PAGES.map((page) => `${page.path}$`), ...ASSETS],
        disallow: "/",
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/"),
  };
}
