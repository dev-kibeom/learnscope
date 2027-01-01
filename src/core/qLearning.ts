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
// 격자 + 표의 갱신, SVG 경로와 전체 통계 저장 비용은 mld.desktop의 측정 근거를 따른다.
export const capacity = { size: 20, limit: 100_000, episodes: 100_000 };
export function validateSettings(w: World, p: Params) {
  if (!Number.isInteger(w.size) || w.size < 2 || w.size > capacity.size)
    throw Error(`격자 한 변은 2~${capacity.size} 사이의 정수로 입력하세요.`);
  if (!Number.isInteger(p.limit) || p.limit < 1 || p.limit > capacity.limit)
    throw Error(`최대 이동은 1~${capacity.limit} 사이의 정수로 입력하세요.`);
  if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff)
    throw Error("난수 시드는 0~4294967295 사이의 정수로 입력하세요.");
  if (![p.alpha, p.gamma, p.epsilon, p.decay, p.floor].every((v) => v >= 0 && v <= 1))
    throw Error("α, γ, 초기·최소 ε와 감소 배율은 0~1 사이로 입력하세요.");
  if (p.floor > p.epsilon) throw Error("최소 ε를 초기 ε 이하로 설정하세요.");
  if (![w.cost, w.prize, w.loss].every(Number.isFinite))
    throw Error("목표·위험·이동 보상에 유한한 숫자를 입력하세요.");
  const rewards = w.risks.length ? [w.cost, w.loss] : [w.cost];
  if (
    rewards.some(
      (r) => !Number.isFinite(r * p.limit) || !Number.isFinite(r * (p.limit - 1) + w.prize),
    )
  )
    throw Error("이동 한도에서 누적 보상을 표현할 수 없습니다. 보상 크기나 최대 이동을 줄이세요.");
}
export function validateCount(history: number, count: number) {
  if (!Number.isInteger(count) || count < 1) throw Error("실행 횟수는 양의 정수로 입력하세요.");
  if (history + count > capacity.episodes)
    throw Error(
      `실행별 통계는 ${capacity.episodes}회까지 저장합니다. 남은 횟수 ${capacity.episodes - history}회 안에서 실행하거나 새로 시작하세요.`,
    );
}
export type Metric = {
  manualSteps?: number;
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
export function random(run: Pick<Run, "rng">) {
  run.rng = (run.rng + 0x6d2b79f5) >>> 0;
  let x = run.rng;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
export function choose(run: Pick<Run, "rng" | "epsilon">, before: number[], action?: number) {
  if (action !== undefined) return { a: action, manual: true, draw: undefined, explore: undefined };
  const draw = random(run);
  const explore = draw < run.epsilon;
  const choices = explore ? [0, 1, 2, 3] : best(before);
  return { a: choices[Math.floor(random(run) * choices.length)], manual: false, draw, explore };
}
function decide(run: Run, action?: number) {
  const { q, s, w, p, epsilon } = run;
  const before = q[s].slice();
  const choice = choose(run, before, action);
  const a = choice.a;
  const result = move(w, s, a);
  const future = q[result.next].slice();
  const max = result.terminal ? 0 : Math.max(...future);
  const target = result.reward + p.gamma * max;
  const delta = target - before[a];
  if (
    !Number.isFinite(delta) ||
    !Number.isFinite(run.absolute + Math.abs(delta)) ||
    !Number.isFinite(run.total + result.reward)
  )
    throw Error("보상 또는 TD 오차가 계산 범위를 넘습니다. 보상 크기를 줄이세요.");
  return { s, ...choice, before, future, max, target, delta, epsilon, ...result };
}
export type Run = {
  rules: "risk-continues";
  manual?: boolean;
  manualSteps?: number;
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
    manualSteps: 0,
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
  validateSettings(w, p);
  const visits = Array(w.size ** 2).fill(0);
  visits[w.start] = 1;
  const q = visits.map((_, i) =>
    source && !w.walls.includes(i) && i !== w.goal ? source.q[i].slice() : [0, 0, 0, 0],
  );
  return {
    rules: "risk-continues",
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
export function acceptingAction(run: Run) {
  return !!run.manual && !run.evaluating && (run.phase <= 2 || run.phase === 10);
}
// 한 번의 명령이 소유한 사본만 변경한다. 한 행동과 고속 학습도 같은 경계를 통과한다.
export function advanceGrid(
  run: Run,
  unit: "phase" | "action" | "episode",
  count = 1,
  action?: number,
) {
  if (
    action !== undefined &&
    (!acceptingAction(run) || !Number.isInteger(action) || action < 0 || action > 3)
  )
    return run;
  if (run.manual && unit === "episode") return run;
  if (acceptingAction(run) && run.phase === 2 && action === undefined) return run;
  validateCount(run.history.length, unit === "episode" ? count : 1);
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
    if (r.phase === 2 && r.manual && action === undefined) break;
    r.phase++;
    if (r.phase === 3) r.event = decide(r, action);
    const e = r.event;
    if (e) {
      if (r.phase === 4) {
        if (e.manual) r.manualSteps = (r.manualSteps ?? 0) + 1;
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
            ...(r.manualSteps ? { manualSteps: r.manualSteps } : {}),
            steps,
            reward: r.total,
            success: Number(e.success),
            error: r.absolute / steps,
            epsilon: r.epsilon,
          });
          if (!r.evaluating && r.manualSteps !== steps)
            r.epsilon = Math.max(r.p.floor, r.epsilon * r.p.decay);
        }
      }
    }
    if (
      (unit === "phase" && (action === undefined || r.phase === 3)) ||
      (unit === "action" && r.phase === 10)
    )
      break;
  } while (r.history.length < until);
  return r;
}
