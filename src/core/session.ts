import type { Inputs, Run } from "./matrix.ts";
import { sample } from "./matrixScene.ts";
import type { Cursor, Timeline } from "./playback.ts";
import type { Run as GridRun } from "./qLearning.ts";

export type Experiment = Cursor & {
  grid?: GridRun;
  evaluation?: GridRun;
  baseline?: GridRun;
  run?: Run;
  request?: { id: string; input: Inputs };
  event?: number;

  selected: string;
  a?: Run;
  pinTime?: number;
  independent?: number;
  split?: boolean;
};
export type Position = { block: string; mode: string; exp: Experiment };

export function inspect(unit: string, position: Position, line: Timeline) {
  const { block, exp } = position;
  const { run, a, independent, selected } = exp;
  if (!run) return;
  const time = Math.min(line.duration, exp.time);
  const f = sample(run, line, { time, ending: exp.ending });
  const other = a
    ? {
        run: a,
        f: sample(a, line, {
          time: Math.min(independent ?? time, line.duration),
          ending: independent === undefined && exp.ending,
        }),
      }
    : undefined;
  const kinds = f.cue.effects.map((effect) => effect.kind);
  const codeLine = kinds.includes("reveal")
    ? 1
    : kinds.includes("write") || kinds.includes("transform")
      ? 2
      : 0;
  return { unit, block, selected, time, run, f, other, codeLine, term: f.event.k };
}
