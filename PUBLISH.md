# Publishing receiptedit-widget (owner steps)

Built and tested 2026-12-27. Nothing has been published, pushed or filed: no npm release, no GitHub repository, no cdnjs pull request. This folder is a local git repository with one branch (`main`) and no remote.

## What was checked

| Check | Result |
| --- | --- |
| `npm test` (build, 2 TypeScript checks, unit tests, headless Chromium tests) | 44 of 44: 35 unit tests (totals 12, url 8, salesTax 8, build 7) and 9 browser tests; both type checks clean. Without `RECEIPTEDIT_SITE_REPO` the site contract test skips (43 pass, 1 skip) |
| `npm run test:live` (read-only, no key, no documents) | 5 of 5: ZIP sales tax (98101, ZIP+4, Oregon 0%, unknown ZIP), CORS headers, `totals()` equal to `POST /api/v1/receipts/totals` and `/invoices/totals` for 9 inputs each, embed pages framable, the real receipt maker and invoice generator loading in the inline embed and the modal |
| Contract test against the site's own `parseEmbedParams` (`RECEIPTEDIT_SITE_REPO=<site checkout> npm run test:unit`) | pass: every value the widget sends is read back unchanged, every one of the 39 embed currencies works and no other currency is accepted |
| cdnjs package file against cdnjs's schema (rebuilt from `cdnjs/tools` `packages/schema.go`) and path rule | pass |
| npm tarball (`npm pack --dry-run`) | 9 files: `dist/` (4 JS, 2 type files), README, LICENSE, package.json |

Sizes (raw / gzip level 9): `receiptedit-widget.min.js` 19,033 B / 7,697 B, `receiptedit-widget.min.mjs` 18,247 B / 7,395 B, `receiptedit-widget.js` 32,850 B / 9,495 B, `receiptedit-widget.mjs` 30,200 B / 9,022 B. A test keeps every file under 10 KB gzipped.

## Names

Checked read-only with `npm view` on 2026-12-27:

- `receiptedit-widget`: **free** (404).
- `receiptedit`: taken by our own API client (version 1.0.0), so this package uses a different name and does not clash with it. The client exports a `ReceiptEdit` class for Node and bundlers; this widget sets a `ReceiptEdit` browser global only when the page has none, and always sets `ReceiptEditWidget`.
- `@receiptedit/widget` and `receiptedit-embed`: also free, if a scoped name is preferred.

## 1. GitHub repository `receiptedit/receiptedit-widget`

Use the official `receiptedit` GitHub account (token per command, never a personal account).

1. Create a public repository `receiptedit/receiptedit-widget`, description: `Free receipt maker and invoice generator widget for any website, with receipt totals and US sales tax by ZIP code.`, website `https://receiptedit.com`, topics `receipt`, `receipt-maker`, `invoice-generator`, `sales-tax`, `widget`, `javascript`.
2. From this folder: `git remote add origin https://github.com/receiptedit/receiptedit-widget.git`, then `git push -u origin main`.
3. Tag the release: `git tag v1.0.0 && git push origin v1.0.0`, and create a GitHub release from the tag with the text from `CHANGELOG.md`.

`package.json` already points `repository`, `bugs` and the cdnjs file at this repository. If the repository gets a different name, change those three places.

## 2. npm

1. Sign in to (or create) the npm account on hello@receiptedit.com with two-factor auth.
2. `npm install && npm test && npm run test:live`.
3. `npm publish --access public` (`prepublishOnly` runs the full test again).
4. Check: `npm view receiptedit-widget`, https://www.npmjs.com/package/receiptedit-widget, and the CDN links that work right away with no review:
   - https://cdn.jsdelivr.net/npm/receiptedit-widget@1/dist/receiptedit-widget.min.js (the README uses this one)
   - https://unpkg.com/receiptedit-widget@1/dist/receiptedit-widget.min.js

Later, publishing from GitHub Actions with npm provenance (Trusted Publishing) is better than a token on a laptop; it is optional for a first release.

## 3. cdnjs

### Popularity rule (stated clearly)

