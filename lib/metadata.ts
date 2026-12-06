export type Removal = "gps" | "exif" | "xmp" | "iptc" | "private";
const ascii = (b: Uint8Array, a: number, end: number) =>
  new TextDecoder("latin1").decode(b.subarray(a, end));
const tiffSizes = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];

function exifEdit(bytes: Uint8Array<ArrayBuffer>, mode: Removal) {
  const data = bytes.slice(),
    d = new DataView(data.buffer);
  if (data.length < 8 || !["II", "MM"].includes(ascii(data, 0, 2))) {
    if (mode === "gps") throw new Error("Invalid EXIF byte order.");
    return { data: null, changed: true };
  }
  const little = data[0] === 73;
  const directory = (at: number) => {
    if (at < 8 || at + 2 > data.length)
      throw new Error("Invalid EXIF directory offset.");
    const count = d.getUint16(at, little),
      end = at + 2 + count * 12;
    if (end + 4 > data.length) throw new Error("Truncated EXIF directory.");
    return { count, end };
  };
  if (d.getUint16(2, little) !== 42)
    throw new Error("Unsupported EXIF directory.");
  const main = d.getUint32(4, little),
    { count, end } = directory(main);
  let orientation = 1,
    pointer = 0;
  for (let i = 0, p = main + 2; i < count; i++, p += 12) {
    const tag = d.getUint16(p, little),
      kind = d.getUint16(p + 2, little),
      n = d.getUint32(p + 4, little);
    if (tag === 274 && kind === 3 && n === 1)
      orientation = d.getUint16(p + 8, little);
    if (tag === 34853 && kind === 4 && n === 1) pointer = p;
  }
  if (mode !== "gps") {
    if (orientation < 2 || orientation > 8)
      return { data: null, changed: true };
    const minimal = new Uint8Array(26),
      v = new DataView(minimal.buffer);
    v.setUint16(0, 0x4d4d);
    v.setUint16(2, 42);
    v.setUint32(4, 8);
    v.setUint16(8, 1);
    v.setUint16(10, 274);
    v.setUint16(12, 3);
    v.setUint32(14, 1);
    v.setUint16(18, orientation);
    return { data: minimal, changed: true, orientation };
  }
  if (!pointer) return { data, changed: false };
  const gps = d.getUint32(pointer + 8, little),
    dir = directory(gps);
  const protectedRanges: [number, number][] = [
    [0, 8],
    [main, end + 4],
  ];
  const visited = new Set<number>();
  function protect(at: number) {
    if (!at || visited.has(at)) return;
    if (visited.size > 32)
      throw new Error(
        "EXIF directory graph is too complex for selective GPS removal.",
      );
    visited.add(at);
    const structure = directory(at);
    protectedRanges.push([at, structure.end + 4]);
    for (let p = at + 2; p < structure.end; p += 12) {
      if (p === pointer) continue;
      const tag = d.getUint16(p, little),
        kind = d.getUint16(p + 2, little),
        count = d.getUint32(p + 4, little);
      const n = tiffSizes[kind] * count,
        offset = d.getUint32(p + 8, little);
      if (n > 4) {
        if (offset + n > data.length)
          throw new Error("Invalid EXIF field offset.");
        protectedRanges.push([offset, offset + n]);
      }
      if ((tag === 34665 || tag === 40965) && kind === 4 && count === 1)
        protect(offset);
    }
    protect(d.getUint32(structure.end, little));
  }
  protect(main);
  function wipe(start: number, stop: number) {
    if (
      start < 8 ||
      stop > data.length ||
      protectedRanges.some(([a, b]) => start < b && stop > a)
    )
      throw new Error(
        "GPS data overlaps other EXIF fields. Remove all EXIF instead.",
      );
    data.fill(0, start, stop);
  }
  const gpsFields: [number, number][] = [];
  for (let p = gps + 2; p < dir.end; p += 12) {
    const width = tiffSizes[d.getUint16(p + 2, little)];
    if (!width) throw new Error("Unsupported GPS field type.");
    const n = width * d.getUint32(p + 4, little),
      offset = d.getUint32(p + 8, little);
    if (n > 4) gpsFields.push([offset, offset + n]);
  }
  for (const [a, b] of gpsFields) wipe(a, b);
  wipe(gps, dir.end + 4);
  data.copyWithin(pointer, pointer + 12, end + 4);
  data.fill(0, end - 8, end + 4);
  d.setUint16(main, count - 1, little);
  return { data, changed: true };
}
function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngExif(data: Uint8Array) {
  const out = new Uint8Array(data.length + 12),
    d = new DataView(out.buffer);
  d.setUint32(0, data.length);
  out.set([101, 88, 73, 102], 4);
  out.set(data, 8);
  d.setUint32(data.length + 8, crc32(out.subarray(4, data.length + 8)));
  return out;
}
function jpegBlock(
  marker: number,
  data: Uint8Array,
  prefix: Uint8Array = new Uint8Array(),
) {
  const result = new Uint8Array(4 + prefix.length + data.length);
  result.set([255, marker]);
  new DataView(result.buffer).setUint16(2, result.length - 2);
  result.set(prefix, 4);
  result.set(data, 4 + prefix.length);
  return result;
}
function stripIPTC(data: Uint8Array<ArrayBuffer>) {
  const prefix = "Photoshop 3.0\0";
  if (ascii(data, 0, prefix.length) !== prefix) return undefined;
  const parts = [data.subarray(0, prefix.length)];
  let found = false;
  for (let p = prefix.length; p < data.length; ) {
    if (p + 12 > data.length || ascii(data, p, p + 4) !== "8BIM")
      throw new Error("Unsupported Photoshop resource layout.");
    const d = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const start = p,
      id = d.getUint16(p + 4),
      name = data[p + 6] + 1;
    p += 6 + name + (name % 2);
    if (p + 4 > data.length) throw new Error("Truncated Photoshop resource.");
    const length = d.getUint32(p);
    p += 4 + length + (length % 2);
    if (p > data.length) throw new Error("Truncated Photoshop resource.");
    if (id === 0x0404) found = true;
    else parts.push(data.subarray(start, p));
  }
  if (!found) return undefined;
  if (parts.length === 1) return null;
  const out = new Uint8Array(parts.reduce((n, b) => n + b.length, 0));
  let at = 0;
  for (const b of parts) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}
