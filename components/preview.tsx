"use client";
import { useEffect, useRef, useState } from "react";
import { Maximize, Scan, SplitSquareHorizontal } from "lucide-react";
import { runTask, message } from "../lib/client";
import { Heatmap } from "./heatmap";
import { resizeGeometry } from "../lib/transforms";
import type { Input, Options } from "../lib/image";
export function Preview({
  before,
  after,
  w,
  h,
  afterWidth,
  afterHeight,
  options,
  onChange,
  source,
  output,
}: {
  before: string;
  after?: string;
  w: number;
  h: number;
  afterWidth?: number;
  afterHeight?: number;
  options: Options;
  onChange: (o: Options) => void;
  source?: { blob: Blob; type: Input };
  output?: { blob: Blob; type: Input };
}) {
  const [split, setSplit] = useState(50),
    [side, setSide] = useState(false),
    [zoom, setZoom] = useState(100);
  const [actual, setActual] = useState(false),
    [pixel, setPixel] = useState("");
  const [view, setView] = useState<"split" | "original" | "result" | "heatmap">(
    "split",
  );
  const [full, setFull] = useState<{ before: string; after?: string }>(),
    [sample, setSample] = useState("");
  const pixelJob = useRef<AbortController | null>(null);
  useEffect(() => () => pixelJob.current?.abort(), []);
  const srcBlob = source?.blob,
    srcType = source?.type,
    outBlob = output?.blob,
    outType = output?.type;
  useEffect(() => {
    if (!actual || !srcBlob || !srcType) {
      setFull(undefined);
      return;
    }
    const job = new AbortController(),
      urls: string[] = [];
    void (async () => {
      try {
        const original = await runTask<Blob>(
          { kind: "full", source: { blob: srcBlob, type: srcType } },
          job.signal,
        );
        const result =
          outBlob && outType
            ? await runTask<Blob>(
                { kind: "full", source: { blob: outBlob, type: outType } },
                job.signal,
              )
            : undefined;
        if (job.signal.aborted) return;
        const before = URL.createObjectURL(original);
        urls.push(before);
        const after = result ? URL.createObjectURL(result) : undefined;
        if (after) urls.push(after);
        setFull({ before, after });
      } catch (error) {
        if (!job.signal.aborted) setSample(message(error));
      }
    })();
    return () => {
      job.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [actual, srcBlob, srcType, outBlob, outType]);
  async function inspect(x: number, y: number) {
    if (!source) return;
    pixelJob.current?.abort();
    const job = new AbortController();
    pixelJob.current = job;
    try {
      const rgba = await runTask<number[]>(
        { kind: "pixel", source, x, y },
        job.signal,
      );
      setSample("Source pixel " + x + ", " + y + " · RGBA " + rgba.join(", "));
    } catch (error) {
      if (!job.signal.aborted) setSample(message(error));
    }
  }
  const [resized, setResized] = useState("");
  const resize = after ? undefined : options.resize;
  useEffect(() => {
    if (!resize) {
      setResized("");
      return;
    }
    const img = new Image();
    img.onload = () => {
      const plan = resizeGeometry(w, h, resize),
        scale = Math.min(1, 900 / Math.max(plan.w, plan.h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(plan.w * scale));
      canvas.height = Math.max(1, Math.round(plan.h * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingQuality = "high";
      if (resize.fit === "contain") {
        ctx.fillStyle = options.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(
        img,
        plan.x * scale,
        plan.y * scale,
        plan.dw * scale,
        plan.dh * scale,
      );
      setResized(canvas.toDataURL("image/png"));
    };
    img.src = before;
    return () => {
      img.onload = null;
    };
  }, [before, w, h, resize, options.background]);
  const pan = useRef({ left: 0, top: 0 });
  const root = useRef<HTMLDivElement>(null),
    panes = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const cropDrag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const plane = useRef<HTMLDivElement>(null);
  const crop = after ? undefined : options.crop,
    rotation = after ? undefined : options.rotate;
  return (
    <div className="preview" ref={root}>
      {after && (
        <div className="preview-toolbar">
          <button
            className="icon-button"
            aria-label="Toggle side by side"
            aria-pressed={side}
            onClick={() => {
              setView("split");
              setSide(!side);
            }}
          >
            <SplitSquareHorizontal size={17} />
          </button>
          <button
            className="icon-button"
            aria-label={actual ? "Fit image" : "Actual pixels"}
            aria-pressed={actual}
            onClick={() => {
              setActual(!actual);
              setZoom(100);
            }}
          >
            <Scan size={17} />
          </button>
          <select
            aria-label="Comparison view"
            value={view}
            onChange={(e) => {
              setSide(false);
              setView(e.target.value as typeof view);
            }}
          >
            <option value="split">Before and after</option>
            <option value="original">Original</option>
            <option value="result">Result</option>
            <option value="heatmap">Difference heatmap</option>
          </select>
          <label>
            Zoom{" "}
            <input
              aria-label="Preview zoom"
              type="range"
              min="50"
              max="300"
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
            />
          </label>
          <button
            className="icon-button"
            aria-label="Fullscreen preview"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void root.current?.requestFullscreen().catch(() => {});
            }}
          >
            <Maximize size={16} />
          </button>
        </div>
      )}
      {view === "heatmap" && source && output && after ? (
        <Heatmap
          source={source}
          output={output}
          disabled={
            afterWidth !== undefined && (afterWidth !== w || afterHeight !== h)
          }
          zoom={zoom}
          width={actual ? w : undefined}
          pan={pan}
        />
      ) : (
        <div
          className="preview-scroller"
          ref={(element) => {
            panes.current = element;
            if (element) {
              element.scrollLeft = pan.current.left;
              element.scrollTop = pan.current.top;
            }
          }}
          onScroll={(e) => {
            pan.current.left = e.currentTarget.scrollLeft;
            pan.current.top = e.currentTarget.scrollTop;
          }}
          onPointerDown={(e) => {
            if (crop || !after || !panes.current) return;
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              left: panes.current.scrollLeft,
              top: panes.current.scrollTop,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current && panes.current) {
              panes.current.scrollLeft =
                drag.current.left + drag.current.x - e.clientX;
              panes.current.scrollTop =
                drag.current.top + drag.current.y - e.clientY;
            }
            const img = e.currentTarget.querySelector("img");
            if (!after || !img || !img.naturalWidth) return;
            const box = img.getBoundingClientRect(),
              x = (e.clientX - box.left) / box.width,
              y = (e.clientY - box.top) / box.height;
            if (x >= 0 && x < 1 && y >= 0 && y < 1) {
              setPixel(Math.floor(x * w) + ", " + Math.floor(y * h) + " px");
            } else setPixel("");
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            drag.current = null;
            if (
              !start ||
              Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4
            )
              return;
            const bounds = plane.current
              ?.querySelector("img")
              ?.getBoundingClientRect();
            if (!bounds || !bounds.width || !bounds.height) return;
            const x = Math.floor(
              ((e.clientX - bounds.left) * w) / bounds.width,
            );
            const y = Math.floor(
              ((e.clientY - bounds.top) * h) / bounds.height,
            );
            if (x >= 0 && x < w && y >= 0 && y < h) void inspect(x, y);
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerLeave={() => setPixel("")}
        >
          <div
            className={
              "preview-images " +
              (side && after ? "side " : "") +
              (actual ? "actual" : "")
            }
            style={{
              width: actual
                ? ((w * zoom) / 100) * (side && after ? 2 : 1)
                : zoom + "%",
            }}
          >
            <div
              ref={plane}
              className="image-plane"
              style={{
                ...(crop
                  ? { width: "min(100%, " + (480 * w) / h + "px)" }
                  : {}),
                ...(rotation
                  ? {
                      transform:
                        "rotate(" +
                        rotation.angle +
                        "deg) scale(" +
                        (rotation.horizontal ? -1 : 1) +
                        "," +
                        (rotation.vertical ? -1 : 1) +
                        ")",
                    }
                  : {}),
              }}
            >
              <img
                alt={
                  resized
                    ? "Live resize preview"
                    : view === "result"
                      ? "Processed preview"
                      : "Original preview"
                }
                src={
                  view === "result" && after
                    ? (full?.after ?? after)
                    : resized || (full?.before ?? before)
                }
                draggable={false}
              />
              {after && view === "split" && !side && (
                <img
                  className="reveal"
                  alt="Processed preview"
                  src={full?.after ?? after}
                  draggable={false}
                  style={{ clipPath: "inset(0 0 0 " + split + "%)" }}
                />
              )}
              {after && view === "split" && !side && (
                <span className="divider" style={{ left: split + "%" }} />
              )}
              {crop && (
                <div
                  className="crop-box"
                  style={{
                    left: crop.x + "%",
                    top: crop.y + "%",
                    width: Math.min(crop.width, 100 - crop.x) + "%",
                    height: Math.min(crop.height, 100 - crop.y) + "%",
                  }}
                  onPointerDown={(e) => {
                    cropDrag.current = {
                      x: e.clientX,
                      y: e.clientY,
                      left: crop.x,
                      top: crop.y,
                    };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const from = cropDrag.current,
                      box = plane.current?.getBoundingClientRect();
                    if (from && box)
                      onChange({
                        ...options,
                        crop: {
                          ...crop,
                          x: Math.max(
                            0,
                            Math.min(
                              100 - crop.width,
                              from.left +
                                ((e.clientX - from.x) * 100) / box.width,
                            ),
                          ),
                          y: Math.max(
                            0,
                            Math.min(
                              100 - crop.height,
                              from.top +
                                ((e.clientY - from.y) * 100) / box.height,
                            ),
                          ),
                        },
                      });
                  }}
                  onPointerUp={() => {
                    cropDrag.current = null;
                  }}
                  onPointerCancel={() => {
                    cropDrag.current = null;
                  }}
                />
              )}
            </div>
            {after && side && (
              <div className="image-plane">
                <img
                  alt="Processed preview"
                  src={full?.after ?? after}
                  draggable={false}
                />
              </div>
            )}
          </div>
        </div>
      )}
      {after && view === "split" && (
        <div className="comparison-control">
          <span>Original</span>
          {!side && (
            <input
              aria-label="Before and after split"
              type="range"
              min="0"
              max="100"
              value={split}
              onChange={(e) => setSplit(+e.target.value)}
            />
          )}
          <span>Result</span>
        </div>
      )}
      {after && view === "split" && (
        <p className="pixel-info" aria-live="polite">
          {sample ||
            (actual && !full
              ? "Loading full-resolution preview…"
              : pixel
                ? "Source position " + pixel
                : "Click the image to inspect its source RGBA values.")}
        </p>
      )}
    </div>
  );
}
