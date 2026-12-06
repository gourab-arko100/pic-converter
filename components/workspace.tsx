"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import {
  ArrowLeftRight,
  Archive,
  Check,
  Download,
  FileImage,
  ImagePlus,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import {
  detect,
  filename,
  formats,
  size,
  type Format,
  type Input,
  type Options,
} from "../lib/image";
import { colorOf, type ColorInfo } from "../lib/color";
import { prepareRaster } from "../lib/raster-input";
import { download, message, runTask } from "../lib/client";
import type { Conversion, iconSet } from "../lib/engine";
import type { Quality } from "../lib/quality";
import type { Route } from "../lib/tools";
import { EditControls, editing } from "./edit-controls";
import { SettingsPanel, formatNames } from "./settings-panel";
import { QualityPanel } from "./quality-panel";
import { Preview } from "./preview";
import { Base64Panel, MetadataPanel } from "./utilities";

interface Inspect {
  width: number;
  height: number;
  alpha: boolean;
  preview: Blob;
}
interface Comparison {
  quality: Quality;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
}
type Row = {
  id: string;
  file: File;
  status: string;
  name: string;
  override?: Format;
  qualityOverride?: number;
  color?: ColorInfo;
  type?: Input;
  inputType?: Input;
  blob?: Blob;
  inspect?: Inspect;
  url?: string;
  result?: Conversion;
  resultUrl?: string;
  error?: string;
};
const tags = [
  "JPEG",
  "PNG",
  "WebP",
  "AVIF",
  "HEIC",
  "TIFF",
  "GIF",
  "BMP",
  "SVG",
  "ICO",
];

