export type Effect = {
  id: string;
  kind: string;
  target: string;
  durationMs: number;
  delayMs: number;
  at?: { effect: string; progress: number };
};
export type Cue = {
  id: string;
  durationMs?: number;
  text: string;
  focus: string[];
  effects: Effect[];
};
export function schedule(groups: Cue[][]) {
  const starts: number[] = [];
  let end = 0;
  const steps = groups.flatMap((cues, index) => {
    starts.push(end);
    return cues.map((cue) => {
      const start = end;
      const effects: (Effect & { start: number; end: number })[] = [];
      for (const effect of cue.effects) {
        const at = effect.at;
        const ref = at && effects.find((e) => e.id === at.effect);
        if (at && !ref) throw Error(`${cue.id} · 앞선 효과 ${at.effect} 없음`);
        const time =
          (ref && at ? ref.start + at.progress * ref.durationMs : start) + effect.delayMs;
        effects.push({ ...effect, start: time, end: time + effect.durationMs });
        end = Math.max(end, time + effect.durationMs);
      }
      const complete = end;
      end = Math.max(end, start + (cue.durationMs ?? 0));
      return { ...cue, index, start, complete, end, effects };
    });
  });
  return { steps, starts, duration: end };
}
export type Timeline = ReturnType<typeof schedule>;
export type Loop = Pick<Timeline["steps"][number], "start" | "complete" | "end">;
// 같은 경계에서 직전 연출의 끝을 지정할 때만 ending을 사용한다.
export type Cursor = { time: number; ending?: boolean };
export function advance(
  cursor: Cursor,
  elapsed: number,
  speed: number,
  total: number,
  loop?: Loop,
): Cursor {
  const { time } = cursor;
  if (!elapsed) return { time, ending: cursor.ending };
  const next = time + elapsed * speed;
  if (!loop) return { time: Math.min(next, total), ending: false };
  const { start, complete, end } = loop;
  // 마지막 효과를 건너뛴 프레임도 완료 장면부터 표시한다.
  if (time < complete && next >= end) return { time: complete, ending: complete === end };
  if (next >= end) return { time: start, ending: false };
  return { time: next, ending: false };
}
export function interval(line: Timeline, first: number, last = first): Loop {
  const { steps } = line;
  const { complete, end } = steps[Math.max(first, last)];
  return { start: steps[Math.min(first, last)].start, complete, end };
}
export function evaluate(line: Timeline, { time, ending }: Cursor) {
  const phase = line.steps.findLastIndex(
    (s) => s.start < time || (!ending && s.start === time) || s.start === 0,
  );
  const cue = line.steps[phase];
  const { index } = cue;
  const progress = time >= cue.complete ? 1 : (time - cue.start) / (cue.complete - cue.start);
  function amount(kind: string, target?: string) {
    for (let i = phase; i >= 0 && line.steps[i].index === index; i--) {
      const effect = line.steps[i].effects.findLast(
        (e) => e.kind === kind && (!target || e.target === target) && e.start <= time,
      );
      if (effect) return time >= effect.end ? 1 : (time - effect.start) / effect.durationMs;
    }
    return 0;
  }
  function neighbor(unit: "event" | "cue", direction: -1 | 1) {
    const t =
      unit === "event" ? line.starts[index + direction] : line.steps[phase + direction]?.start;
    return t ?? (direction === 1 ? line.duration : 0);
  }
  const first = line.steps.findIndex((s) => s.index === index);
  const last = line.steps.findLastIndex((s) => s.index === index);
  return { index, phase, cue, progress, amount, neighbor, eventRange: interval(line, first, last) };
}
