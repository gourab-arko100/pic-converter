import { convert, iconSet, read, thumbnail } from "./engine";
import { difference } from "./difference";
import { analyze } from "./quality";
import type { ColorInfo } from "./color";
import type { Options, Input } from "./image";

type Source = { blob: Blob; type: Input; inputType?: Input; color?: ColorInfo };
export type Task =
  | { kind: "inspect" | "icons"; source: Source }
  | { kind: "convert"; source: Source; options: Options; mark?: Source }
  | { kind: "compare"; source: Source; second: Source }
  | { kind: "pixel"; source: Source; x: number; y: number }
  | { kind: "full"; source: Source }
  | { kind: "difference"; source: Source; second: Source; sensitivity: number };

export async function executeTask(
  data: Task,
  phase: (value: string) => void = () => {},
  check: () => void = () => {},
) {
  const { source } = data;
  check();
  if (data.kind === "convert")
    return convert(
      source.blob,
      source.type,
      data.options,
      (value) => {
        check();
        phase(value);
      },
      data.mark,
      source.color,
      source.inputType,
    );
  if (data.kind === "icons") return iconSet(source.blob, source.type);
  const p = await read(source.blob, source.type);
  check();
  if (data.kind === "pixel") {
    const x = Math.max(0, Math.min(p.width - 1, Math.floor(data.x))),
      y = Math.max(0, Math.min(p.height - 1, Math.floor(data.y)));
    const index = (y * p.width + x) * 4;
    return Array.from(p.data.subarray(index, index + 4));
  }
  if (data.kind === "full") return thumbnail(p, Math.max(p.width, p.height));
  if (data.kind === "compare" || data.kind === "difference") {
    const q = await read(data.second.blob, data.second.type);
    check();
    if (data.kind === "difference")
      return thumbnail(
        new ImageData(difference(p, q, data.sensitivity), p.width, p.height),
        Math.max(p.width, p.height),
      );
    return {
      quality: analyze(p, q),
      originalWidth: p.width,
      originalHeight: p.height,
      width: q.width,
      height: q.height,
    };
  }
  let alpha = false;
  for (let i = 3; i < p.data.length && !alpha; i += 4) alpha = p.data[i] < 255;
  return {
    width: p.width,
    height: p.height,
    alpha,
    preview: await thumbnail(p),
  };
}
