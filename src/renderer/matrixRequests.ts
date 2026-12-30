import type { Inputs, Run } from "../core/matrix.ts";

type Response = { id: string } & ({ run: Run } | { error: string });
type Port = Pick<Worker, "onmessage" | "onerror" | "postMessage" | "terminate">;

export function matrixRequests(
  create: () => Port,
  receive: (result: Response) => void,
  fail: (message: string) => void,
) {
  let worker: Port | undefined;
  let latest: string | undefined;
  function cancel() {
    latest = undefined;
  }
  function dispose() {
    cancel();
    worker?.terminate();
    worker = undefined;
  }
  function send(request: { id: string; input: Inputs }) {
    latest = request.id;
    if (!worker) {
      worker = create();
      worker.onmessage = ({ data }: MessageEvent<Response>) => {
        if (data.id === latest) receive(data);
      };
      worker.onerror = (e) => {
        fail(e.message || "계산 워커 실행 실패");
        dispose();
      };
    }
    worker.postMessage(request);
  }
  return { send, cancel, dispose };
}
