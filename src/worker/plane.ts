import { calculate, type Inputs } from "../core/matrix";

self.onmessage = ({ data: { id, input } }: MessageEvent<{ id: string; input: Inputs }>) => {
  try {
    self.postMessage({ id, run: calculate(input, id) });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
