import { afterEach, expect, it, vi } from "vitest";
import { runWorker } from "../../lib/client";
function fakeWorker() {
  const worker = {
    terminate: vi.fn(),
    postMessage: vi.fn(),
    onmessage: null,
    onerror: null,
    onmessageerror: null,
  };
  vi.stubGlobal("Worker", vi.fn());
  vi.stubGlobal("OffscreenCanvas", vi.fn());
  return { worker, value: worker as unknown as Worker };
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("terminates an unresponsive worker at the supplied budget", async () => {
  vi.useFakeTimers();
  const { worker, value } = fakeWorker();
  const task = runWorker(() => value, {}, undefined, undefined, 50);
  const rejection = expect(task).rejects.toThrow("worker time budget");
  await vi.advanceTimersByTimeAsync(50);
  await rejection;
  expect(worker.terminate).toHaveBeenCalledOnce();
});
it("terminates an aborted worker and ignores late responses", async () => {
  const { worker, value } = fakeWorker(),
    controller = new AbortController();
  const task = runWorker(() => value, {}, controller.signal);
  controller.abort();
  value.onmessage?.(new MessageEvent("message", { data: { value: "late" } }));
  await expect(task).rejects.toMatchObject({ name: "AbortError" });
  expect(worker.terminate).toHaveBeenCalledOnce();
});
