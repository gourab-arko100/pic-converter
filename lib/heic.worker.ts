import { heicTo } from "heic-to/csp";
import { validateSize } from "./image";

self.onmessage = async ({ data }: MessageEvent<Blob>) => {
  let image: ImageBitmap | undefined;
  try {
    image = await heicTo({ blob: data, type: "bitmap" });
    validateSize(image.width, image.height);
    const c = new OffscreenCanvas(image.width, image.height),
      ctx = c.getContext("2d");
    if (!ctx) throw new Error("Unable to allocate a HEIC canvas.");
    try {
      ctx.drawImage(image, 0, 0);
      self.postMessage({ value: await c.convertToBlob({ type: "image/png" }) });
    } finally {
      c.width = 1;
      c.height = 1;
    }
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    image?.close();
  }
};
