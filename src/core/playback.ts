import { apply, column, identity, interpolate, type Matrix, type Run } from "./matrix.ts";
export type Effect = {
  id: string;
  kind: string;
  target: string;
  durationMs: number;
  delayMs: number;
  at?: { effect: string; progress: number };
};
export type Cue = { id: string; text: string; focus: string[]; effects: Effect[] };
function sequence(cues: Cue[]) {
  let end = 0;
  const steps = cues.map((cue) => {
    const start = end;
    const effects: (Effect & { start: number })[] = [];
    for (const effect of cue.effects) {
      const at = effect.at;
      const ref = at && effects.find((e) => e.id === at.effect);
      if (at && !ref) throw Error(`${cue.id} · 앞선 효과 ${at.effect} 없음`);
      const time = (ref && at ? ref.start + at.progress * ref.durationMs : start) + effect.delayMs;
      effects.push({ ...effect, start: time });
      end = Math.max(end, time + effect.durationMs);
    }
    return { ...cue, start, end, effects };
  });
  return { steps, duration: end };
}
export function schedule(cues: Cue[]) {
  const ordinary = sequence(cues.filter((c) => !c.effects.some((e) => e.kind === "transform")));
  if (!ordinary.duration) throw Error("누적 연출 없음");
  const complete = sequence(cues);
  const steps = [];
  const starts: number[] = [];
  let duration = 0;
  for (let i = 0; i < 16; i++) {
    starts.push(duration);
    const part = i === 11 || i === 15 ? complete : ordinary;
    for (const cue of part.steps)
      steps.push({
        ...cue,
        index: i,
        start: cue.start + duration,
        end: cue.end + duration,
        effects: cue.effects.map((e) => ({ ...e, start: e.start + duration })),
      });
    duration += part.duration;
  }
  return { steps, duration, starts };
}
export type Timeline = ReturnType<typeof schedule>;
export const clamp = (n: number) => Math.max(0, Math.min(n, 1));
export function advance(
  time: number,
  elapsed: number,
  speed: number,
  total: number,
  loop?: number[],
) {
  const next = time + elapsed * speed;
  if (loop) {
    const [a, b] = loop;
    if (next < a) return a;
    if (next >= b) return a + ((next - a) % (b - a));
  }
  return Math.min(next, total);
}
export function sample(run: Run, line: Timeline, time: number) {
  const { steps, starts } = line;
  const index = starts.findLastIndex((s) => s <= time);
  const phase = steps.findLastIndex((s) => s.start <= time);
  const cue = steps[phase];
  const progress = (time - cue.start) / (cue.end - cue.start);
  const effects = steps
    .filter((s) => s.index === index)
    .flatMap((s) => s.effects)
    .map((e) => ({ ...e, u: clamp((time - e.start) / e.durationMs) }));
  function amount(kind: string, target?: string) {
    return (
      effects.findLast(
        (e) => e.kind === kind && (!target || e.target === target) && time >= e.start,
      )?.u ?? 0
    );
  }
  const event = run.events[index];
  const { pass, row, k, before, sum } = event;
  const write = amount("write");
  // 이동 중인 복사본이 도착할 때만 표시 합과 축 투영을 갱신한다.
  const shown = write === 1 ? sum : before;
  const projectedX =
    pass === 0 ? undefined : row === 0 ? shown : (pass === 1 ? run.middle : run.final)[0];
  const base = pass === 2 ? run.first : identity;
  const motion = pass > 0 && row === 1 && k === 1 ? amount("transform") : 0;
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
  return {
    index,
    event,
    phase,
    cue,
    progress,
    shown,
    projectedX,
    point,
    basis,
    motion,
    write,
    amount,
  };
}
export type Frame = ReturnType<typeof sample>;
