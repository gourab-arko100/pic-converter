export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}
export function analyze(a: Pixels, b: Pixels) {
  const sameSize = a.width === b.width && a.height === b.height;
  if (!sameSize)
    return {
      sameSize,
      exact: false,
      matching: null,
      mse: null,
      psnr: null,
      ssim: null,
      alpha: null,
      transparent: null,
    };
  let error = 0,
    matches = 0,
    alpha = true,
    transparent = false,
    ssim = 0,
    tiles = 0;
  const luminance = (d: Uint8ClampedArray, i: number) =>
    255 +
    (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] - 255) *
      (d[i + 3] / 255);
  for (let y = 0; y < a.height; y += 8)
    for (let x = 0; x < a.width; x += 8) {
      let sx = 0,
        sy = 0,
        xx = 0,
        yy = 0,
        xy = 0,
        n = 0;
      for (let j = y; j < Math.min(y + 8, a.height); j++)
        for (let k = x; k < Math.min(x + 8, a.width); k++) {
          const i = (j * a.width + k) * 4;
          let changed = false;
          for (let c = 0; c < 4; c++) {
            const delta = a.data[i + c] - b.data[i + c];
            error += delta * delta;
            changed ||= delta !== 0;
          }
          matches += Number(!changed);
          alpha &&= a.data[i + 3] === b.data[i + 3];
          transparent ||= a.data[i + 3] < 255;
          const u = luminance(a.data, i),
            v = luminance(b.data, i);
          sx += u;
          sy += v;
          xx += u * u;
          yy += v * v;
          xy += u * v;
          n++;
        }
      const mx = sx / n,
        my = sy / n,
        c1 = 6.5025,
        c2 = 58.5225;
      ssim +=
        ((2 * mx * my + c1) * (2 * (xy / n - mx * my) + c2)) /
        ((mx * mx + my * my + c1) * (xx / n - mx * mx + yy / n - my * my + c2));
      tiles++;
    }
  const count = a.width * a.height;
  const mse = error / (count * 4);
  return {
    sameSize,
    exact: matches === count,
    matching: (matches / count) * 100,
    mse,
    psnr: mse ? 10 * Math.log10(65025 / mse) : Infinity,
    ssim: ssim / tiles,
    alpha,
    transparent,
  };
}
export type Quality = ReturnType<typeof analyze>;
