# Pic Converter release candidate verification

The release candidate was verified on December 6, 2026 on Windows with Node.js 22.18.0, npm 10.9.3, Next.js 15.5.29, Vitest 5.1.2 and Playwright 1.65.2.

## Installation and production build

| Check | Observed result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Passed from the updated lockfile |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm run build` | Passed. Next.js generated all 20 static build entries |
| `npm start` | Passed via the Playwright production server |
| Application routes | All 15 application routes plus robots and sitemap returned successful responses |

Webpack reported circular chunk-runtime hashing warnings and a cache snapshot warning in the Windows sandbox. Next.js also reported that the standalone TypeScript ESLint configuration does not include its framework plugin. Independent lint and typecheck passed. The tested production workflows loaded their worker and WASM assets. The project uses Vercel's Next.js build path and requires no backend connection or secrets. Verification used local production serving.

## Automated tests

| Suite | Observed result |
| --- | --- |
| `npm test` | 16 passed |
| `npm run test:e2e` with the installed Chrome channel | 29 passed |
| `PIC_TEST_MATRIX=1 npm run test:e2e` | 7 passed |

Chrome verified file signatures for PNG, WebP, JPEG, AVIF, BMP and ICO. The suite also checked HEIC, TIFF and SVG input, JPEG 4:4:4 sampling, original-byte delivery, exact verification, GPS removal without rotating the display, 16-bit PNG and ICC retention, inspection at 7680 × 4320, worker cancellation, fallback Canvas, heatmap PNG export, ZIP entry names, service-worker updates, offline WebP and the mobile layout.

The smoke matrix ran a local JPEG-to-verified-PNG flow and overflow/error checks in installed Chrome and Edge, Playwright Chromium, Firefox and WebKit, and the Playwright Pixel 7 and iPhone 13 viewport/device configurations. Physical Android and iPhone devices and shipping Safari were outside this test run. The browser matrix is a smoke check. Format-specific tests ran in Chrome.

The codec-only AVIF investigation used two synthetic 32 × 32 RGBA patterns. Direct libavif round trips matched all 1,024 pixels in both patterns, including one with partial alpha. Verified Lossless AVIF remains unavailable pending browser color and alpha round-trip validation.

## Security and privacy review

- `npm audit` and `npm audit --omit=dev` reported zero known vulnerabilities after the patched PostCSS override. This is a registry snapshot.
- The reviewed runtime network path fetches same-origin application assets. The browser smoke suite observed no cross-origin HTTP requests during conversion, and the SVG regression checked that a remote reference was blocked.
- Workers receive local Blob data. JPEG/PNG metadata modifications and ZIP assembly occur in the browser. The service worker caches only allowed same-origin documents and assets.
- Source inspection found no upload endpoint, analytics client or matches for the checked private-key and credential patterns. No environment variables are required for normal operation.

See the [README](README.md) for deployment steps and known limitations, and the [file change list](CHANGES.md) for the source inventory.