export function Workspace({
  route,
  initial,
}: {
  route: Route;
  initial: Options;
}) {
  const [options, setOptions] = useState<Options>({
    ...initial,
    ...editing(route),
  });
  const [rows, setRows] = useState<Row[]>([]),
    [selected, setSelected] = useState(""),
    [running, setRunning] = useState(false);
  const [alert, setAlert] = useState(""),
    [comp, setComp] = useState<Comparison>(),
    [zipBusy, setZipBusy] = useState(false);
  const [tally, setTally] = useState({ done: 0, total: 0 });
  const live = useRef(true),
    controller = useRef<AbortController | null>(null),
    inspectController = useRef(new AbortController());
  const importJobs = useRef(new Map<string, AbortController>());
  const ids = useRef(new Set<string>()),
    urls = useRef(new Set<string>()),
    intake = useRef(Promise.resolve());
  const selectedRow = rows.find((r) => r.id === selected) || rows[0];
  const second = rows.find((r) => r.id !== selectedRow?.id && r.inspect);
  const successful = rows.filter((r) => r.result);
  const utility = ["metadata", "base64", "favicon", "compare"].includes(route);
  useEffect(() => {
    live.current = true;
    const set = urls.current;
    inspectController.current = new AbortController();
    return () => {
      live.current = false;
      controller.current?.abort();
      inspectController.current.abort();
      importJobs.current.forEach((job) => job.abort());
      set.forEach((u) => URL.revokeObjectURL(u));
      set.clear();
    };
  }, []);
  useEffect(() => {
    const preset = new URLSearchParams(location.search).get("format");
    const f =
      route === "convert" && preset && Object.hasOwn(formats, preset)
        ? (preset as Format)
        : initial.format;
    setOptions((previous) => ({
      ...previous,
      format: f,
      mode:
        editing(route).mode ??
        (["png", "webp"].includes(f) ? "lossless" : "maximum"),
    }));
  }, [route, initial.format]);
  const update = useCallback((id: string, patch: Partial<Row>) => {
    if (live.current)
      setRows((current) =>
        current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      );
  }, []);
  function objectURL(blob: Blob) {
    const url = URL.createObjectURL(blob);
    urls.current.add(url);
    return url;
  }
  function release(url?: string) {
    if (url) {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }
  }
  const enqueue = useCallback(
    (incoming: Row[]) => {
      const session = inspectController.current.signal;
      for (const row of incoming) {
        const job = new AbortController();
        importJobs.current.set(row.id, job);
        update(row.id, { status: "Reading", error: undefined });
        intake.current = intake.current.then(async () => {
          try {
            if (
              session.aborted ||
              job.signal.aborted ||
              !ids.current.has(row.id)
            )
              return;
            const source = await prepareRaster(row.file, job.signal);
            const color = await colorOf(row.file, source.inputType);
            const inspect = await runTask<Inspect>(
              { kind: "inspect", source },
              job.signal,
            );
            if (
              session.aborted ||
              job.signal.aborted ||
              !ids.current.has(row.id)
            )
              return;
            const url = URL.createObjectURL(inspect.preview);
            urls.current.add(url);
            update(row.id, { ...source, inspect, url, color, status: "Ready" });
          } catch (error) {
            if (!session.aborted && !job.signal.aborted)
              update(row.id, { status: "Failed", error: message(error) });
          } finally {
            if (importJobs.current.get(row.id) === job)
              importJobs.current.delete(row.id);
          }
        });
      }
    },
    [update],
  );

  const add = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      setAlert("");
      setComp(undefined);
      const incoming = files.map((file) => ({
        id: crypto.randomUUID(),
        file,
        name: file.name.replace(/\.[^.]+$/, ""),
        status: "Reading",
      }));
      incoming.forEach((row) => ids.current.add(row.id));
      setRows((old) => [...old, ...incoming]);
      setSelected((old) => old || incoming[0].id);
      enqueue(incoming);
    },
    [enqueue],
  );
  const { getRootProps, getInputProps, open, isDragActive } = useDropzone({
    onDrop: add,
    disabled: running,
    noClick: true,
    noKeyboard: true,
    multiple: true,
  });
  function remove(row: Row) {
    importJobs.current.get(row.id)?.abort();
    ids.current.delete(row.id);
    release(row.url);
    release(row.resultUrl);
    setRows((old) => old.filter((r) => r.id !== row.id));
    setComp(undefined);
  }
  async function execute(only?: Row) {
    if (controller.current || importJobs.current.size) return;
    const queue = (only ? [only] : rows).filter((r) => r.blob && r.type);
    if (!queue.length) return;
    const job = new AbortController();
    controller.current = job;
    setRunning(true);
    setAlert("");
    setTally({ done: 0, total: queue.length });
    const pending = new Set(queue.map((row) => row.id));
    queue.forEach((row) =>
      update(row.id, { status: "Queued", error: undefined }),
    );
    try {
      const mark = options.mark?.image
        ? await prepareRaster(options.mark.image, job.signal)
        : undefined;
      for (const row of queue) {
        if (job.signal.aborted) break;
        if (!row.blob || !row.type) continue;
        const source = {
          blob: row.blob,
          type: row.type,
          inputType: row.inputType,
          color: row.color,
        };
        try {
          update(row.id, { status: "Decoding", error: undefined });
          const override = row.override;
          const format =
            override &&
            (options.mode !== "lossless" || ["png", "webp"].includes(override))
              ? override
              : options.format;
          const result = await runTask<Conversion>(
            {
              kind: "convert",
              source,
              mark,
              options: {
                ...options,
                format,
                quality: row.qualityOverride ?? options.quality,
                originalBytes:
                  options.originalBytes && row.inputType === format,
                mode: options.mode,
              },
            },
            job.signal,
            (phase) => update(row.id, { status: phase }),
          );
          if (job.signal.aborted || !live.current) break;
          release(row.resultUrl);
          update(row.id, {
            result,
            resultUrl: result.preview ? objectURL(result.preview) : undefined,
            status: "Complete",
          });
        } catch (error) {
          update(row.id, {
            status: job.signal.aborted ? "Cancelled" : "Failed",
            error: job.signal.aborted ? undefined : message(error),
          });
        }
        pending.delete(row.id);
        setTally((state) => ({ ...state, done: state.done + 1 }));
      }
    } catch (error) {
      setAlert(message(error));
    } finally {
      pending.forEach((id) =>
        update(id, { status: job.signal.aborted ? "Cancelled" : "Failed" }),
      );
      controller.current = null;
      if (live.current) setRunning(false);
    }
  }
  async function zip() {
    setZipBusy(true);
    setAlert("");
    try {
      const { default: JSZip } = await import("jszip"),
        archive = new JSZip(),
        names = new Set<string>();
      for (const row of successful) {
        if (!row.result) continue;
        const ext = detect(
          await row.result.result.slice(0, 8192).arrayBuffer(),
        )!;
        let name = filename(row.name + ".source", ext),
          suffix = 2;
        while (names.has(name.toLowerCase()))
          name = filename(row.name + "-" + suffix++ + ".source", ext);
        names.add(name.toLowerCase());
        archive.file(name, await row.result.result.arrayBuffer());
      }
      download(
        await archive.generateAsync({ type: "blob" }),
        "pic-converter.zip",
      );
    } catch (error) {
      setAlert("Could not create ZIP. " + message(error));
    } finally {
      setZipBusy(false);
    }
  }
  async function single(row: Row) {
    if (!row.result) return;
    const extension = detect(
      await row.result.result.slice(0, 8192).arrayBuffer(),
    );
    if (extension)
      download(row.result.result, filename(row.name + ".source", extension));
  }
  async function extra() {
    if (
      !selectedRow?.blob ||
      !selectedRow.type ||
      controller.current ||
      importJobs.current.size
    )
      return;
    const job = new AbortController();
    controller.current = job;
    setRunning(true);
    setAlert("");
    const source = { blob: selectedRow.blob, type: selectedRow.type };
    try {
      if (route === "compare" && second?.blob && second.type) {
        setComp(
          await runTask<Comparison>(
            {
              kind: "compare",
              source,
              second: { blob: second.blob, type: second.type },
            },
            job.signal,
          ),
        );
      } else if (route === "favicon") {
        const output = await runTask<Awaited<ReturnType<typeof iconSet>>>(
          { kind: "icons", source },
          job.signal,
        );
        const { default: JSZip } = await import("jszip"),
          archive = new JSZip();
        archive.file("favicon.ico", output.icon);
        for (const icon of output.images)
          archive.file("icon-" + icon.width + ".png", icon.bytes);
        archive.file(
          "README.txt",
          '<link rel="icon" href="/favicon.ico">\n<link rel="apple-touch-icon" href="/icon-180.png">\n',
        );
        if (!job.signal.aborted)
          download(
            await archive.generateAsync({ type: "blob" }),
            "favicons.zip",
          );
      }
    } catch (error) {
      if (!job.signal.aborted) setAlert(message(error));
    } finally {
      controller.current = null;
      if (live.current) setRunning(false);
    }
  }
  const actionText =
    route === "compress"
      ? "Compress"
      : route === "resize"
        ? "Resize"
        : route === "crop"
          ? "Crop"
          : route === "rotate"
            ? "Apply transform to"
            : route === "watermark"
              ? "Watermark"
              : "Convert";
  return (
    <div className="workspace">
      <div className="workspace-left">
        <section className="panel input-panel" {...getRootProps()}>
          <div className="panel-heading">
            <FileImage size={18} />
            <h2>{rows.length ? "Your images" : "Source images"}</h2>
            {rows.length > 0 && (
              <button
                className="button small secondary"
                onClick={open}
                disabled={running}
              >
                <Plus size={15} /> Add images
              </button>
            )}
          </div>
          <input {...getInputProps({ "aria-label": "Choose image files" })} />
          {!rows.length ? (
            <div className={"drop " + (isDragActive ? "dragging" : "")}>
              <span className="drop-art" aria-hidden="true">
                <i />
                <ImagePlus size={28} />
              </span>
              <h3>
                {isDragActive
                  ? "Release to add images"
                  : "Drag & drop your images"}
              </h3>
              <p>
                {route === "compare"
                  ? "Choose two images to compare their pixels."
                  : "Select one or more images to get started."}
              </p>
              <button className="button primary" onClick={open}>
                <Upload size={17} /> Choose images
              </button>
              <div
                className="format-list"
                aria-label="Supported import formats"
              >
                {tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </div>
          ) : (
            <>
              <ul className="queue" aria-label="Image queue">
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className={selectedRow?.id === row.id ? "selected-row" : ""}
                  >
                    <button
                      className="queue-file"
                      disabled={running}
                      onClick={() => {
                        setSelected(row.id);
                        setComp(undefined);
                      }}
                    >
                      {row.url ? (
                        <img alt="" src={row.url} />
                      ) : (
                        <FileImage size={23} />
                      )}
                      <span>
                        <strong>{row.file.name}</strong>
                        <small>
                          {size(row.file.size)}
                          {row.inspect
                            ? " · " +
                              row.inspect.width +
                              " × " +
                              row.inspect.height
                            : ""}{" "}
                          · {row.status}
                        </small>
                        {row.error && (
                          <small className="error">{row.error}</small>
                        )}
                      </span>
                    </button>
                    {row.result && (
                      <button
                        className="icon-button"
                        aria-label={"Download " + row.file.name}
                        onClick={() => void single(row)}
                      >
                        <Download size={17} />
                      </button>
                    )}
                    {(row.status === "Failed" || row.status === "Cancelled") &&
                      (!row.blob || !utility) && (
                        <button
                          className="button small secondary"
                          disabled={running}
                          onClick={() =>
                            row.blob ? void execute(row) : enqueue([row])
                          }
                        >
                          Retry
                        </button>
                      )}
                    {row.status === "Reading" && (
                      <button
                        className="button small secondary"
                        onClick={() => {
                          importJobs.current.get(row.id)?.abort();
                          importJobs.current.delete(row.id);
                          update(row.id, { status: "Cancelled" });
                        }}
                      >
                        Cancel import
                      </button>
                    )}
                    <button
                      className="icon-button"
                      aria-label={"Remove " + row.file.name}
                      disabled={running && row.status !== "Reading"}
                      onClick={() => remove(row)}
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
              </ul>
              {running && !utility && (
                <div className="queue-tools" role="status">
                  <progress
                    aria-label="Batch processing progress"
                    value={tally.done}
                    max={Math.max(1, tally.total)}
                  />
                  <span>
                    {tally.done} of {tally.total}
                  </span>
                </div>
              )}
              {successful.length > 0 && (
                <div className="queue-tools">
                  <button
                    className="button small secondary"
                    disabled={zipBusy || running}
                    onClick={() => void zip()}
                  >
                    <Archive size={15} />{" "}
                    {zipBusy ? "Creating ZIP…" : "Download ZIP"}
                  </button>
                  <button
                    className="button small secondary"
                    disabled={running}
                    onClick={() => successful.forEach(remove)}
                  >
                    Clear completed
                  </button>
                </div>
              )}
            </>
          )}
          <div className="input-foot">
            <ShieldCheck size={15} /> Images stay on your device.
            <span>Multiple files supported</span>
          </div>
        </section>
        {alert && (
          <p className="notice error" role="alert">
            {alert}
          </p>
        )}
        {selectedRow?.inspect &&
          selectedRow.inspect.width * selectedRow.inspect.height >=
            8_000_000 && (
            <p className="notice">
              This large image may take longer and use more memory. Processing
              keeps its original dimensions unless you resize it.
            </p>
          )}
        {selectedRow?.color &&
          ((selectedRow.color.depth ?? 0) > 8 ||
            selectedRow.color.icc ||
            selectedRow.color.gamut?.includes("Wide gamut")) &&
          !utility && (
            <p className="notice">
              Source color:{" "}
              {selectedRow.color.icc ??
                selectedRow.color.gamut ??
                "Profile undetected"}
              {selectedRow.color.depth
                ? " · " + selectedRow.color.depth + " bits"
                : ""}
              . Re-encoding uses 8-bit sRGB.
            </p>
          )}
        {selectedRow?.inspect && selectedRow.url && (
          <section className="panel">
            <div className="panel-heading">
              <FileImage size={18} />
              <h2>Image preview</h2>
            </div>
            <Preview
              key={selectedRow.id}
              before={selectedRow.url}
              after={route === "compare" ? second?.url : selectedRow.resultUrl}
              w={selectedRow.inspect.width}
              h={selectedRow.inspect.height}
              afterWidth={
                route === "compare"
                  ? second?.inspect?.width
                  : selectedRow.result?.width
              }
              afterHeight={
                route === "compare"
                  ? second?.inspect?.height
                  : selectedRow.result?.height
              }
              options={options}
              onChange={setOptions}
              source={
                selectedRow.blob && selectedRow.type
                  ? { blob: selectedRow.blob, type: selectedRow.type }
                  : undefined
              }
              output={
                route === "compare" && second?.blob && second.type
                  ? { blob: second.blob, type: second.type }
                  : selectedRow.result
                    ? {
                        blob: selectedRow.result.result,
                        type: (Object.entries(formats).find(
                          ([, mime]) =>
                            mime === selectedRow.result?.result.type,
                        )?.[0] ?? "png") as Format,
                      }
                    : undefined
              }
            />
            {["gif", "webp", "png", "avif", "heic", "tiff"].includes(
              selectedRow.inputType ?? "",
            ) && (
              <p className="preview-note">
                Animated and multi-image sources are processed as still images.
              </p>
            )}
          </section>
        )}
        {!utility || route === "compare" ? (
          <QualityPanel
            result={selectedRow?.result}
            originalBytes={selectedRow?.file.size}
            comparison={comp}
          />
        ) : null}
      </div>
      <div className="workspace-right">
        {!utility ? (
          <SettingsPanel
            options={options}
            change={setOptions}
            disabled={running}
            action={
              running ? (
                <button
                  className="button secondary wide"
                  onClick={() => controller.current?.abort()}
                >
                  <LoaderCircle className="spin" size={17} /> Cancel processing
                </button>
              ) : (
                <button
                  className="button primary wide"
                  disabled={
                    !rows.some((r) => r.inspect) ||
                    rows.some((r) => r.status === "Reading")
                  }
                  onClick={() => void execute()}
                >
                  <ArrowLeftRight size={17} /> {actionText}{" "}
                  {rows.filter((row) => row.inspect).length > 1
                    ? rows.filter((row) => row.inspect).length + " images"
                    : "image"}
                </button>
              )
            }
          >
            <EditControls
              o={options}
              change={setOptions}
              width={selectedRow?.inspect?.width}
              height={selectedRow?.inspect?.height}
            />
            {selectedRow && (
              <div className="editor-fields">
                <label className="field">
                  Output filename
                  <input
                    value={selectedRow.name}
                    onChange={(e) =>
                      update(selectedRow.id, { name: e.target.value })
                    }
                  />
                </label>
                {rows.length > 1 && (
                  <label className="field">
                    Format for selected image
                    <select
                      value={selectedRow.override ?? ""}
                      onChange={(e) =>
                        update(selectedRow.id, {
                          override: (e.target.value as Format) || undefined,
                        })
                      }
                    >
                      <option value="">Use global settings</option>
                      {Object.entries(formatNames).map(([f, label]) => (
                        <option
                          value={f}
                          key={f}
                          disabled={
                            options.mode === "lossless" &&
                            !["png", "webp"].includes(f)
                          }
                        >
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {rows.length > 1 && options.mode === "smart" && (
                  <label className="field">
                    Encoder quality for selected image
                    <input
                      type="number"
                      min="1"
                      max="100"
                      placeholder="Use global quality"
                      value={selectedRow.qualityOverride ?? ""}
                      onChange={(e) =>
                        update(selectedRow.id, {
                          qualityOverride: e.target.value
                            ? Math.max(1, Math.min(100, +e.target.value))
                            : undefined,
                        })
                      }
                    />
                  </label>
                )}
              </div>
            )}
          </SettingsPanel>
        ) : route === "base64" ? (
          <Base64Panel
            file={selectedRow?.file}
            ready={!!selectedRow?.inspect}
            onImage={(file) => add([file])}
          />
        ) : route === "metadata" ? (
          <MetadataPanel
            key={selectedRow?.id}
            row={
              selectedRow
                ? { ...selectedRow, type: selectedRow.inputType }
                : undefined
            }
          />
        ) : (
          <section className="panel">
            <div className="panel-heading">
              <Check size={18} />
              <h2>{route === "compare" ? "Comparison" : "Icon export"}</h2>
            </div>
            <div className="panel-body">
              <p className="hint">
                {route === "compare"
                  ? "Select a source from the queue. Compare it with the next available image."
                  : "Creates browser ICO plus PNGs at 16, 32, 48, 180, 192, 256 and 512 pixels."}
              </p>
              {running ? (
                <button
                  className="button secondary wide"
                  onClick={() => controller.current?.abort()}
                >
                  Cancel
                </button>
              ) : (
                <button
                  className="button primary wide"
                  disabled={
                    !selectedRow?.inspect ||
                    rows.some((r) => r.status === "Reading") ||
                    (route === "compare" && !second)
                  }
                  onClick={() => void extra()}
                >
                  {route === "compare" ? "Analyze images" : "Download icon ZIP"}
                </button>
              )}
              {route === "favicon" && (
                <code className="integration">
                  {'<link rel="icon" href="/favicon.ico">'}
                </code>
              )}
            </div>
          </section>
        )}
        <section className="panel privacy-note">
          <span className="quality-icon">
            <ShieldCheck size={20} />
          </span>
          <div>
            <strong>Processed on your device</strong>
            <p>Conversion and quality checks run in your browser.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
