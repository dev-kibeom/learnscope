import assert from "node:assert/strict";
import test from "node:test";
import { move, original, place } from "../src/core/grid.ts";
import { advanceGrid, best, create, defaults, restart } from "../src/core/qLearning.ts";
import { origins, sampleValues } from "../src/core/valueExperiment.ts";
import {
  begin,
  contributions,
  evaluatePolicy,
  goalTiming,
  pick,
  rewindPolicy,
  takeStep,
} from "../src/core/walk.ts";

test("벽, 경계, 목표, 위험과 위치 편집", () => {
  for (const [s, a] of [
    [5, 1],
    [9, 1],
    [5, 3],
    [20, 2],
    [0, 0],
  ]) {
    const e = move(original, s, a);
    assert.deepEqual([e.blocked, e.next, e.reward, e.terminal], [true, s, -1, false]);
  }
  assert.equal(move(original, 3, 1).reward, 100);
  assert.equal(move(original, 11, 1).reward, -10);
  const w = place(place(original, 6, "출발"), 12, "목표");
  assert.deepEqual(w.walls, [7, 16]);
  assert.deepEqual(w.risks, [18]);
  assert.equal(place(w, 6, "위험"), w);
  assert.equal(move(w, 11, 1).success, true);
  assert.equal(move(place(w, 7, "지우기"), 6, 1).blocked, false);
});
const params = { ...defaults, epsilon: 0, floor: 0, alpha: 0.25, gamma: 0.5, limit: 1 };
test("한도에서 부트스트랩하고 계산 9에서만 선택 항을 쓴다", () => {
  const input = create({ ...original, cost: -1 }, params);
  input.q[20][1] = 2;
  input.q[21] = [3, 4, 8, 1];
  let run = input;
  for (let t = 1; t <= 10; t++) {
    run = advanceGrid(run, "phase");
    assert.equal(run.phase, t);
    assert.equal(run.s, t < 4 ? 20 : 21);
    assert.equal(run.total, t < 5 ? 0 : -1);
    assert.equal(run.history.length, t < 10 ? 0 : 1);
    assert.deepEqual(run.q[20], [0, t < 9 ? 2 : 2.25, 0, 0]);
  }
  assert.equal(run.event?.target, 3);
  assert.equal(run.event?.delta, 1);
  assert.equal(run.event?.terminal, false);
  assert.deepEqual(run.history, [{ steps: 1, success: 0, error: 1, reward: -1, epsilon: 0 }]);
  assert.equal(input.q[20][1], 2);
  assert.deepEqual(run, advanceGrid(input, "action"));
});
test("한도에서도 목표만 종료하고 위험에서는 다음 가치를 반영한다", () => {
  for (const [s, reward] of [
    [3, 100],
    [11, -10],
  ]) {
    const run = create({ ...original, start: s }, params);
    run.q[s][1] = 2;
    run.q[s + 1][0] = 100;
    const out = advanceGrid(run, "action");
    assert.equal(out.event?.terminal, s === 3);
    assert.equal(out.event?.max, s === 3 ? 0 : 100);
    assert.equal(out.q[s][1], 2 + 0.25 * (reward + (s === 3 ? 0 : 50) - 2));
    assert.equal(out.history[0].success, Number(s === 3));
  }
});
test("동률과 탐험 분기, ε 하한, γ=0 및 α=0", () => {
  assert.deepEqual(best([-2, -1, -1, -3]), [1, 2]);
  const input = create(original, {
    ...params,
    epsilon: 1,
    decay: 0.1,
    floor: 0.2,
    gamma: 0,
    alpha: 0,
  });
  for (const row of input.q) row.fill(7);
  const first = advanceGrid(input, "action");
  assert.equal(first.event?.explore, true);
  assert.equal(first.event?.target, first.event?.reward);
  assert.deepEqual(first.q, input.q);
  assert.equal(advanceGrid(first, "episode", 3).epsilon, 0.2);
});
test("단계 중간에 직렬화한 뒤에도 고속, 행동, 계산 단위 결과가 같다", () => {
  const expected = advanceGrid(create(), "episode", 10);
  for (const unit of ["action", "phase"] as const) {
    let r = create();
    while (r.history.length < 10) {
      r = advanceGrid(r, unit);
      if (r.phase === 6) r = JSON.parse(JSON.stringify(r));
    }
    assert.deepEqual(r, expected);
  }
  assert.deepEqual(advanceGrid(advanceGrid(create(), "episode", 4), "episode", 6), expected);
});
test("평가와 재시작, 지도 변경에서 보존할 상태", () => {
  const r = advanceGrid(create(), "episode", 100);
  const snapshot = structuredClone(r);
  const result = advanceGrid(create(r.w, r.p, r, true), "episode", 20);
  assert.deepEqual(result.q, r.q);
  assert.ok(result.history.every((m) => m.epsilon === 0));
  assert.equal(result.event?.explore, false);
  assert.deepEqual(r, snapshot);
  const again = restart(r);
  assert.deepEqual(again.path, [r.w.start]);
  assert.deepEqual(again.q, r.q);
  assert.equal(again.rng, r.rng);
  const w = place(r.w, 21, "벽");
  const transferred = create(w, r.p, r);
  assert.deepEqual(transferred.q[21], [0, 0, 0, 0]);
  assert.deepEqual(transferred.q[20], r.q[20]);
  assert.equal(transferred.history.length, 0);
  assert.deepEqual(create(w).q[20], [0, 0, 0, 0]);
});
test("장기 실행에서는 회차별 통계와 마지막 경로만 남긴다", () => {
  const r = advanceGrid(create(), "episode", 10000);
  assert.equal(r.history.length, 10000);
  assert.equal(r.path.length, r.history[9999].steps + 1);
  assert.equal(
    r.visits.reduce((s, n) => s + n, 0),
    r.history.reduce((s, m) => s + m.steps + 1, 0),
  );
});

