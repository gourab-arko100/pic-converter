import { executeTask, type Task } from "./tasks";
self.onmessage = async ({ data }: MessageEvent<Task>) => {
  try {
    self.postMessage({
      value: await executeTask(data, (phase) => self.postMessage({ phase })),
    });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
