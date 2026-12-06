"use client";
import { useEffect, useState } from "react";
import { Binary, Download, Fingerprint } from "lucide-react";
import { prepare, filename, size, type Input } from "../lib/image";
import { download, message } from "../lib/client";
import { editMetadata, type Removal } from "../lib/metadata";
import { colorOf, type ColorInfo } from "../lib/color";

export function Base64Panel({
  file,
  ready,
  onImage,
}: {
  file?: File;
  ready: boolean;
  onImage: (file: File) => void;
}) {
  const [value, setValue] = useState(""),
    [status, setStatus] = useState("");
  async function encode() {
    if (!file) return;
    try {
      if (file.size > 16 * 1024 * 1024)
        throw new Error(
          "Use an image below 16 MiB to keep the text editor responsive.",
        );
      const source = await prepare(file),
        reader = new FileReader();
      reader.onload = () => {
        setValue(String(reader.result));
        setStatus("Data URL generated.");
      };
      reader.onerror = () => setStatus("Could not read the file.");
      reader.readAsDataURL(source.blob);
    } catch (error) {
      setStatus(message(error));
    }
  }
  async function decode() {
    try {
      const match = /^data:image\/[a-z0-9.+-]+;base64,([a-z0-9+/=\s]+)$/i.exec(
        value.trim(),
      );
      if (!match || match[1].length > 24 * 1024 * 1024)
        throw new Error(
          "Enter a valid Base64 image Data URL below 24 MiB of encoded text.",
        );
      const bytes = Uint8Array.from(atob(match[1]), (v) => v.charCodeAt(0));
      const source = await prepare(new File([bytes], "decoded"));
      const result = new File([source.blob], filename("decoded", source.type), {
        type: source.blob.type,
      });
      onImage(result);
      download(result, result.name);
      setStatus("Decoded image downloaded.");
    } catch (error) {
      setStatus(message(error));
    }
  }
  return (
    <section className="panel">
      <div className="panel-heading">
        <Binary size={18} />
        <h2>Image Data URL</h2>
      </div>
      <div className="panel-body">
        <button
          className="button primary wide"
          disabled={!ready}
          onClick={() => void encode()}
        >
          Encode selected image
        </button>
        <label className="field">
          Data URL
          <textarea
            rows={7}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste an image Data URL to decode it"
          />
        </label>
        <div className="action-row">
          <button
            className="button small secondary"
            disabled={!value}
            onClick={() => void decode()}
          >
            Decode
          </button>
          <button
            className="button small secondary"
            disabled={!value}
            onClick={() =>
              navigator.clipboard.writeText(value).then(
                () => setStatus("Copied."),
                () => setStatus("Clipboard access was denied."),
              )
            }
          >
            Copy
          </button>
          <button
            className="button small secondary"
            disabled={!value}
            onClick={() =>
              download(
                new Blob([value], { type: "text/plain" }),
                "image-data-url.txt",
              )
            }
          >
            Download text
          </button>
        </div>
        <p className="hint" role="status">
          {status}
        </p>
      </div>
    </section>
  );
}
type MetaRow = {
  file: File;
  type?: Input;
  inspect?: { width: number; height: number; alpha: boolean };
};
export function MetadataPanel({ row }: { row?: MetaRow }) {
  const [data, setData] = useState<Record<string, unknown>>({}),
    [status, setStatus] = useState(""),
    [policy, setPolicy] = useState<Removal>("private");
  const [color, setColor] = useState<ColorInfo>({});
  const [summary, setSummary] = useState<{
    changes: Record<string, number>;
    orientation?: number;
    before: number;
    after: number;
  }>();
  useEffect(() => {
    let current = true;
    if (row?.type)
      void colorOf(row.file, row.type)
        .then((value) => {
          if (current) setColor(value);
        })
        .catch(() => {});
    if (row?.inspect)
      void import("exifr")
        .then((exifr) =>
          exifr.parse(row.file, {
            tiff: true,
            exif: true,
            gps: true,
            icc: true,
            translateValues: false,
          }),
        )
        .then((value) => {
          if (current) setData(value ?? {});
        })
        .catch(() => {});
    return () => {
      current = false;
    };
  }, [row?.file, row?.type, row?.inspect]);
  async function clean() {
    if (!row || (row.type !== "jpg" && row.type !== "png")) return;
    try {
      if (policy === "iptc" && row.type !== "jpg") return;
      const result = editMetadata(
        await row.file.arrayBuffer(),
        row.type,
        policy,
      );
      setSummary({
        ...result,
        before: row.file.size,
        after: result.parts.reduce((sum, part) => sum + part.byteLength, 0),
      });
      download(
        new Blob(result.parts, {
          type: row.type === "jpg" ? "image/jpeg" : "image/png",
        }),
        filename(
          row.file.name.replace(/\.[^.]+$/, "") + "-clean.source",
          row.type,
        ),
      );
      setStatus(
        Object.values(result.changes).reduce((sum, value) => sum + value, 0) +
          " metadata block(s) modified or removed without re-encoding.",
      );
    } catch (error) {
      setStatus(message(error));
    }
  }
  const labels: Record<string, string> = {
    Make: "Camera make",
    Model: "Camera model",
    DateTimeOriginal: "Capture date",
    Orientation: "EXIF orientation",
    ISO: "ISO",
    FNumber: "Aperture",
    ExposureTime: "Shutter speed (s)",
    FocalLength: "Focal length (mm)",
    latitude: "Latitude",
    longitude: "Longitude",
    BitsPerSample: "Bits per sample",
  };
  return (
    <section className="panel">
      <div className="panel-heading">
        <Fingerprint size={18} />
        <h2>Image information</h2>
      </div>
      <div className="panel-body">
        {row?.inspect ? (
          <>
            <dl className="metadata-list">
              <div>
                <dt>Format</dt>
                <dd>{row.type?.toUpperCase()}</dd>
              </div>
              <div>
                <dt>File size</dt>
                <dd>{size(row.file.size)}</dd>
              </div>
              <div>
                <dt>Source MIME</dt>
                <dd>{row.file.type || "Unknown"}</dd>
              </div>
              <div>
                <dt>Dimensions</dt>
                <dd>
                  {row.inspect.width} × {row.inspect.height}
                </dd>
              </div>
              <div>
                <dt>Aspect ratio</dt>
                <dd>{(row.inspect.width / row.inspect.height).toFixed(3)}:1</dd>
              </div>
              <div>
                <dt>Transparency</dt>
                <dd>{row.inspect.alpha ? "Present" : "Opaque"}</dd>
              </div>
              <div>
                <dt>ICC profile</dt>
                <dd>
                  {String(data.ProfileDescription ?? color.icc ?? "Undetected")}
                </dd>
              </div>
              <div>
                <dt>Sample depth</dt>
                <dd>{color.depth ? color.depth + " bits" : "Undetected"}</dd>
              </div>
              <div>
                <dt>Color gamut</dt>
                <dd>{color.gamut ?? "Undetermined"}</dd>
              </div>
              {Object.entries(labels)
                .filter(([key]) => data[key] != null)
                .map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{String(data[key])}</dd>
                  </div>
                ))}
            </dl>
            <label className="field">
              Removal options
              <select
                value={policy}
                aria-label="Removal options"
                onChange={(e) => {
                  setPolicy(e.target.value as Removal);
                  setSummary(undefined);
                  setStatus("");
                }}
              >
                <option value="private">
                  EXIF and supported private blocks
                </option>
                <option value="exif">
                  EXIF, retaining display orientation when needed
                </option>
                <option value="gps">GPS only (EXIF)</option>
                <option value="xmp">XMP only</option>
                <option value="iptc" disabled={row.type !== "jpg"}>
                  IPTC only (JPEG Photoshop resources)
                </option>
              </select>
            </label>
            <button
              className="button primary wide"
              disabled={!["jpg", "png"].includes(row.type ?? "")}
              onClick={() => void clean()}
            >
              <Download size={16} /> Download sanitized copy
            </button>
            {summary && (
              <dl className="metadata-list">
                <div>
                  <dt>Original → output</dt>
                  <dd>
                    {size(summary.before)} → {size(summary.after)}
                  </dd>
                </div>
                {Object.entries(summary.changes).map(([label, count]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{count} changed</dd>
                  </div>
                ))}
                <div>
                  <dt>Orientation</dt>
                  <dd>
                    {summary.orientation
                      ? "Retained in minimal EXIF"
                      : "Display orientation preserved"}
                  </dd>
                </div>
              </dl>
            )}
            <p className="hint">
              Container-level removal is available for JPEG and PNG. ICC and
              color chunks are retained.
            </p>
          </>
        ) : (
          <p className="hint">
            Choose an image to inspect dimensions, transparency, and available
            camera data.
          </p>
        )}
        <p className="hint" role="status">
          {status}
        </p>
      </div>
    </section>
  );
}
