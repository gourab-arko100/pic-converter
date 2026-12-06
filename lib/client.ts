import type { Task } from "./tasks";
export function runTask<T>(
  task: Task,
  signal?: AbortSignal,
  onPhase?: (phase: string) => void,
): Promise<T> {
  if (
    typeof OffscreenCanvas === "undefined" ||
    typeof createImageBitmap === "undefined" ||
    typeof Worker === "undefined"
  ) {
    if (
      task.kind === "convert" &&
      (task.options.optimize ||
        !["png", "bmp", "ico"].includes(task.options.format))
    )
      return Promise.reject(
        new Error(
          "This browser supports basic Canvas output only. Choose PNG, BMP or ICO without optimization.",
        ),
      );
    const check = () => signal?.throwIfAborted();
    return import("./tasks").then(async ({ executeTask }) => {
      check();
      const result = await executeTask(task, onPhase, check);
      check();
      return result as T;
    });
  }
  return runWorker<T>(
    () => new Worker(new URL("./image.worker.ts", import.meta.url)),
    task,
    signal,
    onPhase,
  );
}
export function runWorker<T>(
  create: () => Worker,
  payload: unknown,
  signal?: AbortSignal,
  onPhase?: (phase: string) => void,
  budget = 180_000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Cancelled", "AbortError"));
      return;
    }
    if (
      typeof Worker === "undefined" ||
      typeof OffscreenCanvas === "undefined"
    ) {
      reject(
        new Error(
          "This tool requires Web Workers and OffscreenCanvas. Open it in a current browser.",
        ),
      );
      return;
    }
    const worker = create();
    const deadline = setTimeout(() => {
      cleanup();
      reject(
        new Error(
          "Processing exceeded the worker time budget. Try a smaller image or a faster encoder setting.",
        ),
      );
    }, budget);
    function cleanup() {
      worker.onmessage = null;
      worker.onerror = null;
      worker.onmessageerror = null;
      clearTimeout(deadline);
      worker.terminate();
      signal?.removeEventListener("abort", abort);
    }
    function abort() {
      cleanup();
      reject(new DOMException("Cancelled", "AbortError"));
    }
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.phase) {
        onPhase?.(data.phase);
        return;
      }
      cleanup();
      if (data.error) reject(new Error(data.error));
      else resolve(data.value as T);
    };
    worker.onerror = () => {
      cleanup();
      reject(
        new Error(
          navigator.onLine
            ? "Image worker failed to start or ran out of memory."
            : "This tool needs offline assets that have not been cached.",
        ),
      );
    };
    worker.onmessageerror = () => {
      cleanup();
      reject(new Error("The image worker returned an unreadable result."));
    };
    try {
      worker.postMessage(payload);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function message(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected error.";
}