cdnjs only adds new libraries that meet a **minimum popularity: 800 npm downloads per month, or (normally) 200 GitHub stars**, at the maintainers' discretion. Sources: `CONTRIBUTING.md` in https://github.com/cdnjs/packages ("New libraries are required to meet a basic popularity level ... For NPM packages, the base level for popularity is 800 downloads or more per month. For GitHub repositories the requirement is normally 200 stars."), the library request issue template (same numbers), and the CI checker (`cdnjs/tools`, `util/const.go`: `MinNpmMonthlyDownloads = 800`, `MinGitHubStars = 200`). The CI check fails outright if the package is not on npm yet, and warns when it is under both thresholds; the maintainers then decide. A brand new package will be under both, so **do not open the PR on publish day**: wait until https://api.npmjs.org/downloads/point/last-month/receiptedit-widget shows 800 or more (or the repository has 200 stars). Until then jsDelivr and unpkg serve the package with no review.

### Steps once the package qualifies

1. Fork https://github.com/cdnjs/packages with the `receiptedit` GitHub account, and create a branch `add-receiptedit-widget` (not `master`).
2. Add `packages/r/receiptedit-widget.json` with exactly the contents of `cdnjs/packages/r/receiptedit-widget.json` in this folder. The path rule is `packages/<first letter>/<name>.json`.
3. Commit with the message `Add receiptedit-widget w/ npm auto-update`.
4. Open the pull request with the title and body in `cdnjs/PR.md`; fill in the download count and star count.
5. The PR's CI runs `checker lint` and `checker show-files`. Fix anything it annotates.
6. After merge, cdnjs's auto-update runs about once an hour and copies the 10 newest npm versions. Files then appear at `https://cdnjs.cloudflare.com/ajax/libs/receiptedit-widget/1.0.0/receiptedit-widget.min.js` and the library page at https://cdnjs.com/libraries/receiptedit-widget. New npm versions are picked up automatically from then on.

About the package file: `source` is `npm`, `basePath` is `dist`, and `files` are `*.js`, `*.mjs` and `*.d.ts` (cdnjs serves `js`, `mjs` and `ts`; the `.d.mts` file is left out because `mts` is not on cdnjs's extension list). `optimization.js` is `false` because the package ships its own minified files. `homepage` is `https://receiptedit.com`. On a current cdnjs library page (canvas-confetti, checked 2026-12-27) the homepage link is rendered as `rel="noopener noreferrer"`, with no `nofollow`.

## 4. Server changes

- **CORS for `salesTax()`: none needed.** Live headers on 2026-12-27: `GET https://receiptedit.com/api/v1/sales-tax/zip/98101` returns `access-control-allow-origin: *`, and the `OPTIONS` preflight returns 204 with `GET` allowed. The response also says `x-ratelimit-policy: Free for any use with attribution; please cache responses for 24 hours`; the widget caches each ZIP for 24 hours and the README asks sites to show the attribution.
- **Embed framing: none needed.** `/embed/receipt-maker` and `/embed/invoice-generator` answer 200 with `frame-ancestors *` and no `X-Frame-Options`. Note that `frame-ancestors *` only matches http(s) pages, so the tools cannot be framed from `file://` pages or opaque origins (fine for real websites).
- **Items and customer prefill: needs a site change if wanted.** The embedded tools accept only `currency`, `paper`, `accent`, `tax`, the seller's `name`, `address`, `email`, `phone`, `website`, `logo`, plus `site` and `credit` (`src/lib/embed/embedContract.mjs`). They do not read line items or the buyer, and the full receipt maker only imports items from the same-origin invoice handoff. So `ReceiptEdit.open()` prefills the seller details, currency, tax rate, paper and color, but **not** `items` or `customer`; the widget does not pretend to (it has no such options). To support it, the embed would need, for example, a one-time `postMessage` from `window.parent` (`{ source: 'receiptedit-host', type: 'prefill', items, buyer }`) read by `EmbedShell` and validated with the same rules as `POST /api/v1/receipts`; a query string is a poor fit because the embed ignores query strings over 8,192 characters. The widget could then add `items` and `customer` options in a 1.1 release.

## Files

```
receiptedit-widget/
  src/index.js          library source (ES module)
  src/umd.js            script tag entry: sets up data-receiptedit elements on load
  src/index.d.ts        types (ESM); the build also writes a CommonJS/global version
  scripts/build.mjs     esbuild: dist/*.mjs, dist/*.js (UMD), minified copies, types
  dist/                 built files (committed, so the repository matches the npm package)
  examples/index.html   demo of every feature
  test/unit/            node:test: totals, url, salesTax (stand-in fetch), build checks
  test/browser/         node:test + Playwright Chromium: examples/index.html with a stand-in receiptedit.com
  test/live/            read-only checks against https://receiptedit.com (RECEIPTEDIT_LIVE=1)
  test/types/           tsc checks for import, require and the script tag global
  cdnjs/                cdnjs package file and pull request text
```
