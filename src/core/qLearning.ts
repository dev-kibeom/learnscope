import { move, original, type World } from "./grid.ts";

export const defaults = {
  alpha: 0.3,
  gamma: 0.95,
  epsilon: 0.3,
  decay: 0.99,
  floor: 0.01,
  limit: 100,
  seed: 42,
};
export type Params = typeof defaults;
export type Metric = {
  reward: number;
  steps: number;
  success: number;
  error: number;
  epsilon: number;
};

export function best(row: number[]) {
  const max = Math.max(...row);
  return row.flatMap((q, a) => (q === max ? [a] : []));
}
// Mulberry32의 상태 하나만 기록하면 중간 저장 뒤에도 같은 추첨을 이어 간다.
function random(run: Run) {
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let x = run.rng;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
function decide(run: Run) {
  const { q, s, w, p, epsilon } = run;
  const draw = random(run);
  const explore = draw < epsilon;
  const before = q[s].slice();
  const choices = explore ? [0, 1, 2, 3] : best(before);
  const a = choices[Math.floor(random(run) * choices.length)];
  const result = move(w, s, a);
  const future = q[result.next].slice();
  const max = result.terminal ? 0 : Math.max(...future);
  const target = result.reward + p.gamma * max;
  const delta = target - before[a];
  return { s, a, draw, explore, before, future, max, target, delta, epsilon, ...result };
}
export type Run = {
  w: World;
  p: Params;
  q: number[][];
  visits: number[];
  history: Metric[];
  evaluating: boolean;
  rng: number;
  epsilon: number;
  phase: number;
  event?: ReturnType<typeof decide>;
  s: number;
  path: number[];
  total: number;
  absolute: number;
  ended: boolean;
  transferred: boolean;
};
function episode(w: World) {
  return {
    s: w.start,
    path: [w.start],
    phase: 0,
    total: 0,
    absolute: 0,
    ended: false,
    event: undefined,
  };
}
export function create(w = original, p = defaults, source?: Run, evaluating = false): Run {
  const visits = Array(w.size ** 2).fill(0);
  visits[w.start] = 1;
  const q = visits.map((_, i) =>
    source && !w.walls.includes(i) && !w.risks.includes(i) && i !== w.goal
      ? source.q[i].slice()
      : [0, 0, 0, 0],
  );
  return {
    w,
    p,
    q,
    visits,
    history: [],
    evaluating,
    rng: p.seed,
    epsilon: evaluating ? 0 : p.epsilon,
    transferred: !!source && !evaluating,
    ...episode(w),
  };
}
export function restart(run: Run) {
  const visits = run.visits.slice();
  visits[run.w.start]++;
  return { ...run, ...episode(run.w), visits };
}
// 한 번의 명령이 소유한 사본만 변경한다. 한 행동과 고속 학습도 같은 경계를 통과한다.
export function advanceGrid(run: Run, unit: "phase" | "action" | "episode", count = 1) {
  const r = {
    ...run,
    q: run.q.map((row) => row.slice()),
    visits: run.visits.slice(),
    path: run.path.slice(),
    history: run.history,
  };
  const until = r.history.length + count;
  do {
    if (r.phase === 10) {
      if (r.ended) {
        Object.assign(r, episode(r.w));
        r.visits[r.s]++;
      }
      r.phase = 0;
      r.event = undefined;
    }
    r.phase++;
    if (r.phase === 3) r.event = decide(r);
    const e = r.event;
    if (e) {
      if (r.phase === 4) {
        r.s = e.next;
        r.visits[r.s]++;
        r.path.push(r.s);
      }
      if (r.phase === 5) r.total += e.reward;
      if (r.phase === 9) {
        if (!r.evaluating) r.q[e.s][e.a] += r.p.alpha * e.delta;
        r.absolute += Math.abs(e.delta);
      }
      if (r.phase === 10) {
        const steps = r.path.length - 1;
        r.ended = e.terminal || steps >= r.p.limit;
        if (r.ended) {
          if (r.history === run.history) r.history = run.history.slice();
          r.history.push({
            steps,
            reward: r.total,
            success: Number(e.success),
            error: r.absolute / steps,
            epsilon: r.epsilon,
          });
          if (!r.evaluating) r.epsilon = Math.max(r.p.floor, r.epsilon * r.p.decay);
        }
      }
    }
    if (unit === "phase" || (unit === "action" && r.phase === 10)) break;
  } while (r.history.length < until);
  return r;
}
