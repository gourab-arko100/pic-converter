import { describe, expect, it } from "vitest";
import { detect, filename, preflight, validateSize } from "../../lib/image";
import { analyze } from "../../lib/quality";
import { cropGeometry, resizeGeometry } from "../../lib/transforms";
import { ico, stripMetadata } from "../../lib/containers";
const buffer = (items: number[]) => Uint8Array.from(items).buffer;
describe("file signatures and boundaries", () => {
  it("recognizes bytes rather than filenames", () => {
    expect(detect(buffer([137, 80, 78, 71, 13, 10, 26, 10]))).toBe("png");
    expect(detect(buffer([255, 216, 255]))).toBe("jpg");
    expect(detect(new TextEncoder().encode("RIFF0000WEBP").buffer)).toBe(
      "webp",
    );
    expect(detect(new TextEncoder().encode("0000ftypavif").buffer)).toBe(
      "avif",
    );
    expect(detect(new TextEncoder().encode("0000ftypheic").buffer)).toBe(
      "heic",
    );
    expect(detect(buffer([1, 2, 3]))).toBeUndefined();
  });
  it("rejects a PNG decompression bomb before decoding", () => {
    const b = new ArrayBuffer(24),
      v = new DataView(b);
    v.setUint32(16, 16384);
    v.setUint32(20, 16384);
    expect(() => preflight(b, "png")).toThrow("safe working size");
    expect(() => validateSize(6000, 4000)).not.toThrow();
  });
  it("constructs genuine ICO directories and safe filenames", () => {
    const blob = ico([{ bytes: buffer([1, 2, 3]), width: 256, height: 256 }]);
    expect(detect(blob)).toBe("ico");
    expect(new DataView(blob).getUint32(18, true)).toBe(22);
    expect(filename("../my:photo.jpg", "png")).toBe(".._my_photo.png");
  });
});
describe("quality analysis", () => {
  const image = (values: number[]) => ({
    width: 2,
    height: 1,
    data: new Uint8ClampedArray(values),
  });
  const input = image([255, 0, 128, 255, 0, 0, 0, 0]);
  it("checks exact color and alpha values", () => {
    const q = analyze(input, input);
    expect(q).toMatchObject({
      exact: true,
      mse: 0,
      matching: 100,
      ssim: 1,
      alpha: true,
      psnr: Infinity,
    });
  });
  it("counts hidden RGB in exact matching and ignores it in composited SSIM", () => {
    const q = analyze(input, image([255, 0, 128, 255, 8, 0, 0, 0]));
    expect(q).toMatchObject({
      exact: false,
      matching: 50,
      mse: 8,
      ssim: 1,
      alpha: true,
    });
  });
  it("withholds comparisons for different dimensions", () => {
    expect(analyze(input, { ...input, width: 1 }).matching).toBeNull();
  });
});
describe("editing geometry and metadata", () => {
  it("maps crop bounds to original pixel coordinates", () =>
    expect(
      cropGeometry(2400, 1600, { x: 25, y: 10, width: 50, height: 25 }),
    ).toEqual({ x: 600, y: 160, w: 1200, h: 400 }));
  it("constrains output without upscaling", () =>
    expect(
      resizeGeometry(400, 200, {
        width: 800,
        height: 800,
        percent: 0,
        fit: "fit",
        upscale: false,
      }),
    ).toMatchObject({ w: 400, h: 200, dw: 400, dh: 200 }));
  it("removes JPEG EXIF without touching the scan", () => {
    const data = buffer([
      255, 216, 255, 225, 0, 8, 69, 120, 105, 102, 0, 0, 255, 218, 0, 2, 77,
      255, 217,
    ]);
    const r = stripMetadata(data, "jpg", true);
    expect(r.removed).toBe(1);
    expect(r.parts.flatMap((p) => Array.from(p))).toEqual([
      255, 216, 255, 218, 0, 2, 77, 255, 217,
    ]);
  });
});
