# Monetization research (research only: nothing here is built or switched on)

Date: 6 December 2026. Status: proposal for the owner. No ads, accounts, plans, checkout or payment code exist in the
app, and none should be added without an explicit decision. The free, no-account workflow stays exactly as it is.

Policy statements below are from general knowledge of the programs as of mid-2026, not a fresh read of each policy page.
**Check each one against the official page before acting on it** (links at the end).

## 1. Advertising (Google AdSense)

### Where ads could go, and where they must never go

| Surface | Ads? | Why |
| --- | --- | --- |
| The 14 public pages (`/`, guides, `/faq`, `/privacy`, `/terms`) | Possible, sparingly | Original content written by the site owner. Still, these pages exist to start a note; ads above the first call to action would cost conversions and could slow LCP. |
| Note pages `/<name>` (editor, chat, files tab) | **Never** | User-generated, unmoderated content: AdSense makes the publisher responsible for content next to ads, and one abusive note could suspend the whole account. Ads next to an editor also invite accidental clicks, which the policies forbid. |
| Password-protected notes, lock screen | **Never** | Private content; also a page "without publisher content". |
| File pages `/f/<id>`, raw files | **Never** | User uploads, unmoderated, and noindex. |
| `/start`, `/new`, admin, error pages | **Never** | No publisher content, or navigation/utility screens. |

### Eligibility and requirements to check first
- **Content and policy fit**: AdSense reviews the whole site. Notes are noindex and blocked in robots.txt, which helps, but
  the reviewer can still open them. Moderation exists (blocked words, admin removal); document it before applying.
- **ads.txt** at `https://shareanything.top/ads.txt` with the publisher ID (and an `Allow: /ads.txt` line in robots.ts).
- **Consent**: for visitors in the EEA, UK and Switzerland, Google requires a Google-certified consent management
  platform using IAB TCF v2.2 before personalised ads; non-personalised or limited ads still need a consent decision.
  US state privacy laws (for example California) need a "Do not sell or share" path. India's DPDP Act needs clear,
  specific consent notices. Today the site sets no ad or tracking cookies (Cloudflare Web Analytics is cookie-free),
  so any ad tag means rewriting the privacy policy and adding a consent banner.
- **Region or age rules**: some programs have extra conditions for new sites in certain countries. Confirm on the
  AdSense eligibility page for the owner's country (India) before applying.

### Performance and privacy cost (estimate, not measured)
An AdSense tag typically adds several third-party scripts and requests, raises TBT and can shift layout (CLS) unless slots
reserve their height. If ads go in, give them fixed-height containers, load them after the main content, and keep
them off mobile first screens. Re-run Lighthouse and watch field INP/CLS afterwards.

## 2. Plans (Free / Pro / Team): options, not decisions

Rules: the free workflow (open a link, write, share, files up to the current limits, password lock) stays free and
account-free. Paid plans only add things; they never take features away from free notes. No "fake" plan buttons or
checkout pages until billing is real.

| Plan | Who it's for | Possible additions (only what the code could support) |
| --- | --- | --- |
| Free (today) | Everyone | Current limits: 100 MB per file, 500 MB and 300 files per note, password lock, chat, live editing |
| Pro (idea) | People who use it daily | Higher file and per-note limits (they're already settings: `SHAREANYTHING_MAX_FILE_MB`, `SHAREANYTHING_NOTE_QUOTA_MB`), note expiry they control, list of "my notes" across devices, no ads if ads ever exist |
| Team (idea) | Small groups | Shared space of notes, member management, admin-style removal for their own notes, priority support |

Pricing, limits and plan names need demand evidence first (for example a waitlist question on `/faq`), not guesses.

## 3. Entitlements and billing architecture (for later)

Design so that free use needs no account and paid features are checked on the server only.

1. **Accounts stay optional.** A paid user signs in (email magic link or passkey); anonymous notes keep working.
   Existing owner secrets and recovery codes can link anonymous notes to an account later.
2. **Entitlement store on the server**: `account → plan, limits {maxFileMb, noteQuotaMb, …}, valid_until`. One function,
   `limitsFor(noteId, account?)`, replaces the global `FILE_LIMITS` reads in `server/file-store.ts`, defaulting to
   today's free limits. The browser never decides limits; it only displays what the server returns (it already reads
   them from the usage API).
3. **Billing provider** (Stripe or, for Indian cards and UPI, Razorpay) with hosted checkout, so card data never touches
   the server. A signed webhook updates the entitlement store; the app reads only the store. Idempotent webhook
   handling, and a daily reconciliation job against the provider.
4. **Downgrade behaviour**: nothing is deleted. Notes above free limits become read-and-download-only for new
   uploads until the user is back under the limit or renews.
5. **Feature flags**: every paid feature behind a server flag, so it can ship dark and be tested on staging first.
6. **Legal and policy**: new Terms sections (billing, refunds, cancellation), invoice/GST handling for India, and a
   privacy policy update for account data.

## Sources to check before acting
- AdSense Program policies: https://support.google.com/adsense/answer/48182
- Google Publisher Policies (including user-generated content): https://support.google.com/publisherpolicies/answer/10502938
- AdSense eligibility requirements: https://support.google.com/adsense/answer/9724
- Consent management platform requirement (EEA/UK/CH): https://support.google.com/adsense/answer/13554116
- ads.txt guide: https://support.google.com/adsense/answer/12171612
