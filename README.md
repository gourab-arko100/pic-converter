# Pic Converter

<img src="public/icon.svg" width="48" height="48" alt="Pic Converter logo">

**Convert with confidence. Preserve every possible detail.**

Pic Converter is a browser-local image workspace for format conversion, compression, editing and inspection. It can compare every decoded pixel in the source and export, report visual similarity separately, and process a batch without uploading its contents.

**GitHub description**  
Privacy-first image conversion and editing in your browser, with real pixel verification, WebAssembly codecs, batch downloads, and offline support.

## Start locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To serve an optimized build, run:

```sh
npm run build
npm start
```

## Formats

| Format | Import | Export |
| --- | --- | --- |
| PNG | Yes | PNG and optional OxiPNG optimization |
| WebP | Yes | Lossy and lossless libwebp |
| JPEG | Yes | MozJPEG, with quality 100 and 4:4:4 sampling in Maximum Quality |
| AVIF | Yes | libavif |
| BMP | Browser-supported variants | 24-bit BMP with a chosen background |
| ICO | Browser-supported variants | PNG-backed ICO up to 256 px per side |
| HEIC / HEIF | Supported libheif variants | — |
| TIFF | Supported UTIF variants, first page | — |
| GIF | Still frame | — |
| SVG | Sanitized raster import | — |

Output is checked for the selected file signature before it is exposed as a download. The default conversion keeps the decoded dimensions. Animated or multi-image imports produce a single still image.

## Workspaces

| Workspace | What it does |
| --- | --- |
| Convert and Compress | Choose verified lossless PNG or WebP, maximum-quality encoding, or smart compression with an optional KiB target |
| Resize | Pixel or percentage sizing, fit/contain/cover/stretch, presets, live thumbnail preview, and explicit upscaling |
| Crop | Drag the crop region, enter coordinates as percentages, or apply a preset/custom aspect ratio |
| Rotate and Flip | Quarter turns, custom angles, horizontal and vertical flips, and live preview |
| Compare | View either image, split the images or place them side by side, zoom and pan, inspect source RGBA values, and generate a sensitivity-adjustable, downloadable PNG difference heatmap |
| Batch | Per-image output formats and names, queue status, cancellation, retry, individual downloads, and ZIPs |
| Metadata | Inspect EXIF, GPS, embedded profiles, bit depth and detectable gamut. Remove EXIF GPS, EXIF, XMP, supported JPEG IPTC, or known private blocks without re-encoding |
| Favicon | Multi-entry ICO, PNG icon sizes, and HTML integration included in a ZIP |
| Watermark and Base64 | Optional text/image overlay, Data URL encoding, copying, text download and decoding |

## How verification works

The browser applies EXIF orientation during native decode where supported. The comparison uses two 8-bit sRGB RGBA buffers, produced by decoding the input and independently decoding the encoded output. Exact matching checks all four channels. A pixel counts as matching only when all of its channels match. The canvas pipeline may normalize RGB under fully transparent pixels and round partly transparent colors. Verification covers the resulting representation, including whatever transparent RGB values it exposes.

The heatmap uses the maximum absolute RGBA channel difference at each aligned pixel, scaled by the sensitivity and clipped at 255. Dark slate marks equal pixels. Purple through yellow shows increasing differences. Equal decoded dimensions are required.

The Verified Lossless badge requires lossless PNG or WebP encoding, matching dimensions and exact equality. A lossy encoding can coincidentally match a simple image in this representation. Its result can show “Exact pixel match” without receiving the Verified Lossless badge.

MSE averages the squared channel difference across RGBA. PSNR uses an 8-bit peak of 255. SSIM averages scores over non-overlapping 8×8 luminance windows composited on white. Resolution-changing edits keep their new dimensions and report that source-aligned pixel metrics are unavailable. SSIM and exact matching are reported independently.

Smart Compression offers Balanced, Small File and Custom encoder presets. Custom can search encoder quality settings when a lossy export exceeds the target. It preserves the selected dimensions and reports an unmet target. An optimized image can be larger than its input, particularly when changing formats. That increase appears in the size comparison.

## Architecture

- `app/` contains statically generated Next.js App Router pages, route metadata, robots and sitemap.
- `components/` contains the responsive workspace, queue, settings, previews and utilities.
- `lib/image.ts` handles input signatures, size checks and SVG sanitization.
- `lib/raster-input.ts` and `lib/heic.worker.ts` handle sanitized SVG rasterization and cancellable HEIC decode.
- `lib/image.worker.ts`, `lib/engine.ts` and `lib/transforms.ts` perform decoding, transformation, lazy WASM encoding and analysis off the UI thread where supported.
- `lib/quality.ts`, `lib/difference.ts`, `lib/color.ts` and `lib/metadata.ts` handle metrics, heatmaps, color inspection and container metadata edits.
- `public/sw.js` caches visited workspaces and loaded same-origin codec assets. Each production build stamps a new cache revision.
- `tests/` contains unit and production browser tests with deterministic synthetic image fixtures.

