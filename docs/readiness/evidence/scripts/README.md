# Test scripts behind the evidence

Stored as `.txt` so the project's TypeScript and ESLint runs (which cover the whole repository) don't pick them up.
To run one, copy it out and drop the `.txt` (for example `test.mjs.txt` → `test.mjs`). Several contain absolute paths from
the machine they ran on (the repository at `D:/New folder/ShareAnything`, a scratch folder, Chrome's install path); adjust
those first. They only ever ran against a local sandbox server or fakes, never against production data.

| Script | What it tests |
| --- | --- |
| `test.mjs` + `srv.mts` | file streaming: missing/unreadable file, read error mid-download, client abort, file deleted mid-download |
| `origin-unit.mts`, `origin-int.mjs` | upload Origin rules (unit matrix, then the real endpoint with production settings) |
| `wfsim.cjs` + `fakedeploy/` | GitHub Actions step conditions, purge, failure report, real deploy step with fake ssh |
| `run.mjs`, `run2.mjs`, `run3.mjs` | end-to-end features in Chrome (notes, chat, files, password, QR, PWA, admin) |
| `pages.mjs`, `appa11y.mjs` | public page sweep and axe on app screens |
| `lhrun.mjs` | Lighthouse runs |
| `contrast.cjs`, `contrast-preview.mjs` | WCAG contrast values and the before/after screenshots |
