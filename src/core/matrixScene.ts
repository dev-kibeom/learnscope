import {
  apply,
  column,
  identity,
  interpolate,
  type Matrix,
  type Point,
  type Run,
} from "./matrix.ts";
import { type Cue, type Cursor, evaluate, schedule, type Timeline } from "./playback.ts";

export function routeView(from: Point, to: Point) {
  const displacement: Point = [to[0] - from[0], to[1] - from[1]];
  const corner: Point = [to[0], from[1]];
  return {
    from,
    corner,
    displacement,
    direct: Math.hypot(...displacement),
    viaCorner: Math.abs(displacement[0]) + Math.abs(displacement[1]),
  };
}

export function combinationView([a, b]: Point, mode: "compare" | "sum" | "parallel") {
  const first: Point = [a, 0];
  const second: Point = mode === "parallel" ? [2 * b, 0] : [b, b];
  const sum: Point = [a + second[0], second[1]];
  const nonlinear: Point | undefined = mode === "compare" ? [a * a + b, b] : undefined;
  return { first, second, sum, nonlinear };
}

export function targets(run: Run) {
  return {
    p: run.events.findIndex((e) => e.pass === 1),
    middle: run.events.findLastIndex((e) => e.pass === 1),
    final: run.events.findLastIndex((e) => e.pass === 2),
  };
}

export function matrixCues(cues: Cue[]) {
  const ordinary = cues.filter((c) => !c.effects.some((e) => e.kind === "transform"));
  if (!ordinary.length) throw Error("누적 연출 없음");
  schedule([cues]);
  return { ordinary, complete: cues };
}
export function matrixTimeline(run: Run, { ordinary, complete }: ReturnType<typeof matrixCues>) {
  const { middle, final } = targets(run);
  return schedule(
    run.events.map((_, index) => (index === middle || index === final ? complete : ordinary)),
  );
}

export function sample(run: Run, line: Timeline, position: Cursor) {
  const frame = evaluate(line, position);
  const { index, amount } = frame;
  const event = run.events[index];
  const { pass, row, before, sum } = event;
  const write = amount("write");
  // 이동 중인 복사본이 도착할 때만 표시 합과 축 투영을 갱신한다.
  const shown = write === 1 ? sum : before;
  const projectedX =
    pass === 0 ? undefined : row === 0 ? shown : (pass === 1 ? run.middle : run.final)[0];
  const base = pass === 2 ? run.first : identity;
  const motion = amount("transform");
  const change = interpolate(pass === 2 ? run.second : run.first, motion);
  const basis: Matrix = [apply(change, column(base, 0)), apply(change, column(base, 1))];
  const input = pass === 2 ? run.middle : run.input.p;
  const point =
    motion === 0
      ? input
      : motion === 1
        ? pass === 2
          ? run.final
          : run.middle
        : apply(change, input);
  return { ...frame, event, shown, projectedX, point, basis, motion, write };
}
export type Frame = ReturnType<typeof sample>;