The stack uses strict TypeScript, React, Next.js, Tailwind CSS, Lucide, React Dropzone, next-themes, jSquash codec bundles, heic-to, UTIF, Exifr and JSZip. There are no required secrets, API keys, databases or accounts.

## Privacy and offline use

Image bytes, metadata, previews and exports stay in the browser. The app keeps images in memory for the active workspace. Local storage holds preferences. The service worker caches app resources only. Ordinary hosting logs can record page, script and codec requests. SVG imports use an element and attribute allowlist and do not load remote resources. The runtime uses one worker per conversion, terminates cancelled workers, and applies input and decoded-image safety budgets.

Use the browser’s install option where available. For reliable offline use, open the installed app online and run the desired tool once after the service worker takes control. Offline reloads can use cached routes and codecs. The browser can evict its cache. A new worker waits for confirmation while a workspace is open. Download any open results before choosing **Update and reload**.

## Tests

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

Playwright starts the production build on port 3134. Set `PIC_TEST_MATRIX=1` for the engine and viewport smoke suite. The release candidate passed 16 unit tests, 29 Chrome end-to-end tests and 7 engine and viewport smoke checks. See [VERIFICATION.md](VERIFICATION.md) for the commands, production build results and browser scope. An installed Chrome can be selected with `PIC_TEST_BROWSER=chrome`. Browser tests check file signatures, alpha and lossless results, dimensions, EXIF orientation, cancellation, metadata removal, ZIP downloads, themes, mobile layout and offline WebP. The tests create synthetic patterns and use committed synthetic HEIC, TIFF and JPEG fixtures.

## Deploy to Vercel

Import this directory as the root of a Vercel project, select the Next.js framework preset and deploy with Node.js 22 or newer. Use `npm run build` as the build command so the service-worker revision is stamped. Keep the default Next.js output settings. Vercel supplies its own deployment hostname for canonical URLs, robots and sitemap when available. A deployment outside Vercel can set its public origin in `lib/site-url.ts`. Production browser tests exercise same-origin worker and WASM requests using `npm start`.

## Browser support and limitations

- Use a modern browser with WebAssembly, Web Workers, OffscreenCanvas and createImageBitmap for the full feature set. Basic PNG, BMP and ICO Canvas fallback is limited to 4 megapixels and uses the UI thread. The browser matrix tests Windows browser engines and emulated viewports. Physical mobile devices and shipping Safari need separate validation.
- Raster re-encoding uses 8-bit sRGB and can normalize wide-gamut or higher-precision pixels. Compatible same-format byte-copy exports preserve everything. Native PNG optimization retains the original file when the optimized candidate changes protected color chunks, source sample depth, animation, or verified decoded pixels. Profile-name gamut detection is indicative, and some containers lack detectable color information.
- Metadata cleanup edits known JPEG/PNG headers and retains color-profile blocks. EXIF removal keeps a minimal orientation tag when needed. GPS-only removal targets EXIF GPS fields. Independently stored location fields, unsupported IPTC layouts, and nonstandard metadata carriers require separate handling.
- Lossless AVIF remains unexposed. Direct libavif checks matched two deterministic 8-bit patterns, including partial alpha. This did not establish a reliable browser decode and color round trip.
- Decode support depends on the file variant. SVG is limited to the allowed element and attribute set. TIFF reads the first supported page. Browser-native orientation may vary outside JPEG and PNG. HEIF grids, auxiliary images and specialist camera variants may decode differently or fail.
- Image processing uses a 160 MiB input budget, a 40-megapixel canvas budget and a 16,384-pixel per-axis maximum. Decoder and browser memory limits can be lower. ZIP generation needs memory for the successful output files. Some container variants expose reliable size only during decoding.
- Preview comparison uses scaled thumbnails until full-resolution mode is selected. Dragging crop updates a source-aligned rectangle. Transforms and JPEG conversions re-encode the raster. Frame-preserving transforms and lossless JPEG editing remain future work.
- Offline coverage depends on resources cached during prior use. The service worker requires HTTPS or localhost.
- The interface uses Tailwind and project CSS components. It does not rely on generated shadcn/ui components, Zustand, Framer Motion or Pica.

## Third-party notices

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and the included [license files](licenses/). The npm lockfile identifies exact dependency versions.

## Future work

Expand color-managed high-bit-depth re-encoding, validate physical devices, and add lossless JPEG transforms where the source permits them.

