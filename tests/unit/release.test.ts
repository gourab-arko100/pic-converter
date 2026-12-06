import { describe, expect, it } from "vitest";
import { difference } from "../../lib/difference";
import { inspectColor } from "../../lib/color";
import { editMetadata } from "../../lib/metadata";

const jpeg = (app: number, value: Uint8Array) => {
  const out = new Uint8Array(value.length + 10);
  out.set([255, 216, 255, app], 0);
  new DataView(out.buffer).setUint16(4, value.length + 2);
  out.set(value, 6);
  out.set([255, 218, 255, 217], 6 + value.length);
  return out.buffer;
};
const encode = (value: string) => new TextEncoder().encode(value);
const makeExif = () => {
  const tiff = new Uint8Array(87),
    d = new DataView(tiff.buffer);
  d.setUint16(0, 0x4d4d);
  d.setUint16(2, 42);
  d.setUint32(4, 8);
  d.setUint16(8, 2);
  d.setUint16(10, 274);
  d.setUint16(12, 3);
  d.setUint32(14, 1);
  d.setUint16(18, 6);
  d.setUint16(22, 34853);
  d.setUint16(24, 4);
  d.setUint32(26, 1);
  d.setUint32(30, 38);
  d.setUint16(38, 1);
  d.setUint16(40, 2);
  d.setUint16(42, 5);
  d.setUint32(44, 3);
  d.setUint32(48, 58);
  tiff.set(encode("private GPS synthetic"), 58);
  return Uint8Array.from([...encode("Exif\0\0"), ...tiff]);
};

describe("release verification", () => {
  it("distinguishes unchanged pixels and alpha-only differences", () => {
    const a = {
      width: 2,
      height: 1,
      data: Uint8ClampedArray.from([8, 9, 10, 100, 20, 30, 40, 0]),
    };
    const b = {
      ...a,
      data: Uint8ClampedArray.from([8, 9, 10, 100, 20, 30, 40, 1]),
    };
    expect(Array.from(difference(a, b, 1).slice(0, 4))).toEqual([
      20, 28, 38, 255,
    ]);
    expect(difference(a, b, 32)[4]).toBeGreaterThan(difference(a, b, 1)[4]);
    expect(() => difference(a, { ...b, width: 1 }, 1)).toThrow(
      "matching decoded dimensions",
    );
  });
  it("detects PNG depth, ICC and declared gamut", () => {
    const b = new Uint8Array(8 + 25 + 12 + 11);
    const d = new DataView(b.buffer);
    d.setUint32(8, 13);
    b.set(encode("IHDR"), 12);
    b[24] = 16;
    d.setUint32(33, 11);
    b.set(encode("iCCPDisplay P3\0"), 37);
    expect(inspectColor(b.buffer, "png")).toEqual({
      depth: 16,
      icc: "Display P3",
      gamut: "Wide gamut indicated by ICC name",
    });
  });
  it("scrubs GPS byte ranges and preserves orientation without re-encoding", () => {
    const original = jpeg(225, makeExif());
    const result = editMetadata(original, "jpg", "gps");
    const output = Uint8Array.from(result.parts.flatMap((p) => Array.from(p)));
    expect(result.changes).toEqual({ "EXIF GPS": 1 });
    expect(new TextDecoder().decode(output)).not.toContain(
      "private GPS synthetic",
    );
    const tiff = new DataView(output.buffer, 12);
    expect(tiff.getUint16(8)).toBe(1);
    expect(tiff.getUint16(18)).toBe(6);
    expect(output.slice(-4)).toEqual(new Uint8Array(original).slice(-4));
    expect(editMetadata(output.buffer, "jpg", "gps").changes).toEqual({});
  });
  it("keeps minimal orientation when clearing all other EXIF", () => {
    const result = editMetadata(jpeg(225, makeExif()), "jpg", "exif");
    expect(result.orientation).toBe(6);
    expect(result.parts[1].length).toBe(36);
  });
  it("removes JPEG XMP independently of scan data", () => {
    const result = editMetadata(
      jpeg(225, encode("http://ns.adobe.com/xap/1.0/\0<xmp/>")),
      "jpg",
      "xmp",
    );
    expect(result.changes).toEqual({ XMP: 1 });
    expect(result.parts.map((p) => [...p])).toEqual([
      [255, 216],
      [255, 218, 255, 217],
    ]);
  });
});
