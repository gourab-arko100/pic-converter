"use client";
import { useEffect, useState } from "react";
import { download, message, runTask } from "../lib/client";
import type { Input } from "../lib/image";

type Source = { blob: Blob; type: Input };
export function Heatmap({
  source,
  output,
  disabled,
  zoom,
  width,
  pan,
}: {
  source: Source;
  output: Source;
  disabled: boolean;
  zoom: number;
  width?: number;
  pan: React.RefObject<{ left: number; top: number }>;
}) {
  const [sensitivity, setSensitivity] = useState(4);
  const [map, setMap] = useState<{ blob: Blob; url: string }>();
  const [status, setStatus] = useState("");
  const first = source.blob,
    second = output.blob;
  const firstType = source.type,
    secondType = output.type;
  useEffect(() => {
    setMap(undefined);
    if (disabled) return;
    const job = new AbortController();
    let url: string | undefined;
    setStatus("Generating pixel difference heatmap…");
    const timer = setTimeout(() => {
      void runTask<Blob>(
        {
          kind: "difference",
          source: { blob: first, type: firstType },
          second: { blob: second, type: secondType },
          sensitivity,
        },
        job.signal,
      )
        .then((blob) => {
          if (job.signal.aborted) return;
          url = URL.createObjectURL(blob);
          setMap({ blob, url });
          setStatus("");
        })
        .catch((error) => {
          if (!job.signal.aborted) setStatus(message(error));
        });
    }, 160);
    return () => {
      clearTimeout(timer);
      job.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [first, firstType, second, secondType, sensitivity, disabled]);

  return (
    <div className="difference-view">
      <label className="field">
        Difference sensitivity <span className="value">{sensitivity}×</span>
        <input
          type="range"
          min="1"
          max="32"
          value={sensitivity}
          onChange={(e) => setSensitivity(+e.target.value)}
          disabled={disabled}
        />
      </label>
      <p className="hint difference-legend">
        <span /> Dark slate is unchanged. Purple to yellow indicates increasing
        channel differences.
      </p>
      {disabled ? (
        <p role="status">
          A pixel heatmap requires matching decoded dimensions.
        </p>
      ) : (
        <p role="status">{status}</p>
      )}
      {map && (
        <>
          <div
            className="preview-scroller"
            ref={(element) => {
              if (element) {
                element.scrollLeft = pan.current.left;
                element.scrollTop = pan.current.top;
              }
            }}
            onScroll={(e) => {
              pan.current.left = e.currentTarget.scrollLeft;
              pan.current.top = e.currentTarget.scrollTop;
            }}
          >
            <img
              className="heatmap-image"
              alt="Pixel difference heatmap"
              src={map.url}
              style={{ width: width ? (width * zoom) / 100 : zoom + "%" }}
            />
          </div>
          <button
            className="button secondary"
            onClick={() => download(map.blob, "pixel-difference.png")}
          >
            Download heatmap PNG
          </button>
        </>
      )}
    </div>
  );
}
