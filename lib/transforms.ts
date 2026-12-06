import { validateSize, type Options } from "./image";
export function canvas(w: number, h: number) {
  validateSize(w, h);
  const fallback = typeof document !== "undefined";
  if (fallback && w * h > 4_000_000)
    throw new Error(
      "Basic Canvas compatibility mode is limited to 4 megapixels.",
    );
  const c = fallback
    ? (document.createElement("canvas") as HTMLCanvasElement & {
        convertToBlob: OffscreenCanvas["convertToBlob"];
      })
    : new OffscreenCanvas(w, h);
  if (fallback && c instanceof HTMLCanvasElement) {
    c.width = w;
    c.height = h;
    c.convertToBlob = (options) =>
      new Promise<Blob>((resolve, reject) =>
        c.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error("Canvas encoding failed.")),
          options?.type,
          options?.quality,
        ),
      );
  }
  const settings: CanvasRenderingContext2DSettings = {
    willReadFrequently: true,
    colorSpace: "srgb",
  };
  const ctx = fallback
    ? (c as HTMLCanvasElement).getContext("2d", settings)
    : (c as OffscreenCanvas).getContext("2d", settings);
  if (!ctx) throw new Error("Unable to allocate an image canvas.");
  ctx.imageSmoothingQuality = "high";
  return { c, ctx };
}
export function toCanvas(pixels: ImageData) {
  const { c, ctx } = canvas(pixels.width, pixels.height);
  ctx.putImageData(pixels, 0, 0);
  return { c, ctx };
}
export function resizeGeometry(
  sw: number,
  sh: number,
  r: NonNullable<Options["resize"]>,
) {
  let w = Math.max(
    1,
    Math.round(r.percent ? (sw * r.percent) / 100 : r.width || sw),
  );
  let h = Math.max(
    1,
    Math.round(r.percent ? (sh * r.percent) / 100 : r.height || sh),
  );
  const contain = Math.min(w / sw, h / sh);
  const scale = r.fit === "cover" ? Math.max(w / sw, h / sh) : contain;
  let dw = w,
    dh = h;
  if (r.fit === "stretch") {
    if (!r.upscale) {
      w = Math.min(w, sw);
      h = Math.min(h, sh);
      dw = w;
      dh = h;
    }
  } else {
    const allowed = r.upscale ? scale : Math.min(scale, 1);
    dw = Math.max(1, Math.round(sw * allowed));
    dh = Math.max(1, Math.round(sh * allowed));
    if (r.fit === "fit") {
      w = dw;
      h = dh;
    } else if (!r.upscale) {
      w = Math.min(w, sw);
      h = Math.min(h, sh);
    }
  }
  return { w, h, dw, dh, x: (w - dw) / 2, y: (h - dh) / 2 };
}
export function cropGeometry(
  sw: number,
  sh: number,
  crop: NonNullable<Options["crop"]>,
) {
  const x = Math.min(sw - 1, Math.max(0, Math.round((sw * crop.x) / 100)));
  const y = Math.min(sh - 1, Math.max(0, Math.round((sh * crop.y) / 100)));
  return {
    x,
    y,
    w: Math.max(1, Math.min(sw - x, Math.round((sw * crop.width) / 100))),
    h: Math.max(1, Math.min(sh - y, Math.round((sh * crop.height) / 100))),
  };
}
export async function transform(src: ImageData, o: Options, mark?: ImageData) {
  if (
    !o.crop &&
    !o.resize &&
    !o.rotate &&
    !o.mark &&
    o.format !== "jpg" &&
    o.format !== "bmp"
  )
    return src;
  let stage = toCanvas(src);
  if (o.crop) {
    const { x, y, w, h } = cropGeometry(src.width, src.height, o.crop);
    const next = canvas(w, h);
    next.ctx.drawImage(stage.c, x, y, w, h, 0, 0, w, h);
    stage.c.width = 1;
    stage.c.height = 1;
    stage = next;
  }
  if (o.resize) {
    const { w, h, dw, dh, x, y } = resizeGeometry(
      stage.c.width,
      stage.c.height,
      o.resize,
    );
    const next = canvas(w, h);
    if (o.resize.fit === "contain") {
      next.ctx.fillStyle = o.background;
      next.ctx.fillRect(0, 0, w, h);
    }
    next.ctx.drawImage(stage.c, x, y, dw, dh);
    stage.c.width = 1;
    stage.c.height = 1;
    stage = next;
  }
  if (o.rotate) {
    const { angle, horizontal, vertical } = o.rotate;
    const rad = (angle * Math.PI) / 180,
      w = stage.c.width,
      h = stage.c.height;
    const abs = (v: number) => (Math.abs(v) < 1e-10 ? 0 : Math.abs(v));
    const next = canvas(
      Math.ceil(w * abs(Math.cos(rad)) + h * abs(Math.sin(rad))),
      Math.ceil(w * abs(Math.sin(rad)) + h * abs(Math.cos(rad))),
    );
    next.ctx.translate(next.c.width / 2, next.c.height / 2);
    next.ctx.rotate(rad);
    next.ctx.scale(horizontal ? -1 : 1, vertical ? -1 : 1);
    next.ctx.drawImage(stage.c, -w / 2, -h / 2);
    stage.c.width = 1;
    stage.c.height = 1;
    stage = next;
  }
  if (o.mark && (o.mark.text.trim() || mark)) {
    const m = o.mark,
      { ctx, c } = stage;
    const x = m.position.includes("left")
      ? 0.15
      : m.position.includes("right")
        ? 0.85
        : 0.5;
    const y = m.position.includes("top")
      ? 0.15
      : m.position.includes("bottom")
        ? 0.85
        : 0.5;
    ctx.save();
    ctx.translate(c.width * x, c.height * y);
    ctx.rotate((m.angle * Math.PI) / 180);
    ctx.globalAlpha = m.opacity / 100;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = m.color;
    ctx.font = "600 " + m.size + "px sans-serif";
    if (mark) {
      const w = Math.min(c.width * 0.22, m.size * 4),
        h = (w * mark.height) / mark.width;
      const watermark = toCanvas(mark).c;
      ctx.drawImage(watermark, -w / 2, -h / 2, w, h);
      watermark.width = 1;
      watermark.height = 1;
    } else ctx.fillText(m.text, 0, 0, c.width * 0.92);
    ctx.restore();
  }
  if (o.format === "jpg" || o.format === "bmp") {
    stage.ctx.save();
    stage.ctx.resetTransform();
    stage.ctx.globalCompositeOperation = "destination-over";
    stage.ctx.fillStyle = o.background;
    stage.ctx.fillRect(0, 0, stage.c.width, stage.c.height);
    stage.ctx.restore();
  }
  try {
    return stage.ctx.getImageData(0, 0, stage.c.width, stage.c.height);
  } finally {
    stage.c.width = 1;
    stage.c.height = 1;
  }
}
