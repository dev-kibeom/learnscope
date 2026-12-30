import { loadPyodide } from "./pyodide.mjs";

let resume;
let stepping;
function pause(snapshot) {
  return new Promise((resolve) => {
    resume = resolve;
    self.postMessage(JSON.parse(snapshot));
  });
}
self.onmessage = async ({ data }) => {
  stepping = data.step;
  if (resume) {
    resume();
    resume = undefined;
    return;
  }
  try {
    const py = await loadPyodide({
      indexURL: new URL(".", import.meta.url).href,
      jsglobals: {},
      stdin: () => null,
    });
    py.registerJsModule("lesson", { pause, stepping: () => stepping });
    const trace = await (await fetch("./trace.py")).text();
    const run = py.runPython(trace);
    self.postMessage(
      JSON.parse(
        await run.callPromising(
          data.source,
          data.bars?.variable ?? null,
          data.bars?.labels.length ?? 0,
        ),
      ),
    );
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
