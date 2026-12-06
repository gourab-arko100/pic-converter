import { prepare, validateSize } from "./image";
import { runWorker } from "./client";

async function rasterizeSVG(blob: Blob, signal?: AbortSignal) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  const stop = () => {
    img.removeAttribute("src");
  };
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, 15_000);
  try {
    img.src = url;
    await img.decode();
    signal?.throwIfAborted();
    const w = img.naturalWidth,
      h = img.naturalHeight;
    validateSize(w, h);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    try {
      const ctx = canvas.getContext("2d", { colorSpace: "srgb" });
      if (!ctx) throw new Error("Unable to allocate an SVG canvas.");
      ctx.drawImage(img, 0, 0);
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) =>
            value
              ? resolve(value)
              : reject(new Error("SVG raster encoding failed.")),
          "image/png",
        ),
      );
    } finally {
      canvas.width = 1;
      canvas.height = 1;
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
    URL.revokeObjectURL(url);
  }
}

export async function prepareRaster(file: File, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const source = await prepare(file);
  signal?.throwIfAborted();
  if (source.type !== "svg" && source.type !== "heic")
    return { ...source, inputType: source.type };
  const blob =
    source.type === "svg"
      ? await rasterizeSVG(source.blob, signal)
      : await runWorker<Blob>(
          () => new Worker(new URL("./heic.worker.ts", import.meta.url)),
          source.blob,
          signal,
          undefined,
          30_000,
        );
  signal?.throwIfAborted();
  return { type: "png" as const, blob, inputType: source.type };
}
