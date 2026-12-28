import type { Run } from "./matrix.ts";
import { sample, type Timeline } from "./playback.ts";

export type Experiment = {
  run?: Run;
  time: number;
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
  const f = sample(run, line, time);
  const other = a
    ? { run: a, f: sample(a, line, Math.min(independent ?? time, line.duration)) }
    : undefined;
  const kinds = f.cue.effects.map((effect) => effect.kind);
  const codeLine = kinds.includes("reveal")
    ? 1
    : kinds.includes("write") || kinds.includes("transform")
      ? 2
      : 0;
  return { unit, block, selected, time, run, f, other, codeLine, term: f.event.k };
}
