import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Activity } from "../core/content";
import type { Inputs } from "../core/matrix";
import { matrixTimeline } from "../core/matrixScene";
import type { Experiment } from "../core/session";
import { matrixRequests } from "./matrixRequests";

export function useMatrixWorker(
  lab: Activity,
  state: Experiment,
  update: (patch: Partial<Experiment>) => void,
  play: (v: boolean) => void,
) {
  const { initial } = lab;
  const { run } = state;
  const [error, setError] = useState("");
  const undo = useRef<Experiment[]>([]);

  const current = useRef({ state, update, lab });
  current.current = { state, update, lab };
  const [requests] = useState(() =>
    matrixRequests(
      () => new Worker(new URL("../worker/plane.ts", import.meta.url), { type: "module" }),
      (data) => {
        if ("error" in data) {
          setError(data.error);
          return;
        }
        const { state, update, lab } = current.current;
        if (state.run) update({ run: data.run, request: undefined });
        else {
          const line = matrixTimeline(data.run, lab.cues);
          if (state.event !== undefined && line.starts[state.event] === undefined)
            setError(`계산 ${state.event + 1}에 해당하는 사건이 없습니다`);
          update({
            run: data.run,
            request: undefined,
            time: state.event === undefined ? line.duration : (line.starts[state.event] ?? 0),
            event: undefined,
          });
        }
      },
      setError,
    ),
  );
  function execute(next: Inputs, remember = true, id: string = crypto.randomUUID()) {
    if (remember && run && !state.request) undo.current.push(state);
    update({ request: { id, input: next } });
    setError("");

    requests.send({ id, input: next });
    play(false);
  }
  const load = useEffectEvent((input: Inputs, remember: boolean, id?: string) =>
    execute(input, remember, id),
  );
  useEffect(() => {
    const exp = current.current.state;
    if (exp.request || !exp.run) load(exp.request?.input ?? initial, false, exp.request?.id);
    return requests.dispose;
  }, [initial, requests.dispose]);
  function cancel() {
    requests.cancel();
    setError("");
  }
  return { execute, cancel, error, undo };
}
