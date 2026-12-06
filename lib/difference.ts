import type { Pixels } from "./quality";

export function difference(a: Pixels, b: Pixels, sensitivity: number) {
  if (a.width !== b.width || a.height !== b.height)
    throw new Error("A pixel heatmap requires matching decoded dimensions.");
  const gain = Math.max(1, Math.min(32, sensitivity));
  const data = new Uint8ClampedArray(a.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const delta = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
      Math.abs(a.data[i + 3] - b.data[i + 3]),
    );
    const level = Math.min(1, (delta * gain) / 255);
    data[i] = delta ? 70 + 185 * Math.min(1, level * 2) : 20;
    data[i + 1] = delta ? 20 + 200 * level : 28;
    data[i + 2] = delta ? 130 - 80 * level : 38;
    data[i + 3] = 255;
  }
  return data;
}
