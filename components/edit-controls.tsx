"use client";
import { useState } from "react";
import {
  FlipHorizontal,
  FlipVertical,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import type { Options } from "../lib/image";
import type { Route } from "../lib/tools";
export const initialCrop = { x: 0, y: 0, width: 100, height: 100 };
const initialRotation = { angle: 0, horizontal: false, vertical: false };
export const initialResize: NonNullable<Options["resize"]> = {
  width: 1920,
  height: 1080,
  percent: 0,
  fit: "fit",
  upscale: false,
};
const initialMark = {
  text: "",
  color: "#ffffff",
  size: 36,
  opacity: 65,
  position: "bottom right",
  angle: 0,
};
export function editing(route: Route): Partial<Options> {
  if (route === "resize") return { resize: initialResize, mode: "maximum" };
  if (route === "crop") return { crop: initialCrop, mode: "maximum" };
  if (route === "rotate") return { rotate: initialRotation, mode: "maximum" };
  if (route === "watermark") return { mark: initialMark, mode: "maximum" };
  if (route === "compress") return { optimize: true };
  return {};
}
const presets = [
  ["Full HD", 1920, 1080],
  ["2K QHD", 2560, 1440],
  ["4K UHD", 3840, 2160],
  ["Instagram post", 1080, 1080],
  ["Instagram story", 1080, 1920],
  ["Facebook cover", 820, 312],
  ["YouTube thumbnail", 1280, 720],
  ["LinkedIn profile", 400, 400],
  ["Website thumbnail", 400, 225],
] as const;
export function EditControls({
  o,
  change,
  width,
  height,
}: {
  o: Options;
  change: (o: Options) => void;
  width?: number;
  height?: number;
}) {
  const r = o.resize,
    c = o.crop,
    t = o.rotate,
    m = o.mark;
  const [ratio, setRatio] = useState(""),
    [custom, setCustom] = useState("1:1");
  function cropRatio(value: string) {
    if (!width || !height) return;
    const [a, b] = value.split(":").map(Number);
    if (!(a > 0 && b > 0 && Number.isFinite(a / b))) return;
    const ratio = ((a / b) * height) / width;
    const w = Math.min(100, 100 * ratio),
      h = Math.min(100, 100 / ratio);
    change({
      ...o,
      crop: { x: (100 - w) / 2, y: (100 - h) / 2, width: w, height: h },
    });
  }
  return (
    <>
      {r && (
        <div className="editor-fields">
          <h3>Resize</h3>
          <label className="field">
            Preset
            <select
              defaultValue=""
              onChange={(e) => {
                const p = presets.find(([name]) => name === e.target.value);
                if (p)
                  change({
                    ...o,
                    resize: { ...r, width: p[1], height: p[2], percent: 0 },
                  });
              }}
            >
              <option value="">Custom size</option>
              {presets.map(([name, w, h]) => (
                <option key={name} value={name}>
                  {name} · {w} × {h}
                </option>
              ))}
            </select>
          </label>
          <div className="two-fields">
            {(["width", "height"] as const).map((k) => (
              <label className="field" key={k}>
                {k}
                <input
                  type="number"
                  min="1"
                  max="16384"
                  value={r[k]}
                  onChange={(e) =>
                    change({
                      ...o,
                      resize: { ...r, [k]: +e.target.value, percent: 0 },
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label className="field">
            Scale percentage
            <input
              type="number"
              min="0"
              max="1000"
              value={r.percent || ""}
              placeholder="Use pixel dimensions"
              onChange={(e) =>
                change({ ...o, resize: { ...r, percent: +e.target.value } })
              }
            />
          </label>
          <label className="field">
            Sizing method
            <select
              value={r.fit}
              onChange={(e) =>
                change({
                  ...o,
                  resize: { ...r, fit: e.target.value as typeof r.fit },
                })
              }
            >
              <option value="fit">Fit · keep aspect ratio</option>
              <option value="contain">Contain · add padding</option>
              <option value="cover">Cover · crop to fill</option>
              <option value="stretch">Stretch · unlock aspect ratio</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={r.upscale}
              onChange={(e) =>
                change({ ...o, resize: { ...r, upscale: e.target.checked } })
              }
            />{" "}
            Allow upscaling
          </label>
          {r.upscale && (
            <p className="hint">
              Upscaling adds pixels but cannot recover source detail.
            </p>
          )}
        </div>
      )}
      {c && (
        <div className="editor-fields">
          <h3>Crop region</h3>
          <label className="field">
            Aspect ratio
            <select
              value={ratio}
              onChange={(e) => {
                setRatio(e.target.value);
                cropRatio(
                  e.target.value === "custom" ? custom : e.target.value,
                );
              }}
            >
              <option value="">Freeform</option>
              {["1:1", "4:3", "3:2", "16:9", "9:16"].map((k) => (
                <option key={k}>{k}</option>
              ))}
              <option value="custom">Custom ratio</option>
            </select>
          </label>
          {ratio === "custom" && (
            <label className="field">
              Custom ratio (width:height)
              <input
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  cropRatio(e.target.value);
                }}
              />
            </label>
          )}
          <div className="two-fields">
            {(["x", "y", "width", "height"] as const).map((k) => (
              <label className="field" key={k}>
                {k} (%)
                <input
                  type="number"
                  min={k === "x" || k === "y" ? 0 : 1}
                  max="100"
                  step="0.1"
                  value={Math.round(c[k] * 10) / 10}
                  onChange={(e) =>
                    change({
                      ...o,
                      crop: {
                        ...c,
                        [k]: Math.max(0, Math.min(100, +e.target.value)),
                      },
                    })
                  }
                />
              </label>
            ))}
          </div>
          <label className="field">
            Crop zoom
            <input
              type="range"
              min="10"
              max="100"
              value={100 - Math.min(c.width, c.height) + 10}
              onChange={(e) => {
                const edge = 110 - +e.target.value;
                change({
                  ...o,
                  crop: {
                    width: edge,
                    height: edge,
                    x: (100 - edge) / 2,
                    y: (100 - edge) / 2,
                  },
                });
              }}
            />
          </label>
          <button
            className="button secondary"
            onClick={() => {
              setRatio("");
              change({ ...o, crop: initialCrop });
            }}
          >
            Reset crop
          </button>
        </div>
      )}
      {t && (
        <div className="editor-fields">
          <h3>Transform</h3>
          <div className="action-row">
            <button
              className="button secondary"
              aria-label="Rotate left"
              onClick={() =>
                change({ ...o, rotate: { ...t, angle: (t.angle - 90) % 360 } })
              }
            >
              <RotateCcw size={16} />
            </button>
            <button
              className="button secondary"
              aria-label="Rotate right"
              onClick={() =>
                change({ ...o, rotate: { ...t, angle: (t.angle + 90) % 360 } })
              }
            >
              <RotateCw size={16} />
            </button>
            <button
              className="button secondary"
              onClick={() =>
                change({ ...o, rotate: { ...t, angle: (t.angle + 180) % 360 } })
              }
            >
              180°
            </button>
            <button
              className="button secondary"
              aria-label="Flip horizontally"
              aria-pressed={t.horizontal}
              onClick={() =>
                change({ ...o, rotate: { ...t, horizontal: !t.horizontal } })
              }
            >
              <FlipHorizontal size={16} />
            </button>
            <button
              className="button secondary"
              aria-label="Flip vertically"
              aria-pressed={t.vertical}
              onClick={() =>
                change({ ...o, rotate: { ...t, vertical: !t.vertical } })
              }
            >
              <FlipVertical size={16} />
            </button>
          </div>
          <label className="field">
            Angle in degrees
            <input
              type="number"
              value={t.angle}
              onChange={(e) =>
                change({ ...o, rotate: { ...t, angle: +e.target.value % 360 } })
              }
            />
          </label>
          <button
            className="button secondary"
            onClick={() => change({ ...o, rotate: initialRotation })}
          >
            Reset transforms
          </button>
        </div>
      )}
      {m && (
        <div className="editor-fields">
          <h3>Watermark</h3>
          <label className="field">
            Text
            <input
              value={m.text}
              onChange={(e) =>
                change({ ...o, mark: { ...m, text: e.target.value } })
              }
            />
          </label>
          <label className="field">
            Image watermark
            <input
              type="file"
              accept="image/*"
              onChange={(e) =>
                change({ ...o, mark: { ...m, image: e.target.files?.[0] } })
              }
            />
          </label>
          {m.image && (
            <button
              className="button secondary"
              onClick={() => change({ ...o, mark: { ...m, image: undefined } })}
            >
              Use text instead
            </button>
          )}
          <div className="two-fields">
            <label className="field">
              Font size
              <input
                type="number"
                min="1"
                value={m.size}
                onChange={(e) =>
                  change({
                    ...o,
                    mark: { ...m, size: Math.max(1, +e.target.value) },
                  })
                }
              />
            </label>
            <label className="field">
              Angle
              <input
                type="number"
                value={m.angle}
                onChange={(e) =>
                  change({ ...o, mark: { ...m, angle: +e.target.value } })
                }
              />
            </label>
          </div>
          <label className="field color-field">
            Color
            <input
              type="color"
              value={m.color}
              onChange={(e) =>
                change({ ...o, mark: { ...m, color: e.target.value } })
              }
            />
          </label>
          <label className="field">
            Opacity <span className="value">{m.opacity}%</span>
            <input
              type="range"
              min="0"
              max="100"
              value={m.opacity}
              onChange={(e) =>
                change({ ...o, mark: { ...m, opacity: +e.target.value } })
              }
            />
          </label>
          <label className="field">
            Position
            <select
              value={m.position}
              onChange={(e) =>
                change({ ...o, mark: { ...m, position: e.target.value } })
              }
            >
              {[
                "bottom right",
                "bottom left",
                "center",
                "top right",
                "top left",
              ].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
      )}
    </>
  );
}
