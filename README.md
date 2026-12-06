# Pic Converter

<img src="public/icon.svg" width="80" height="80" alt="Pic Converter Logo">

### Convert with confidence. Preserve every possible detail.

A privacy-first, browser-based image conversion, optimization, and editing platform powered by professional WebAssembly codecs, real pixel-level quality verification, and advanced image processing technologies.

Pic Converter processes images entirely on the user's device, eliminating the need for server-side uploads, external processing APIs, or cloud storage.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?style=flat-square&logo=webassembly&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel)
![Privacy](https://img.shields.io/badge/Processing-Client_Side-16A34A?style=flat-square)

---

## Overview

Pic Converter is designed to make professional image processing accessible directly from a web browser.

Unlike conventional online image converters that rely on remote servers, Pic Converter uses client-side processing and WebAssembly-powered codecs to perform image conversion, compression, editing, metadata management, and quality analysis locally.

The application combines an intuitive workspace with advanced image-processing capabilities, allowing users to control output quality, preserve original dimensions, compare image differences, and verify lossless conversion through actual decoded pixel analysis.

## Key Features

### Image Conversion

- Convert between multiple popular image formats.
- Professional WebAssembly-powered image encoding.
- Verified lossless PNG and WebP conversion.
- Maximum-quality JPEG encoding using MozJPEG.
- JPEG 4:4:4 chroma sampling in Maximum Quality mode.
- Original resolution preservation by default.
- Transparency preservation in compatible formats.
- Automatic input and output file signature validation.

### Image Compression

- Lossless PNG optimization using OxiPNG.
- Configurable lossy compression.
- Balanced, Small File, and Custom compression presets.
- Target file-size optimization.
- Original and converted file-size comparison.
- Compression savings calculation.
- No unintended resolution reduction.

### Advanced Quality Verification

Pic Converter analyzes actual decoded image data instead of relying on estimated quality percentages.

Available metrics include:

- Exact pixel matching.
- Matching pixel percentage.
- Structural Similarity Index Measure (SSIM).
- Peak Signal-to-Noise Ratio (PSNR).
- Mean Squared Error (MSE).
- Resolution verification.
- Transparency analysis.
- File-size comparison.

A Verified Lossless result is awarded only when a supported lossless encoding produces matching dimensions and exact decoded pixel equality.

### Image Comparison

- Interactive before-and-after comparison.
- Side-by-side image previews.
- Split-view comparison.
- Synchronized zoom and pan.
- Full-resolution inspection.
- Pixel-level RGBA inspection.
- Sensitivity-adjustable pixel difference heatmap.
- Downloadable heatmap visualization.

### Image Editing

- Custom image resizing.
- Percentage-based resizing.
- Aspect-ratio controls.
- Fit, contain, cover, and stretch modes.
- Interactive image cropping.
- Preset and custom crop ratios.
- Image rotation.
- Horizontal and vertical flipping.
- Text and image watermarks.

### Batch Processing

- Multiple image uploads.
- Individual image conversion settings.
- Custom output filenames.
- Conversion queue management.
- Processing status indicators.
- Cancellation and retry support.
- Duplicate filename handling.
- Individual image downloads.
- Combined ZIP downloads.

### Metadata Management

- EXIF metadata inspection.
- GPS information detection.
- ICC color profile detection.
- Image bit-depth inspection.
- Detectable color gamut information.
- Selective GPS removal.
- Supported EXIF, XMP, and IPTC removal.
- Privacy-focused metadata cleanup.
- Container-level metadata editing without pixel re-encoding for supported operations.

### Additional Utilities

- Favicon generator.
- Multi-entry ICO generation.
- PNG favicon size exports.
- Favicon integration HTML.
- Base64 image encoding and decoding.
- Data URL generation.
- Image metadata inspection.

### Progressive Web App

- Installable application on supported browsers.
- Offline access to previously cached tools.
- Service Worker-based asset caching.
- Cached WebAssembly codec resources.
- Application update notifications.
- Responsive desktop and mobile layouts.
- Light, dark, and system themes.

---

## Supported Image Formats

| Format | Import | Export | Processing |
| --- | --- | --- | --- |
| PNG | Yes | Yes | Lossless and OxiPNG optimization |
| JPEG / JPG | Yes | Yes | MozJPEG encoding |
| WebP | Yes | Yes | Lossless and lossy encoding |
| AVIF | Yes | Yes | libavif encoding |
| BMP | Yes* | Yes | 24-bit bitmap export |
| ICO | Yes* | Yes | PNG-backed icon export |
| HEIC / HEIF | Yes* | No | Supported libheif decoding |
| TIFF | Yes* | No | First supported image page |
| GIF | Yes | No | Still-frame extraction |
| SVG | Yes* | No | Sanitized rasterization |

\* Support depends on the image variant and browser capabilities.

Animated and multi-image formats are imported as a single still image.

---

## Conversion Modes

| Mode | Description |
| --- | --- |
| Verified Lossless | Supported lossless PNG and WebP encoding with exact decoded pixel verification |
| Maximum Quality | High-quality encoding with original dimensions and maximum supported encoder settings |
| Smart Compression | Configurable compression presets and optional target file-size optimization |

Standard JPEG encoding is inherently lossy, even at its highest quality setting.

Pic Converter does not misrepresent maximum-quality JPEG as guaranteed lossless conversion.

---

## How Image Quality Verification Works

```mermaid
flowchart TD
    A[Original Image] --> B[Validate Input]
    B --> C[Decode Source Pixels]
    C --> D[Apply Selected Transformations]
    D --> E[Encode Output Image]
    E --> F[Validate Output Signature]
    F --> G[Decode Output Pixels]
    C --> H[Pixel-Level Comparison]
    G --> H
    H --> I[Quality Metrics]
    H --> J[Pixel Difference Heatmap]
    I --> K[Conversion Result]
    J --> K
    K --> L[Download Image]
```

The quality verification engine independently decodes the source and converted images into comparable 8-bit sRGB RGBA pixel buffers.

It then evaluates the decoded image data to determine exact pixel equality, structural similarity, and measurable differences.

| Metric | Purpose |
| --- | --- |
| Exact Pixel Match | Determines whether decoded pixels are identical |
| Matching Pixels | Percentage of pixels with identical RGBA values |
| SSIM | Measures structural and perceptual similarity |
| PSNR | Measures reconstruction quality relative to pixel error |
| MSE | Measures average squared pixel-channel differences |
| Difference Heatmap | Visualizes the location and magnitude of pixel differences |

SSIM and exact pixel equality are reported independently.

Verification applies to the decoded pixel representation, not necessarily the original encoded bytes, embedded metadata, native color space, or higher-precision sample values.

Resolution-changing operations cannot receive direct source-aligned pixel comparison metrics.

---

## Technology Stack

### Frontend

| Technology | Purpose |
| --- | --- |
| Next.js 15 | Application framework and routing |
| React 19 | Interactive user interface |
| TypeScript | Type-safe application development |
| Tailwind CSS | Responsive styling |
| Lucide React | Interface icons |
| React Dropzone | Drag-and-drop file uploads |
| next-themes | Theme management |

### Image Processing

| Technology | Purpose |
| --- | --- |
| WebAssembly | Browser-based image codec execution |
| MozJPEG | Professional JPEG encoding |
| OxiPNG | Lossless PNG optimization |
| libwebp | WebP encoding and decoding |
| libavif | AVIF encoding and decoding |
| jSquash | Browser-compatible WebAssembly codec integration |
| heic-to | HEIC and HEIF decoding |
| UTIF | TIFF decoding |
| Exifr | Image metadata extraction |
| Canvas API | Image manipulation and rasterization |
| OffscreenCanvas | Off-main-thread image processing |
| Web Workers | Background processing and cancellation |
| JSZip | Batch image archive generation |

### Testing and Deployment

| Technology | Purpose |
| --- | --- |
| Vitest | Unit testing |
| Playwright | End-to-end and browser testing |
| ESLint | Code quality |
| Service Workers | Offline application functionality |
| Vercel | Application hosting and deployment |

---

## Application Architecture

```mermaid
flowchart LR
    A[User Interface] --> B[File Validation]
    B --> C[Processing Queue]
    C --> D[Web Workers]
    D --> E[Image Processing Engine]
    E --> F[WebAssembly Codecs]
    F --> G[Quality Verification]
    G --> H[Image Preview]
    G --> I[Download Manager]
    I --> J[Individual Files]
    I --> K[ZIP Archive]
```

The application follows a modular, client-side architecture that separates interface components, image-processing logic, codec execution, quality analysis, and file management.

Expensive image-processing operations are delegated to Web Workers where supported, reducing the workload on the main interface thread.

### Project Structure

```text
Pic-Converter/
├── app/
│   ├── [tool]/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── robots.ts
│   ├── sitemap.ts
│   └── style.css
├── components/
│   ├── edit-controls.tsx
│   ├── heatmap.tsx
│   ├── install.tsx
│   ├── preview.tsx
│   ├── providers.tsx
│   ├── quality-panel.tsx
│   ├── settings-panel.tsx
│   ├── shell.tsx
│   ├── utilities.tsx
│   └── workspace.tsx
├── lib/
│   ├── client.ts
│   ├── color.ts
│   ├── containers.ts
│   ├── difference.ts
│   ├── engine.ts
│   ├── heic.worker.ts
│   ├── image.ts
│   ├── image.worker.ts
│   ├── metadata.ts
│   ├── png-preserve.ts
│   ├── quality.ts
│   ├── raster-input.ts
│   └── transforms.ts
├── public/
├── scripts/
├── tests/
├── licenses/
├── package.json
├── package-lock.json
├── README.md
├── VERIFICATION.md
└── THIRD_PARTY_NOTICES.md
```

---

## Privacy and Security

Pic Converter is built around a privacy-first architecture.

- Image processing takes place locally in the browser.
- Images and extracted metadata are not uploaded to remote processing servers.
- No account or authentication is required.
- No external image-processing API is required.
- No database or cloud image storage is required.
- User images are not included in Service Worker caches.
- SVG imports are sanitized using an element and attribute allowlist.
- Remote resources inside imported SVG files are blocked.
- Input file signatures and image dimensions are validated.
- Cancelled processing workers are terminated.
- Image-processing safety budgets help protect browser memory.

Application hosting may generate ordinary access logs for page and asset requests, but image conversion itself does not require uploading image contents.

---

## Performance and Resource Management

The application includes several safeguards for reliable browser-based processing:

- Lazy-loaded WebAssembly codecs.
- Background image processing.
- Controlled batch concurrency.
- Worker cancellation and timeout handling.
- Large-image dimension checks.
- Browser compatibility fallbacks.
- Temporary resource cleanup.
- Cached application and codec assets.

### Processing Limits

| Resource | Configured Limit |
| --- | --- |
| Input file size | 160 MiB |
| Image resolution | 40 megapixels |
| Maximum width or height | 16,384 pixels |
| Basic Canvas fallback | 4 megapixels |

These limits help protect browser stability. Actual processing capacity depends on the available memory, browser, image format, and device capabilities.

---

## Getting Started

### Prerequisites

- Node.js 22 or newer
- npm
- Git
- A modern web browser

### Installation

Clone the repository:

```bash
git clone https://github.com/gourab-arko100/pic-converter.git
```

Navigate to the project directory:

```bash
cd pic-converter
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

### Production Build

```bash
npm run build
npm start
```

### Environment Variables

No environment variables are required for normal application operation.

Pic Converter does not require API keys, database credentials, authentication providers, or external image-processing services.

---

## Available Commands

| Command | Description |
| --- | --- |
| `npm ci` | Install locked dependencies |
| `npm run dev` | Start the development server |
| `npm run build` | Create the production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript validation |
| `npm test` | Run unit tests |
| `npm run test:e2e` | Run end-to-end tests |

---

## Testing and Quality Assurance

Pic Converter includes automated unit tests and production browser tests using deterministic image fixtures.

### Release Verification

| Test Suite | Reported Result |
| --- | --- |
| Unit tests | 16 passed |
| Chrome end-to-end tests | 29 passed |
| Browser and viewport smoke tests | 7 passed |
| ESLint | Passed |
| TypeScript validation | Passed |
| Production build | Passed |

The release verification covers:

- Image format conversion.
- Output file signatures.
- Lossless pixel verification.
- Transparency preservation.
- Image resolution preservation.
- JPEG chroma sampling.
- ICC and 16-bit PNG retention in compatible operations.
- EXIF orientation.
- Selective GPS removal.
- Pixel difference heatmap export.
- Worker cancellation.
- Batch ZIP generation.
- Offline WebP conversion.
- Service Worker updates.
- Responsive layouts.

### Running Tests

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Install Playwright browsers:

```bash
npx playwright install chromium firefox webkit
```

Run end-to-end tests:

```bash
npm run test:e2e
```

Detailed release verification results are available in [VERIFICATION.md](VERIFICATION.md).

---

## Browser Compatibility

| Browser / Environment | Verification Scope |
| --- | --- |
| Google Chrome | Functional end-to-end testing |
| Microsoft Edge | Smoke testing |
| Chromium | Smoke testing |
| Firefox | Smoke testing |
| Playwright WebKit | Smoke testing |
| Android viewport | Emulated device testing |
| iPhone viewport | Emulated device testing |

Modern browsers with WebAssembly, Web Workers, and OffscreenCanvas provide the fullest feature support.

Physical mobile devices and shipping Safari require additional independent validation.

---

## Deployment

Pic Converter is designed for straightforward deployment on Vercel.

1. Fork or clone the repository.
2. Sign in to Vercel.
3. Import the GitHub repository.
4. Select Next.js as the framework preset.
5. Select Node.js 22 or newer.
6. Keep the default Next.js output configuration.
7. Use `npm run build` as the build command.
8. Deploy the application.

No environment variables or external backend configuration are required.

---

## Offline Usage

Pic Converter supports Progressive Web App functionality on compatible browsers.

For reliable offline operation:

1. Open the application while connected to the internet.
2. Install the application if the browser supports installation.
3. Open the desired workspace.
4. Perform an operation to cache the required codec resources.
5. Access the cached workspace when offline.

Offline functionality depends on previously cached application assets and codec resources.

---

## Known Limitations

- Standard JPEG conversion cannot guarantee lossless output.
- Raster re-encoding generally uses an 8-bit sRGB representation.
- Cross-format conversions may not preserve original ICC profiles, wide-gamut colors, or higher bit depths.
- Native PNG preservation is available for compatible operations.
- Lossless AVIF is not currently exposed.
- Animated images and multi-page documents are processed as single still images.
- Metadata editing support varies by file format.
- Very large images may exceed browser memory or configured safety budgets.
- Offline functionality depends on previously cached resources.
- Some specialized HEIC, TIFF, and SVG variants may not be supported.

These limitations are documented to maintain transparency and avoid misleading image-quality guarantees.

---

## Future Improvements

- Expanded high-bit-depth image processing.
- Advanced color-managed encoding.
- Improved wide-gamut preservation.
- Lossless JPEG transformations.
- Expanded metadata editing support.
- Physical mobile-device compatibility testing.
- Additional image codec support.

---

## Third-Party Acknowledgments

Pic Converter uses open-source libraries and image codecs from the WebAssembly and web development communities.

Third-party license information is available in:

- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
- [License files](licenses/)

Exact dependency versions are recorded in `package-lock.json`.

---

## Author

**Gourab Krishna Saha**

Computer Science and Engineering  
BRAC University

[GitHub](https://github.com/gourab-arko100) · [LinkedIn](https://www.linkedin.com/in/gourab-krishna-saha/) · [Portfolio](https://portfolio-gks-10.vercel.app/)

---

**Pic Converter — Professional image processing, without compromising privacy.**