test("수동 선택은 대기하고 난수를 쓰지 않으며 같은 행동의 TD 계산이 자동과 같다", () => {
  const base = create();
  const auto = advanceGrid(base, "action");
  const start = { ...base, manual: true };
  const waiting = advanceGrid(start, "action");
  assert.equal(waiting.phase, 2);
  assert.equal(advanceGrid(waiting, "phase"), waiting);
  assert.equal(advanceGrid(waiting, "episode"), waiting);
  const action = auto.event?.a;
  const selected = advanceGrid(waiting, "phase", 1, action);
  assert.equal(selected.phase, 3);
  assert.equal(selected.event?.draw, undefined);
  assert.equal(selected.event?.explore, undefined);
  assert.equal(selected.event?.manual, true);
  let r = selected;
  while (r.phase < 10) {
    assert.equal(advanceGrid(r, "action", 1, 3), r);
    r = advanceGrid(r, "phase");
  }
  assert.equal(r.rng, base.rng);
  assert.deepEqual(r, advanceGrid(start, "action", 1, action));
  assert.deepEqual(r.q, auto.q);
  assert.deepEqual(r.visits, auto.visits);
  assert.deepEqual(r.path, auto.path);
  for (const k of ["reward", "max", "target", "delta"] as const)
    assert.equal(r.event?.[k], auto.event?.[k]);
  assert.deepEqual(advanceGrid({ ...selected, manual: false }, "action"), { ...r, manual: false });
  const autoSelected = advanceGrid(advanceGrid(advanceGrid(base, "phase"), "phase"), "phase");
  assert.deepEqual(advanceGrid({ ...autoSelected, manual: true }, "action"), {
    ...auto,
    manual: true,
  });
});
test("수동 경로에서 목표, 다음 최대와 음의 보상, 혼합 회차의 ε를 관찰한다", () => {
  const walk = (run: ReturnType<typeof create>, path: number[]) =>
    path.reduce((r, a) => advanceGrid(r, "action", 1, a), run);
  const first = walk({ ...create(), manual: true }, [0, 0, 0, 0, 1, 1, 1, 1]);
  assert.equal(first.q[3][1], 30);
  assert.equal(first.q[2][1], -0.3);
  assert.equal(first.epsilon, defaults.epsilon);
  assert.equal(first.history[0].manualSteps, 8);
  const second = walk(first, [0, 0, 0, 0, 1, 1, 1]);
  assert.equal(second.event?.max, 30);
  assert.ok(Math.abs((second.event?.target ?? 0) - 27.5) < 1e-12);
  assert.equal(walk(second, [1]).q[3][1], 51);
  const danger = walk({ ...create(), manual: true }, [1, 1, 0, 0]);
  assert.equal(danger.event?.terminal, false);
  assert.equal(danger.q[17][0], -3);
  const mixed = advanceGrid(
    {
      ...walk({ ...create(original, { ...defaults, limit: 2 }), manual: true }, [1]),
      manual: false,
    },
    "action",
  );
  assert.equal(mixed.history[0].manualSteps, 1);
  assert.equal(mixed.epsilon, defaults.epsilon * defaults.decay);
});
test("배열 생성 전 설정을 확인하고 범위 오류로 기존 실행을 바꾸지 않는다", () => {
  for (const size of [0, 1, 2.5, 21, 65536, Infinity, NaN])
    assert.throws(() => create({ ...original, size }), /격자/);
  for (const p of [
    { seed: -1 },
    { seed: 2 ** 32 },
    { limit: 0 },
    { limit: 100001 },
    { limit: 1.5 },
    { gamma: Infinity },
    { alpha: NaN },
    { decay: -1 },
    { epsilon: 1.1 },
    { floor: 0.4 },
  ])
    assert.throws(() => create(original, { ...defaults, ...p }));
  assert.throws(() => create({ ...original, cost: 1e308 }), /보상/);
  assert.equal(
    create({ ...original, size: 20 }, { ...defaults, limit: 100000, seed: 0xffffffff }).q.length,
    400,
  );
  const input = create();
  for (const count of [0, -1, 0.5, NaN, Infinity, 100001])
    assert.throws(() => advanceGrid(input, "episode", count), /횟수/);
  const large = {
    ...create({ ...original, cost: 1e308 }, { ...defaults, limit: 1 }),
    manual: true,
  };
  large.q[20][1] = -1e308;
  assert.throws(() => advanceGrid(large, "action", 1, 1), /계산 범위/);
  assert.equal(large.phase, 0);
  assert.equal(large.q[20][1], -1e308);
});