export function editMetadata(
  buffer: ArrayBuffer,
  type: "jpg" | "png",
  mode: Removal,
) {
  const bytes = new Uint8Array(buffer),
    d = new DataView(buffer);
  const parts = [bytes.subarray(0, type === "png" ? 8 : 2)];
  const changes: Record<string, number> = {};
  let orientation: number | undefined;
  function changed(kind: string) {
    changes[kind] = (changes[kind] ?? 0) + 1;
  }
  function exif(data: Uint8Array<ArrayBuffer>) {
    const result = exifEdit(data, mode);
    if (result.orientation) orientation = result.orientation;
    if (result.changed) changed(mode === "gps" ? "EXIF GPS" : "EXIF");
    return result;
  }
  if (type === "png") {
    for (let p = 8; p + 12 <= bytes.length; ) {
      const n = d.getUint32(p),
        end = p + 12 + n,
        tag = ascii(bytes, p + 4, p + 8);
      if (end > bytes.length) break;
      if (tag === "eXIf" && ["gps", "exif", "private"].includes(mode)) {
        const result = exif(bytes.subarray(p + 8, end - 4));
        if (result.data)
          parts.push(
            result.changed ? pngExif(result.data) : bytes.subarray(p, end),
          );
      } else {
        const text = ["tEXt", "iTXt", "zTXt"].includes(tag);
        const keyword = text
          ? ascii(bytes, p + 8, p + 8 + Math.min(n, 80)).split("\0")[0]
          : "";
        if (
          text &&
          keyword === "XML:com.adobe.xmp" &&
          (mode === "xmp" || mode === "private")
        )
          changed("XMP");
        else if (mode === "private" && (text || tag === "tIME"))
          changed("PNG text/time");
        else parts.push(bytes.subarray(p, end));
      }
      if (tag === "IEND") return { parts, changes, orientation };
      p = end;
    }
  } else {
    for (let p = 2; p + 2 <= bytes.length; ) {
      const start = p;
      if (bytes[p++] !== 255) break;
      while (p < bytes.length && bytes[p] === 255) p++;
      const marker = bytes[p++];
      if (marker === 0xda) {
        parts.push(bytes.subarray(start));
        return { parts, changes, orientation };
      }
      if (p + 2 > bytes.length) break;
      const n = d.getUint16(p),
        end = p + n;
      if (n < 2 || end > bytes.length) break;
      const data = bytes.subarray(p + 2, end);
      const isExif = marker === 225 && ascii(data, 0, 6) === "Exif\0\0";
      const xmp =
        marker === 225 &&
        /^http:\/\/ns\.adobe\.com\/x(?:ap\/1\.0\/|mp\/extension\/)\0/.test(
          ascii(data, 0, 36),
        );
      if (isExif && ["gps", "exif", "private"].includes(mode)) {
        const result = exif(data.subarray(6));
        if (result.data)
          parts.push(
            result.changed
              ? jpegBlock(marker, result.data, data.subarray(0, 6))
              : bytes.subarray(start, end),
          );
      } else if (xmp && (mode === "xmp" || mode === "private")) changed("XMP");
      else if (marker === 237 && mode === "iptc") {
        const result = stripIPTC(data);
        if (result !== undefined) {
          changed("IPTC");
          if (result) parts.push(jpegBlock(marker, result));
        } else parts.push(bytes.subarray(start, end));
      } else if (mode === "private" && [225, 237, 254].includes(marker))
        changed("Other private JPEG blocks");
      else parts.push(bytes.subarray(start, end));
      p = end;
    }
  }
  throw new Error("The metadata container is malformed or incomplete.");
}
