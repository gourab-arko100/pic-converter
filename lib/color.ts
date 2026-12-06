import type { Input } from "./image";

export interface ColorInfo {
  depth?: number;
  icc?: string;
  gamut?: string;
}
function ascii(bytes: Uint8Array, start: number, end: number) {
  return new TextDecoder("latin1").decode(bytes.subarray(start, end));
}
function setICC(info: ColorInfo, name?: string) {
  info.icc = name || "Embedded ICC profile";
  if (
    /display.?p3|adobe.?rgb|prophoto|rec\.?\s?2020|bt\.?\s?2020/i.test(info.icc)
  )
    info.gamut = "Wide gamut indicated by ICC name";
  else if (/^sRGB\b/i.test(info.icc)) info.gamut = "sRGB";
}
function readICC(d: DataView, start: number, end: number) {
  if (start + 132 > end || d.getUint32(start + 36) !== 0x61637370) return;
  const count = Math.min(1024, d.getUint32(start + 128));
  for (let i = 0; i < count && start + 144 + i * 12 <= end; i++) {
    const row = start + 132 + i * 12;
    if (d.getUint32(row) !== 0x64657363) continue;
    const p = start + d.getUint32(row + 4),
      len = d.getUint32(row + 8);
    if (p + len > end || len < 12) continue;
    const bytes = new Uint8Array(d.buffer);
    if (d.getUint32(p) === 0x64657363) {
      return ascii(
        bytes,
        p + 12,
        p + 12 + Math.min(d.getUint32(p + 8), len - 12, 200),
      ).replace(/\0.*$/, "");
    }
    if (
      d.getUint32(p) === 0x6d6c7563 &&
      len >= 28 &&
      d.getUint32(p + 8) > 0 &&
      d.getUint32(p + 12) === 12
    ) {
      const at = d.getUint32(p + 24),
        n = d.getUint32(p + 20);
      if (at + n <= len)
        return new TextDecoder("utf-16be").decode(
          bytes.subarray(p + at, p + at + Math.min(n, 400)),
        );
    }
  }
}
export function inspectColor(buffer: ArrayBuffer, type: Input): ColorInfo {
  const b = new Uint8Array(buffer),
    d = new DataView(buffer),
    end = b.length;
  const info: ColorInfo = {};
  if (type === "png" && end >= 29) {
    info.depth = b[24];
    for (let p = 8; p + 12 <= end; ) {
      const length = d.getUint32(p),
        tag = ascii(b, p + 4, p + 8),
        next = p + 12 + length;
      if (next > end || tag === "IDAT") break;
      if (tag === "iCCP") {
        const name = ascii(b, p + 8, p + 8 + Math.min(80, length)).split(
          "\0",
        )[0];
        setICC(info, name);
      }
      if (tag === "sRGB") info.gamut = "sRGB";
      if (tag === "cICP" && length === 4) setPrimaries(info, b[p + 8]);
      p = next;
    }
  } else if (type === "jpg") {
    for (let p = 2; p + 4 <= end && b[p++] === 255; ) {
      while (p < end && b[p] === 255) p++;
      const marker = b[p++];
      if (p + 2 > end || marker === 0xda || marker === 0xd9) break;
      const n = d.getUint16(p),
        start = p + 2;
      if (n < 2 || p + n > end) break;
      if (
        [
          192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
        ].includes(marker) &&
        n >= 8
      )
        info.depth = b[start];
      if (
        marker === 226 &&
        n >= 16 &&
        ascii(b, start, start + 12) === "ICC_PROFILE\0"
      )
        setICC(info, readICC(d, start + 14, p + n));
      p += n;
    }
  } else if (type === "webp") {
    info.depth = 8;
    for (let p = 12; p + 8 <= end; ) {
      const n = d.getUint32(p + 4, true),
        next = p + 8 + n + (n % 2);
      if (next > end) break;
      if (ascii(b, p, p + 4) === "ICCP")
        setICC(info, readICC(d, p + 8, p + 8 + n));
      p = next;
    }
  } else if (type === "avif" || type === "heic") {
    const scan = (start: number, stop: number, level: number) => {
      if (level > 4) return;
      for (let p = start; p + 8 <= stop; ) {
        const n = d.getUint32(p),
          limit = n === 0 ? stop : p + n,
          tag = ascii(b, p + 4, p + 8);
        if (n === 1 || limit > stop || limit < p + 8) break;
        if (tag === "meta" && p + 12 <= limit) scan(p + 12, limit, level + 1);
        if (tag === "iprp" || tag === "ipco") scan(p + 8, limit, level + 1);
        if (tag === "pixi" && p + 13 <= limit && p + 13 + b[p + 12] <= limit)
          for (let i = 0; i < b[p + 12]; i++)
            info.depth = Math.max(info.depth ?? 0, b[p + 13 + i]);
        if (tag === "av1C" && p + 12 <= limit)
          info.depth = Math.max(
            info.depth ?? 0,
            b[p + 10] & 64 ? (b[p + 10] & 32 ? 12 : 10) : 8,
          );
        if (tag === "colr" && p + 12 <= limit) {
          const model = ascii(b, p + 8, p + 12);
          if (model === "prof" || model === "rICC")
            setICC(info, readICC(d, p + 12, limit));
          if (model === "nclx" && p + 14 <= limit)
            setPrimaries(info, d.getUint16(p + 12));
        }
        p = limit;
      }
    };
    scan(0, end, 0);
  } else if (type === "tiff" && end >= 8) {
    const little = b[0] === 73,
      offset = d.getUint32(4, little);
    if (offset + 2 <= end) {
      const count = d.getUint16(offset, little);
      for (
        let i = 0, p = offset + 2;
        i < count && p + 12 <= end;
        i++, p += 12
      ) {
        const tag = d.getUint16(p, little),
          n = d.getUint32(p + 4, little);
        if (tag === 258 && d.getUint16(p + 2, little) === 3) {
          const at = n <= 2 ? p + 8 : d.getUint32(p + 8, little);
          if (n >= 1 && n <= 32 && at + n * 2 <= end)
            for (let j = 0; j < n; j++)
              info.depth = Math.max(
                info.depth ?? 0,
                d.getUint16(at + j * 2, little),
              );
        }
        if (tag === 34675) {
          const at = d.getUint32(p + 8, little);
          setICC(info, readICC(d, at, Math.min(end, at + n)));
        }
      }
    }
  }
  return info;
}
function setPrimaries(info: ColorInfo, value: number) {
  if (value === 1) info.gamut = "sRGB / BT.709";
  if (value === 9) info.gamut = "Wide gamut · BT.2020";
  if (value === 11 || value === 12) info.gamut = "Wide gamut · P3";
}
export async function colorOf(blob: Blob, type: Input) {
  return inspectColor(await blob.slice(0, 4 * 1024 * 1024).arrayBuffer(), type);
}