test("실제 이동의 할인 합은 늦은 목표, 위험과 충돌을 포함한다", () => {
  const route = takeStep(takeStep(begin(2), 1, true), 1, true);
  assert.deepEqual(contributions(route.history, 0.9), [-1, 90]);
  assert.deepEqual(contributions(route.history, 0), [-1, 0]);
  assert.deepEqual(contributions(route.history, 1), [-1, 100]);
  assert.equal(takeStep(route, 2, true), route);
  const danger = takeStep(takeStep(begin(11), 2, true), 1, true);
  assert.deepEqual(contributions(danger.history, 0.5), [-1, -5]);
});

test("정책은 누적 구간으로 추첨하고 직접 이동은 난수를 소비하지 않는다", () => {
  const probabilities = [0, 0.25, 0.75, 0];
  assert.equal(pick(probabilities, 0), 1);
  assert.equal(pick(probabilities, 0.25), 2);
  const start = begin(20);
  const manual = takeStep(start, 3, true);
  assert.equal(manual.rng, start.rng);
  assert.equal(manual.last?.draw, undefined);
  assert.equal(
    takeStep(manual, probabilities, true).last?.draw,
    takeStep(start, probabilities, true).last?.draw,
  );
});

test("목표 보상의 지연은 실제 걸음과 남은 최단 거리로 계산한다", () => {
  const start = begin(2);
  const late = takeStep(start, 0, true);
  const right = takeStep(start, 1, true);
  assert.equal(goalTiming(right, 0.9)?.arrival, 2);
  assert.equal(goalTiming(late, 0.9)?.arrival, 3);
  assert.equal(goalTiming(late, 1)?.current, 100);
  assert.equal(goalTiming(late, 0)?.current, 0);
  assert.equal(goalTiming(begin(3), 0)?.current, 100);
  assert.equal(goalTiming(begin(17), 1)?.earliest, 5);
  assert.equal(goalTiming(takeStep(begin(11), 1, true), 1)?.arrival, 5);
  const end = takeStep(takeStep(late, 1, true), 1, true);
  assert.deepEqual(contributions(end.history, 0.5), [-1, -0.5, 25]);
  assert.equal(goalTiming(late, 0.9)?.current, contributions(end.history, 0.9).at(-1));
  let stalled = start;
  for (let i = 0; i < 99; i++) stalled = takeStep(stalled, 0, true);
  assert.equal(goalTiming(stalled, 1), undefined);
});

