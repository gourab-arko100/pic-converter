export const formats = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  avif: "image/avif",
  bmp: "image/bmp",
  ico: "image/x-icon",
} as const;
export type Format = keyof typeof formats;
export type Mode = "lossless" | "maximum" | "smart";
export type Input = Format | "gif" | "svg" | "heic" | "tiff";
export interface Options {
  format: Format;
  mode: Mode;
  quality: number;
  target: number;
  background: string;
  optimize?: boolean;
  originalBytes?: boolean;
  preset?: "balanced" | "small" | "custom";
  resize?: {
    width: number;
    height: number;
    percent: number;
    fit: "fit" | "contain" | "cover" | "stretch";
    upscale: boolean;
  };
  crop?: { x: number; y: number; width: number; height: number };
  rotate?: { angle: number; horizontal: boolean; vertical: boolean };
  mark?: {
    text: string;
    color: string;
    size: number;
    opacity: number;
    position: string;
    angle: number;
    image?: File;
  };
}
export const defaults: Options = {
  format: "png",
  mode: "lossless",
  quality: 82,
  target: 0,
  background: "#ffffff",
};
const mime: Record<Input, string> = {
  ...formats,
  svg: "image/svg+xml",
  gif: "image/gif",
  heic: "image/heic",
  tiff: "image/tiff",
};
export function detect(buffer: ArrayBuffer): Input | undefined {
  const b = new Uint8Array(buffer);
  const str = (start: number, end: number) =>
    String.fromCharCode(...b.slice(start, end));
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v))
    return "png";
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return "jpg";
  if (str(0, 4) === "RIFF" && str(8, 12) === "WEBP") return "webp";
  if (str(4, 8) === "ftyp") {
    const brands = str(8, Math.min(64, b.length));
    if (/avif|avis/.test(brands)) return "avif";
    if (/heic|heix|hevc|hevx|mif1|msf1/.test(brands)) return "heic";
  }
  if (/^GIF8[79]a$/.test(str(0, 6))) return "gif";
  if (str(0, 2) === "BM") return "bmp";
  if (b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0) return "ico";
  if (str(0, 4) === "II*\0" || str(0, 4) === "MM\0*") return "tiff";
  if (
    /^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(
      new TextDecoder().decode(b.slice(0, 8192)),
    )
  )
    return "svg";
}
export function validateSize(w: number, h: number) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w > 16384 ||
    h > 16384 ||
    w * h > 40_000_000
  )
    throw new Error(
      "Image dimensions exceed the safe working size of 40 megapixels or 16,384 pixels per side.",
    );
}
export function preflight(buffer: ArrayBuffer, type: Input) {
  const d = new DataView(buffer);
  const len = d.byteLength;
  if (type === "png" && len >= 24)
    validateSize(d.getUint32(16), d.getUint32(20));
  if (type === "gif" && len >= 10)
    validateSize(d.getUint16(6, true), d.getUint16(8, true));
  if (type === "bmp" && len >= 26 && d.getUint32(14, true) >= 40)
    validateSize(d.getInt32(18, true), Math.abs(d.getInt32(22, true)));
  if (type === "webp" && len >= 30) {
    const chunk = d.getUint32(12);
    if (chunk === 0x56503858)
      validateSize(
        1 + (d.getUint32(24, true) & 0xffffff),
        1 + (d.getUint32(26, true) >>> 8),
      );
    if (chunk === 0x56503820 && d.getUint8(23) === 0x9d)
      validateSize(
        d.getUint16(26, true) & 0x3fff,
        d.getUint16(28, true) & 0x3fff,
      );
    if (chunk === 0x5650384c) {
      const v = d.getUint32(21, true);
      validateSize(1 + (v & 0x3fff), 1 + ((v >>> 14) & 0x3fff));
    }
  }
  if (type === "avif" || type === "heic") {
    function scan(start: number, end: number, level: number) {
      if (level > 5) return;
      for (let p = start; p + 8 <= end; ) {
        const size = d.getUint32(p),
          tag = d.getUint32(p + 4);
        const stop = size === 0 ? end : p + size;
        if (size === 1 || stop > end || stop < p + 8) break;
        if (tag === 0x69737065 && stop >= p + 20)
          validateSize(d.getUint32(p + 12), d.getUint32(p + 16));
        if (tag === 0x6d657461 && stop >= p + 12) scan(p + 12, stop, level + 1);
        if (tag === 0x69707270 || tag === 0x6970636f)
          scan(p + 8, stop, level + 1);
        p = stop;
      }
    }
    scan(0, len, 0);
  }
  if (type === "tiff" && len >= 8) {
    const little = d.getUint8(0) === 73,
      offset = d.getUint32(4, little);
    if (offset + 2 <= len) {
      const count = d.getUint16(offset, little);
      let w: number | undefined, h: number | undefined;
      for (
        let i = 0, p = offset + 2;
        i < count && p + 12 <= len;
        i++, p += 12
      ) {
        const tag = d.getUint16(p, little),
          field = d.getUint16(p + 2, little);
        if (
          (tag !== 256 && tag !== 257) ||
          d.getUint32(p + 4, little) !== 1 ||
          (field !== 3 && field !== 4)
        )
          continue;
        const value =
          field === 3 ? d.getUint16(p + 8, little) : d.getUint32(p + 8, little);
        if (tag === 256) w = value;
        else h = value;
      }
      if (w !== undefined && h !== undefined) validateSize(w, h);
    }
  }
  if (type === "jpg") {
    for (let p = 2; p + 8 < len; ) {
      if (d.getUint8(p++) !== 255) break;
      while (p < len && d.getUint8(p) === 255) p++;
      if (p + 7 >= len) break;
      const marker = d.getUint8(p++);
      if (marker === 0xda || marker === 0xd9) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker)
      ) {
        validateSize(d.getUint16(p + 5), d.getUint16(p + 3));
        break;
      }
      const n = d.getUint16(p);
      if (n < 2) break;
      p += n;
    }
  }
}
export function safeSVG(text: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    throw new Error("SVG declarations are unsupported.");
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (
    root.localName !== "svg" ||
    root.namespaceURI !== "http://www.w3.org/2000/svg" ||
    doc.querySelector("parsererror")
  )
    throw new Error("Invalid SVG document.");
  const elements = new Set(
    "svg g defs path circle ellipse rect line polyline polygon text tspan linearGradient radialGradient stop clipPath mask pattern symbol use title desc".split(
      " ",
    ),
  );
  const attrs = new Set(
    "id x y x1 y1 x2 y2 cx cy r rx ry fx fy fr width height viewBox preserveAspectRatio d points transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray opacity clip-path clip-rule mask font-family font-size font-weight text-anchor dominant-baseline gradientUnits gradientTransform offset stop-color stop-opacity patternUnits patternContentUnits patternTransform href".split(
      " ",
    ),
  );
  for (const node of [root, ...root.querySelectorAll("*")]) {
    if (
      node.namespaceURI !== root.namespaceURI ||
      !elements.has(node.localName)
    ) {
      node.remove();
      continue;
    }
    for (const attr of Array.from(node.attributes)) {
      const value = attr.value.trim();
      if (attr.name === "xmlns") continue;
      if (
        !attrs.has(attr.name) ||
        attr.namespaceURI ||
        (attr.name === "href" && !/^#[\w.-]+$/.test(value)) ||
        (/url/i.test(value) && !/^url\(#[\w.-]+\)$/.test(value)) ||
        /[\\@]|https?:|data:|javascript:/i.test(value)
      )
        node.removeAttributeNode(attr);
    }
  }
  return new XMLSerializer().serializeToString(root);
}
export async function prepare(file: File) {
  if (file.size > 160 * 1024 * 1024)
    throw new Error("The compressed input exceeds the 160 MiB safety budget.");
  const header = await file.slice(0, 4 * 1024 * 1024).arrayBuffer();
  const bytes = header;
  const type = detect(bytes);
  if (!type) throw new Error("Unrecognized or invalid image signature.");
  preflight(bytes, type);
  if (type === "svg") {
    if (file.size > 4 * 1024 * 1024)
      throw new Error("SVG exceeds the 4 MiB document budget.");
    const safe = safeSVG(new TextDecoder().decode(bytes));
    return { type, blob: new Blob([safe], { type: mime[type] }) };
  }
  return { type, blob: file.slice(0, file.size, mime[type]) };
}
export function size(bytes: number) {
  return bytes < 1024
    ? bytes + " B"
    : bytes < 1048576
      ? (bytes / 1024).toFixed(1) + " KB"
      : (bytes / 1048576).toFixed(2) + " MB";
}
export function filename(name: string, format: string) {
  return (
    (name
      .replace(/\.[^.]+$/, "")
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
      .trim()
      .replace(/[\u202a-\u202e\u2066-\u2069]/g, "")
      .slice(0, 160)
      .replace(/[. ]+$/g, "")
      .replace(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i, "_$&") ||
      "image") +
    "." +
    format
  );
}
