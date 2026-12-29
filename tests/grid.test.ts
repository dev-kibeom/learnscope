import assert from "node:assert/strict";
import test from "node:test";
import { move, original, place } from "../src/core/grid.ts";
import { advanceGrid, best, create, defaults, restart } from "../src/core/qLearning.ts";

test("벽, 경계, 목표, 위험과 위치 편집", () => {
  for (const [s, a] of [
    [5, 1],
    [9, 1],
    [5, 3],
    [20, 2],
    [0, 0],
  ]) {
    const e = move(original, s, a);
    assert.deepEqual([e.blocked, e.next, e.reward, e.terminal], [true, s, -0.1, false]);
  }
  assert.equal(move(original, 3, 1).reward, 10);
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
test("목표와 위험은 한도와 겹쳐도 미래 가치가 없다", () => {
  for (const [s, reward] of [
    [3, 10],
    [11, -10],
  ]) {
    const run = create({ ...original, start: s }, params);
    run.q[s][1] = 2;
    run.q[s + 1][0] = 100;
    const out = advanceGrid(run, "action");
    assert.equal(out.event?.terminal, true);
    assert.equal(out.event?.max, 0);
    assert.equal(out.q[s][1], 2 + 0.25 * (reward - 2));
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
