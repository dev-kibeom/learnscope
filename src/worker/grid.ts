import { advanceGrid, type Run } from "../core/qLearning";

self.onmessage = ({ data }: MessageEvent<{ run: Run; count: number }>) => {
  try {
    self.postMessage({ run: advanceGrid(data.run, "episode", data.count) });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
