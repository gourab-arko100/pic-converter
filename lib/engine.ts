import {
  detect,
  formats,
  preflight,
  validateSize,
  type Options,
  type Input,
} from "./image";
import { colorOf, inspectColor, type ColorInfo } from "./color";
import { preservesPngColor, supportsNativeOptimization } from "./png-preserve";
import { analyze } from "./quality";
import { canvas, toCanvas, transform } from "./transforms";
import { bmp, ico } from "./containers";

export async function decode(blob: Blob, type: Input): Promise<ImageData> {
  let bitmap: ImageBitmap;
  if (
    typeof document !== "undefined" &&
    typeof createImageBitmap === "undefined"
  ) {
    const url = URL.createObjectURL(blob),
      img = new Image();
    try {
      img.src = url;
      await img.decode();
      const { c, ctx } = canvas(img.naturalWidth, img.naturalHeight);
      try {
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, c.width, c.height);
      } finally {
        c.width = 1;
        c.height = 1;
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
  } catch {
    if (type === "avif") {
      const { default: decodeAvif } = await import("@jsquash/avif/decode.js");
      const pixels = await decodeAvif(await blob.arrayBuffer());
      if (!pixels) throw new Error("AVIF image could not be decoded.");
      validateSize(pixels.width, pixels.height);
      return pixels;
    }
    if (type === "webp") {
      const { default: decodeWebp } = await import("@jsquash/webp/decode.js");
      const pixels = await decodeWebp(await blob.arrayBuffer());
      validateSize(pixels.width, pixels.height);
      return pixels;
    }
    if (type === "tiff") {
      const { default: tiff } = await import("utif");
      const bytes = await blob.arrayBuffer();
      const [page] = tiff.decode(bytes);
      if (!page) throw new Error("No TIFF page found.");
      const w = page.t256?.[0],
        h = page.t257?.[0];
      validateSize(w, h);
      tiff.decodeImage(bytes, page);
      return new ImageData(new Uint8ClampedArray(tiff.toRGBA8(page)), w, h);
    }
    throw new Error(
      "The browser could not decode this " +
        type.toUpperCase() +
        " image. It may be damaged or use an unsupported variant.",
    );
  }
  try {
    const { c, ctx } = canvas(bitmap.width, bitmap.height);
    ctx.drawImage(bitmap, 0, 0);
    try {
      return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    } finally {
      c.width = 1;
      c.height = 1;
    }
  } finally {
    bitmap.close();
  }
}
async function png(p: ImageData) {
  const c = toCanvas(p).c;
  try {
    return (await c.convertToBlob({ type: "image/png" })).arrayBuffer();
  } finally {
    c.width = 1;
    c.height = 1;
  }
}
export async function encode(
  p: ImageData,
  o: Options,
  q: number,
): Promise<ArrayBuffer> {
  switch (o.format) {
    case "png": {
      const bytes = await png(p);
      if (!o.optimize) return bytes;
      const { optimise } = await import("@jsquash/oxipng");
      return optimise(bytes, {
        level: 2,
        interlace: false,
        optimiseAlpha: false,
      });
    }
    case "jpg": {
      const { default: encodeJpeg } = await import("@jsquash/jpeg/encode.js");
      return encodeJpeg(p, {
        quality: q,
        chroma_subsample: o.mode === "maximum" ? 1 : 2,
      });
    }
    case "webp": {
      const { default: encodeWebp } = await import("@jsquash/webp/encode.js");
      const lossless = o.mode === "lossless";
      return encodeWebp(p, {
        quality: lossless ? 100 : q,
        lossless: Number(lossless),
        exact: 1,
        method: 4,
      });
    }
    case "avif": {
      const { default: encodeAvif } = await import("@jsquash/avif/encode.js");
      return encodeAvif(p, {
        quality: q,
        speed: 6,
        ...(o.mode === "maximum" ? { subsample: 3 } : {}),
      });
    }
    case "bmp":
      return bmp(p);
    case "ico":
      return ico([{ bytes: await png(p), width: p.width, height: p.height }]);
  }
}
export async function read(blob: Blob, type: Input) {
  const bytes = await blob.slice(0, 4 * 1024 * 1024).arrayBuffer();
  preflight(bytes, type);
  return decode(blob, type);
}
export async function thumbnail(p: ImageData, max = 1152) {
  const ratio = Math.min(1, max / Math.max(p.width, p.height));
  const src = toCanvas(p).c;
  if (ratio === 1) {
    try {
      return await src.convertToBlob();
    } finally {
      src.width = 1;
      src.height = 1;
    }
  }
  const { c, ctx } = canvas(
    Math.max(1, Math.round(p.width * ratio)),
    Math.max(1, Math.round(p.height * ratio)),
  );
  try {
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return await c.convertToBlob();
  } finally {
    src.width = 1;
    src.height = 1;
    c.width = 1;
    c.height = 1;
  }
}
export async function convert(
  blob: Blob,
  type: Input,
  o: Options,
  phase: (p: string) => void,
  mark?: { blob: Blob; type: Input },
  declaredColor?: ColorInfo,
  inputType = type,
) {
  if (o.mode === "lossless" && !["png", "webp"].includes(o.format))
    throw new Error("Verified Lossless supports PNG and WebP.");
  const start = performance.now();
  phase("Decoding");
  const src = await read(blob, type);
  const sourceColor = declaredColor ?? (await colorOf(blob, type));
  const noEdits = !o.resize && !o.crop && !o.rotate && !o.mark;
  const copyResult = async () => {
    return {
      result: blob,
      preview: await thumbnail(src),
      quality: analyze(src, src),
      verified: false,
      originalWidth: src.width,
      originalHeight: src.height,
      width: src.width,
      height: src.height,
      duration: performance.now() - start,
      targetMiss: false,
      copied: true,
      preservedColor: true,
      sourceColor,
      outputColor: sourceColor,
    };
  };
  if (o.originalBytes && type === o.format && !o.optimize && noEdits)
    return copyResult();
  const pixels = await transform(
    src,
    o,
    mark ? await read(mark.blob, mark.type) : undefined,
  );
  phase("Encoding");
  const q = o.mode === "maximum" ? 100 : o.quality;
  let bytes: ArrayBuffer;
  let preservedColor = false;
  if (
    type === "png" &&
    inputType === "png" &&
    o.format === "png" &&
    o.optimize &&
    noEdits
  ) {
    const original = await blob.arrayBuffer();
    if (!supportsNativeOptimization(original)) return copyResult();
    const { optimise } = await import("@jsquash/oxipng");
    bytes = await optimise(original, {
      level: 2,
      interlace: false,
      optimiseAlpha: false,
    });
    if (!preservesPngColor(original, bytes)) return copyResult();
    preservedColor = true;
  } else bytes = await encode(pixels, o, q);
  if (
    o.mode === "smart" &&
    o.target > 0 &&
    bytes.byteLength > o.target &&
    ["jpg", "webp", "avif"].includes(o.format)
  ) {
    let low = 1,
      high = q - 1,
      best: ArrayBuffer | undefined,
      smallest = bytes;
    for (let i = 0; i < 8 && low <= high; i++) {
      const mid = Math.floor((low + high) / 2);
      const trial = await encode(pixels, o, mid);
      if (trial.byteLength < smallest.byteLength) smallest = trial;
      if (trial.byteLength <= o.target) {
        best = trial;
        low = mid + 1;
      } else high = mid - 1;
    }
    bytes = best ?? smallest;
  }
  if (detect(bytes) !== o.format)
    throw new Error("The encoder returned an unexpected file signature.");
  const result = new Blob([bytes], { type: formats[o.format] });
  phase("Verifying pixels");
  let quality = null,
    preview: Blob | undefined;
  try {
    const out = await decode(result, o.format);
    quality = analyze(src, out);
    if (preservedColor && !quality.exact) return copyResult();
    preview = await thumbnail(out);
  } catch {
    if (o.mode === "lossless")
      throw new Error(
        "The output could not be decoded for lossless verification.",
      );
  }
  return {
    result,
    preview,
    quality,
    verified: o.mode === "lossless" && quality?.exact === true,
    originalWidth: src.width,
    originalHeight: src.height,
    width: pixels.width,
    height: pixels.height,
    duration: performance.now() - start,
    targetMiss: o.mode === "smart" && o.target > 0 && result.size > o.target,
    copied: false,
    preservedColor,
    sourceColor,
    outputColor: inspectColor(bytes, o.format),
  };
}
export async function iconSet(blob: Blob, type: Input) {
  const p = await read(blob, type);
  const src = toCanvas(p).c;
  const images = [];
  for (const edge of [16, 32, 48, 180, 192, 256, 512]) {
    const { c, ctx } = canvas(edge, edge);
    const s = edge / Math.max(p.width, p.height),
      w = p.width * s,
      h = p.height * s;
    ctx.drawImage(src, (edge - w) / 2, (edge - h) / 2, w, h);
    images.push({
      width: edge,
      height: edge,
      bytes: await (await c.convertToBlob()).arrayBuffer(),
    });
  }
  return { images, icon: ico(images.filter((i) => i.width <= 48)) };
}
export type Conversion = Awaited<ReturnType<typeof convert>>;
