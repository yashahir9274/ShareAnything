# Structured data

All JSON-LD was parsed from the rebuilt pages (local production build) with a JSON parser: **every block parsed, no errors.**
Not yet run through Google's Rich Results Test or the Schema.org validator against the live site — do that after
deploy (SEARCH_ENGINE_SUBMISSION_GUIDE.md).

| Page | Types |
|---|---|
| `/` | Organization, WebSite, WebApplication (one `@graph`, linked by `@id`) |
| `/how-it-works`, `/share-text-between-phone-and-pc` | BreadcrumbList, HowTo |
| `/faq` | BreadcrumbList, FAQPage |
| every other public page | BreadcrumbList |

## Organization (new)

Only owner-confirmed facts: name **ShareAnything**, URL **https://shareanything.top/**, email and support contact
**contact@shareanything.top**, logo `https://shareanything.top/icon-512.png` (512 × 512, the existing app icon).

Not included because they aren't confirmed or don't exist yet: `sameAs` profiles, founder, address, phone, founding
date, ratings, reviews, registration numbers. Add `sameAs` in `organizationJsonLd()` (`src/lib/site.ts`) only after the
official profiles exist and link back to the site.

## Notes

- FAQPage and HowTo are kept because they describe the page accurately, not for rich results: Google shows FAQ rich
  results only for a small set of authoritative sites and no longer shows HowTo results. They still help other engines and
  assistants read the page.
- The new Q&A sections on feature pages are plain HTML headings and paragraphs, with no FAQPage markup, to avoid
  repeating the same structured data across pages.
- WebApplication keeps `offers.price: 0` (confirmed free) and has no `aggregateRating` (there are no reviews).
