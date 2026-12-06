import { editMetadata } from "./metadata";
export function bmp(p: ImageData) {
  const row = (p.width * 3 + 3) & ~3,
    total = 54 + row * p.height;
  const buffer = new ArrayBuffer(total),
    v = new DataView(buffer),
    out = new Uint8Array(buffer);
  v.setUint16(0, 0x424d);
  v.setUint32(2, total, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, p.width, true);
  v.setInt32(22, p.height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, total - 54, true);
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4,
        j = 54 + (p.height - y - 1) * row + x * 3;
      out[j] = p.data[i + 2];
      out[j + 1] = p.data[i + 1];
      out[j + 2] = p.data[i];
    }
  return buffer;
}
export function ico(
  images: { bytes: ArrayBuffer; width: number; height: number }[],
) {
  let offset = 6 + 16 * images.length;
  const result = new ArrayBuffer(
    offset + images.reduce((sum, p) => sum + p.bytes.byteLength, 0),
  );
  const v = new DataView(result),
    out = new Uint8Array(result);
  v.setUint16(2, 1, true);
  v.setUint16(4, images.length, true);
  images.forEach(({ bytes, width, height }, i) => {
    if (width > 256 || height > 256)
      throw new Error(
        "ICO supports up to 256 pixels on each side. Use Resize first.",
      );
    const p = 6 + i * 16;
    v.setUint8(p, width % 256);
    v.setUint8(p + 1, height % 256);
    v.setUint16(p + 4, 1, true);
    v.setUint16(p + 6, 32, true);
    v.setUint32(p + 8, bytes.byteLength, true);
    v.setUint32(p + 12, offset, true);
    out.set(new Uint8Array(bytes), offset);
    offset += bytes.byteLength;
  });
  return result;
}
export function stripMetadata(
  buffer: ArrayBuffer,
  type: "jpg" | "png",
  exifOnly: boolean,
) {
  const { parts, changes } = editMetadata(
    buffer,
    type,
    exifOnly ? "exif" : "private",
  );
  return {
    parts,
    removed: Object.values(changes).reduce((count, value) => count + value, 0),
  };
}
