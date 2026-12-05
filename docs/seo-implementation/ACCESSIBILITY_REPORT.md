# Accessibility report

Scope: the public pages. The note app itself wasn't redesigned; its known issue is listed at the end.

## Colour contrast (WCAG 2.2 AA: 4.5:1 for normal text)

| Element | Before | After | Change |
|---|---|---|---|
| "Start a note" button text on coral (header, articles, home) | white: 3.07:1 light theme, 2.82:1 dark | `--on-accent` #1a0f0b: 6.12:1 light, 6.67:1 dark | Text colour only; the coral button stays |
| Home H1 eyebrow "Free online notepad" (coral text on light background) | 2.73:1 | `--accent-text` #b93a16: 5.07:1 (dark theme keeps #ff6b47 at 6.61:1) | Slightly deeper coral, same size and weight |
| Home step numbers (on soft coral circles) | 2.62:1 | 4.86:1 | Same as above |
| Body and caption text (`--ink-muted`) | 5.19:1 light, 7.62:1 dark | unchanged | Already passed |

Ratios computed with the WCAG relative-luminance formula from the CSS token values.

## Keyboard and focus

Tested on `/pastebin-alternative` (local production build): Tab moves through the logo, How it works, FAQ and
Start a note in order; the focused link shows a 2 px coral outline (`:focus-visible` true). FAQ questions are native
`<details>` elements and open with Enter or Space.

## Structure

- Every public page has exactly one H1 (checked on all 14 pages).
- New Q&A sections use H2 → H3 in order; device sections on the phone-to-PC page are H3 under an H2.
- Every screenshot has descriptive alt text and a visible caption; decorative step numbers are `aria-hidden`.
- Link text names the destination ("set a password", "sending files without an account"); no "click here" (checked by script).

## Touch targets

No small non-inline link targets in the page content (script check: none under 24 px tall outside running text).
Inline links in paragraphs are exempt under WCAG 2.5.8.

## Lighthouse accessibility scores

See PERFORMANCE_BEFORE_AFTER.md (scores are recorded there with the performance numbers).

## Not done / remaining

- **In-app buttons** (inside notes: Share, Copy link, Upload, Save & share) still use white text on coral, 3.07:1
  (light) / 2.82:1 (dark). Changing them is a visual change to the app, outside this SEO task's "don't redesign" limit.
  Recommended follow-up: use `text-on-accent` there too. Owner decision.
- Not tested with a screen reader (NVDA, VoiceOver) or with Windows high-contrast mode.
