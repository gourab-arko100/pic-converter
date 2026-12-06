import { BadgeCheck, ScanLine, ShieldCheck } from "lucide-react";
import { size } from "../lib/image";
import type { Quality } from "../lib/quality";
import type { Conversion } from "../lib/engine";

export function QualityPanel({
  result,
  originalBytes,
  comparison,
}: {
  result?: Conversion;
  originalBytes?: number;
  comparison?: {
    quality: Quality;
    originalWidth: number;
    originalHeight: number;
    width: number;
    height: number;
  };
}) {
  const current = result ?? comparison,
    q = current?.quality;
  const summary = result?.verified
    ? "Lossless verified"
    : result?.copied
      ? "Original bytes preserved"
      : q?.exact
        ? "Exact pixel match"
        : q?.ssim != null && q.ssim >= 0.98
          ? "High visual similarity"
          : q?.sameSize
            ? "Pixels changed"
            : "Verification unavailable";
  const reduction =
    result && originalBytes
      ? (1 - result.result.size / originalBytes) * 100
      : null;
  return (
    <section className="panel quality-panel">
      <div className="panel-heading">
        <ScanLine size={18} />
        <h2>Quality analysis</h2>
        {result?.verified && (
          <span className="verified">
            <BadgeCheck size={14} /> Verified
          </span>
        )}
      </div>
      {!current ? (
        <div className="quality-empty">
          <span className="quality-icon">
            <ShieldCheck size={23} />
          </span>
          <div>
            <strong>Quality you can check</strong>
            <p>
              Convert an image to see pixel accuracy, visual similarity and file
              size changes.
            </p>
          </div>
        </div>
      ) : (
        <div className="metrics" aria-live="polite">
          <strong className={result?.verified ? "green" : ""}>{summary}</strong>
          <dl>
            <div>
              <dt>Matching pixels</dt>
              <dd>{q?.matching == null ? "—" : q.matching.toFixed(2) + "%"}</dd>
            </div>
            <div>
              <dt>SSIM</dt>
              <dd>{q?.ssim == null ? "—" : q.ssim.toFixed(5)}</dd>
            </div>
            <div>
              <dt>PSNR</dt>
              <dd>
                {q?.psnr == null
                  ? "—"
                  : q.psnr === Infinity
                    ? "∞ dB"
                    : q.psnr.toFixed(2) + " dB"}
              </dd>
            </div>
            <div>
              <dt>MSE</dt>
              <dd>{q?.mse == null ? "—" : q.mse.toFixed(5)}</dd>
            </div>
            <div>
              <dt>Dimensions</dt>
              <dd>
                {current.originalWidth} × {current.originalHeight} →{" "}
                {current.width} × {current.height}
              </dd>
            </div>
            <div>
              <dt>Alpha channel</dt>
              <dd>
                {q?.alpha == null
                  ? "—"
                  : q.alpha
                    ? q.transparent
                      ? "Transparency preserved"
                      : "Unchanged, opaque"
                    : "Changed"}
              </dd>
            </div>
            {result && (
              <>
                <div>
                  <dt>File size</dt>
                  <dd>
                    {originalBytes != null ? size(originalBytes) + " → " : ""}
                    {size(result.result.size)}
                  </dd>
                </div>
                <div>
                  <dt>Size change</dt>
                  <dd>
                    {reduction == null
                      ? "—"
                      : Math.abs(reduction).toFixed(1) +
                        "% " +
                        (reduction < 0 ? "larger" : "smaller")}
                  </dd>
                </div>
                <div>
                  <dt>Processing time</dt>
                  <dd>{(result.duration / 1000).toFixed(2)} s</dd>
                </div>
                <div>
                  <dt>Source metadata / ICC</dt>
                  <dd>
                    {result.copied
                      ? "Preserved byte for byte"
                      : result.preservedColor
                        ? "Source color chunks retained"
                        : result.sourceColor.icc
                          ? "Source profile not carried over"
                          : "Raster export · sRGB"}
                  </dd>
                </div>
                <div>
                  <dt>Bit depth</dt>
                  <dd>
                    {result.sourceColor.depth ?? "Unknown"} →{" "}
                    {result.outputColor.depth ??
                      (result.copied ? "Unknown" : "8-bit processing")}
                  </dd>
                </div>
              </>
            )}
          </dl>
          {q?.sameSize === false && (
            <p className="hint">Pixel metrics require matching dimensions.</p>
          )}
          {result?.targetMiss && (
            <p className="notice">
              The encoder could not meet the target size at the current
              dimensions.
            </p>
          )}
          {result &&
            !result.preservedColor &&
            ((result.sourceColor.depth ?? 0) > 8 ||
              result.sourceColor.gamut?.includes("Wide gamut") ||
              result.sourceColor.icc) && (
              <p className="notice">
                The raster export uses 8-bit sRGB. Original profiles, wide gamut
                and higher precision can only be retained by compatible
                byte-preserving operations.
              </p>
            )}
          <details>
            <summary>How to read the quality metrics</summary>
            <p>
              Matching pixels checks all four channels in decoded 8-bit sRGB
              RGBA. SSIM measures appearance over white, with 1 indicating equal
              luminance structure. MSE measures squared channel error. Zero
              error yields infinite PSNR. Dimensions must match for direct
              comparison.
            </p>
          </details>
        </div>
      )}
    </section>
  );
}
