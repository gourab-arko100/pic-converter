"use client";
import { BadgeCheck, SlidersHorizontal, Sparkles, Zap } from "lucide-react";
import { formats, type Mode, type Options, type Format } from "../lib/image";
export const formatNames: Record<Format, string> = {
  png: "PNG",
  webp: "WebP",
  jpg: "JPEG",
  avif: "AVIF",
  bmp: "BMP",
  ico: "ICO",
};
const modes = [
  ["lossless", "Verified Lossless", "Compare every decoded pixel", BadgeCheck],
  ["maximum", "Maximum Quality", "Highest encoder quality", Sparkles],
  ["smart", "Smart Compression", "Balance quality and file size", Zap],
] as const;
export function SettingsPanel({
  options: o,
  change,
  action,
  children,
  disabled = false,
}: {
  options: Options;
  change: (o: Options) => void;
  action: React.ReactNode;
  children?: React.ReactNode;
  disabled?: boolean;
}) {
  function mode(value: Mode) {
    change({
      ...o,
      mode: value,
      originalBytes: value === "lossless" ? false : o.originalBytes,
      format:
        value === "lossless" && !["png", "webp"].includes(o.format)
          ? "png"
          : o.format,
    });
  }
  return (
    <section className="panel settings-panel">
      <div className="panel-heading">
        <SlidersHorizontal size={18} />
        <h2>Conversion settings</h2>
      </div>
      <fieldset disabled={disabled} className="panel-body">
        <label className="field">
          Output format
          <select
            aria-label="Output format"
            value={o.format}
            onChange={(e) => change({ ...o, format: e.target.value as Format })}
          >
            {Object.keys(formats).map((key) => (
              <option
                key={key}
                value={key}
                disabled={
                  o.mode === "lossless" && !["png", "webp"].includes(key)
                }
              >
                {formatNames[key as Format]}
              </option>
            ))}
          </select>
        </label>
        <div className="mode-label" id="mode-label">
          Conversion mode
        </div>
        <div role="group" aria-labelledby="mode-label" className="mode-list">
          {modes.map(([id, label, detail, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={o.mode === id}
              className={"mode " + (o.mode === id ? "selected" : "")}
              onClick={() => mode(id)}
            >
              <Icon size={17} />
              <span>
                <strong>{label}</strong>
                <small>{detail}</small>
              </span>
              <i aria-hidden="true" />
            </button>
          ))}
        </div>
        {o.mode === "smart" && (
          <label className="field">
            Compression preset
            <select
              aria-label="Compression preset"
              value={o.preset ?? "custom"}
              onChange={(e) => {
                const preset = e.target.value as Options["preset"];
                change({
                  ...o,
                  preset,
                  quality:
                    preset === "balanced"
                      ? 82
                      : preset === "small"
                        ? 50
                        : o.quality,
                  target: preset === "custom" ? o.target : 0,
                });
              }}
            >
              <option value="balanced">Balanced</option>
              <option value="small">Small File</option>
              <option value="custom">Custom</option>
            </select>
          </label>
        )}
        {o.mode === "smart" && (!o.preset || o.preset === "custom") && (
          <>
            <label className="field">
              Encoder quality <span className="value">{o.quality}</span>
              <input
                type="range"
                min="1"
                max="100"
                value={o.quality}
                onChange={(e) => change({ ...o, quality: +e.target.value })}
              />
            </label>
            <label className="field">
              Target size in KiB
              <input
                type="number"
                min="0"
                placeholder="Optional"
                value={o.target ? Math.round(o.target / 1024) : ""}
                onChange={(e) =>
                  change({ ...o, target: Math.max(0, +e.target.value) * 1024 })
                }
              />
            </label>
          </>
        )}
        {(o.format === "jpg" ||
          o.format === "bmp" ||
          o.resize?.fit === "contain") && (
          <label className="field color-field">
            Background
            <input
              type="color"
              value={o.background}
              onChange={(e) => change({ ...o, background: e.target.value })}
            />
          </label>
        )}
        {o.format === "jpg" && o.mode === "maximum" && (
          <p className="hint">
            MozJPEG at quality 100 with 4:4:4 sampling. JPEG is still lossy.
          </p>
        )}
        {o.format === "ico" && (
          <p className="hint">
            ICO output requires dimensions of 256 pixels or less per side.
          </p>
        )}
        {o.mode === "smart" && o.preset === "small" && (
          <p className="hint">
            Smaller files may show more compression artifacts. Dimensions stay
            the same.
          </p>
        )}
        {!o.crop &&
          !o.resize &&
          !o.rotate &&
          !o.mark &&
          !o.optimize &&
          o.mode !== "lossless" && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!o.originalBytes}
                onChange={(e) =>
                  change({ ...o, originalBytes: e.target.checked })
                }
              />{" "}
              Keep original bytes when the format matches
            </label>
          )}
        {children}
      </fieldset>
      <div className="settings-action">
        {action}
        <p>Original size is kept unless you edit dimensions.</p>
      </div>
    </section>
  );
}