test("벽 파괴는 성공 시에만 지도를 바꾸고 열린 칸과 경계는 추첨하지 않는다", () => {
  const s = begin(21);
  const fail = takeStep(s, 0, false, 0);
  assert.equal(fail.last?.blocked, true);
  assert.equal(fail.position, 21);
  assert.equal(fail.world, original);
  const success = takeStep(fail, 0, false, 1);
  assert.equal(success.position, 16);
  assert.equal(success.last?.reward, -1);
  assert.deepEqual(success.world.walls, [6, 7]);
  assert.deepEqual(original.walls, [6, 7, 16]);
  const back = takeStep(success, 2, false, 0);
  const boundary = takeStep(back, 2, false, 1);
  assert.equal(boundary.position, 21);
  const again = takeStep(boundary, 0, false, 0);
  assert.equal(again.position, 16);
  assert.equal(again.rng, success.rng);
  assert.equal(again.attempts, 2);
  assert.equal(again.broken, 1);
  assert.equal(takeStep(begin(21), 0, true).position, 21);
  const trial = takeStep(s, 0, false, 0.5);
  assert.equal(trial.position, (trial.last?.wall?.draw ?? 1) < 0.5 ? 16 : 21);
});

test("정책 되감기는 직전 위치와 난수, 기록을 복원한다", () => {
  const start = begin(3);
  const first = takeStep(start, [0.25, 0.25, 0.25, 0.25], true);
  const rewind = rewindPolicy(first);
  assert.equal(rewind.position, 3);
  assert.equal(rewind.rng, start.rng);
  assert.deepEqual(takeStep(rewind, [0.25, 0.25, 0.25, 0.25], true), first);
  const end = takeStep(start, [0, 1, 0, 0], true);
  assert.equal(end.last?.success, true);
  assert.equal(rewindPolicy(end).last, undefined);
  assert.equal(rewindPolicy(start), start);
});
test("정책 100회 실행에서 칸별 정책, 위험, 이동 한도와 모든 보상의 할인 값을 반영한다", () => {
  const right = [0, 1, 0, 0];
  const goal = evaluatePolicy(1, right, {}, 0.5);
  assert.equal(goal.goals, 100);
  assert.equal(goal.moves, 300);
  assert.deepEqual(goal.counts, [0, 300, 0, 0]);
  assert.ok(Math.abs((goal.score ?? 0) - 2350) < 1e-8);
  const risk = evaluatePolicy(10, right, {}, 0);
  assert.equal(risk.risks, 100);
  assert.ok(Math.abs((risk.score ?? 0) + 100) < 1e-8);
  const limit = evaluatePolicy(20, right, { 21: [1, 0, 0, 0] }, 0.9);
  assert.deepEqual(limit.counts, [9900, 100, 0, 0]);
  assert.equal(limit.moves, 100 * defaults.limit);
  assert.equal(evaluatePolicy(20, right, { 21: [0, 0, 0, 0] }, 1).invalid, 21);
  const uniform = [1, 1, 1, 1];
  const batch = evaluatePolicy(20, uniform, {}, 0.9);
  assert.deepEqual(batch, evaluatePolicy(20, uniform, {}, 0.9));
  assert.equal(
    batch.moves,
    batch.counts?.reduce((a, b) => a + b, 0),
  );
});

