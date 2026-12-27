# cdnjs pull request text

Repository: https://github.com/cdnjs/packages
Branch name: `add-receiptedit-widget`
File: `packages/r/receiptedit-widget.json` (copy of `cdnjs/packages/r/receiptedit-widget.json` in this folder)
Commit message (cdnjs format): `Add receiptedit-widget w/ npm auto-update`

## PR title

Add receiptedit-widget w/ npm auto-update

## PR body

This adds **receiptedit-widget**, a small browser library that puts a free receipt maker and invoice generator on any website: a "Make a receipt" button that opens the tool in a modal, an inline embed that sizes itself to the tool, receipt totals math (no network) and a US sales tax lookup by ZIP code from a free, keyless, CORS-enabled endpoint.

- npm: https://www.npmjs.com/package/receiptedit-widget
- Source: https://github.com/receiptedit/receiptedit-widget
- Homepage: https://receiptedit.com
- License: MIT (https://github.com/receiptedit/receiptedit-widget/blob/main/LICENSE)

Files (all from `dist/` in the npm package, built and minified upstream, so JS optimization is turned off):

- `receiptedit-widget.min.js` (default `filename`, UMD, sets `window.ReceiptEdit`)
- `receiptedit-widget.js` (UMD, not minified)
- `receiptedit-widget.mjs` and `receiptedit-widget.min.mjs` (ES modules)
- `receiptedit-widget.d.ts` (TypeScript types)

No runtime dependencies. The minified UMD file is about 19 KB (under 8 KB gzipped).

Popularity: <FILL IN at submission time: monthly npm downloads from https://api.npmjs.org/downloads/point/last-month/receiptedit-widget and GitHub stars>.
