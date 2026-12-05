# Search engine submission guide

Do these after the production deploy is verified. None of this guarantees indexing or rankings; it only tells search
engines the pages exist.

## Google Search Console

1. Add the property if it isn't there yet: Domain property `shareanything.top` (verified with a DNS TXT record) or
   URL-prefix `https://shareanything.top/`. Adding a DNS record is a DNS change: do it yourself in Cloudflare.
2. Sitemaps → submit `https://shareanything.top/sitemap.xml`. It should show 14 discovered URLs.
3. URL Inspection → paste each new page → Request indexing (there's a daily limit; do the five new pages first):
   `/password-protected-notepad`, `/pastebin-alternative`, `/share-documents-online`, `/online-clipboard`, `/wetransfer-alternative`.
4. After a week or two: Pages report (indexed / not indexed and why) and Performance (queries and impressions per page).

## Bing Webmaster Tools (already verified)

- Sitemaps: the sitemap is already submitted; Bing re-reads it.
- IndexNow runs automatically after each production deploy that changes public pages; check the CI step output.
- URL Inspection for the new pages if they don't appear within a few days.

## Structured data checks

- https://search.google.com/test/rich-results with `https://shareanything.top/`, `/faq`, `/how-it-works`
- https://validator.schema.org/ with the same URLs

Expect: no errors. FAQ/HowTo rich results may not show in Google regardless (STRUCTURED_DATA_REPORT.md).

## Other

- `llms.txt` is at https://shareanything.top/llms.txt for AI assistants that read it; it isn't a ranking factor.
- `robots.txt` welcomes the major search and AI crawlers on public pages only; notes and files stay blocked.