test("위험 재진입은 매번 감점하지만 위험 진입률은 회차별로 집계한다", () => {
  const right = [0, 1, 0, 0];
  const up = [1, 0, 0, 0];
  const route = [1, 3, 1, 1, 1, 0, 0].reduce(
    (state, action) => takeStep(state, action, true),
    begin(11, { ...original, cost: 0 }),
  );
  assert.equal(route.last?.total, 80);
  assert.equal(route.last?.success, true);
  const batch = evaluatePolicy(11, right, { 14: up, 9: up }, 1);
  assert.equal(batch.goals, 100);
  assert.equal(batch.risks, 100);
  assert.equal(batch.score, 8700);
  const repeat = sampleValues({}, [11], right, { 12: [0, 0, 0, 1] }, 1, 42);
  assert.equal(repeat.cells?.[11]?.policy.risks, 100);
  assert.equal(repeat.cells?.[11]?.policy.sum, -55000);
});

test("가치 추정은 첫 행동만 고정하고 모든 보상을 할인한다", () => {
  const run = sampleValues({}, origins, [0, 1, 0, 0], {}, 0.5, 42);
  assert.ok(run.cells);
  assert.equal(Object.keys(run.cells).length, 21);
  const state = run.cells[2];
  assert.ok(state);
  assert.equal(state.n, 100);
  assert.ok(Math.abs(state.policy.sum / 100 - 49) < 1e-9);
  assert.ok(Math.abs(state.actions[0].sum / 100 - 23.5) < 1e-9);
  assert.equal(state.trend[99].direct, state.trend[99].weighted);
  assert.ok(Math.abs((run.cells[10]?.policy.sum ?? 0) / 100 + 6.5) < 1e-9);
  assert.equal(run.cells[11]?.actions[1].sum, -1100);
  assert.equal(run.cells[3]?.actions[1].steps, 100);
  assert.equal(run.cells[4], undefined);
  const extra = sampleValues(run.cells, [2], [0, 1, 0, 0], {}, 0.5, run.rng);
  assert.equal(extra.cells?.[2]?.n, 200);
  assert.equal(extra.cells?.[3]?.n, 100);
  assert.equal(state.n, 100);
});
test("정책 확률로 Q 평균을 결합하며 한도, 칸별 비중과 재현성을 유지한다", () => {
  const w = [1, 1, 1, 1];
  const local = { 3: [0, 1, 0, 0] };
  const run = sampleValues({}, [2], w, local, 0.9, 42);
  assert.deepEqual(run, sampleValues({}, [2], w, local, 0.9, 42));
  const cell = run.cells?.[2];
  assert.ok(cell);
  assert.ok(Math.abs(cell.actions[1].sum / 100 - 89) < 1e-9);
  assert.ok(
    Math.abs(cell.trend[99].weighted - cell.actions.reduce((sum, a) => sum + a.sum / 400, 0)) <
      1e-9,
  );
  const limit = sampleValues({}, [0], [1, 0, 0, 0], {}, 1, 42).cells?.[0];
  assert.equal(limit?.policy.steps, 100 * defaults.limit);
  assert.equal(sampleValues({}, [0], w, { 0: [0, 0, 0, 0] }, 1, 42).invalid, 0);
});

import { train } from "../src/core/twoStep.ts";

test("두 갈래 길에서 탐험만 하면 MC와 SARSA는 탐험 결과를 반영하고 Q-Learning은 최대값을 쓴다", () => {
  const mc = train("MC", 1, 1000);
  const sarsa = train("SARSA", 1, 1000);
  const q = train("Q-Learning", 1, 1000);
  assert.deepEqual(mc.visits, sarsa.visits);
  assert.deepEqual(sarsa.visits, q.visits);
  assert.ok(Math.abs(mc.start[1]) < 1);
  assert.ok(sarsa.start[1] < sarsa.start[0]);
  assert.ok(Math.abs(q.start[1] - 5.4) < 1e-6);
});
