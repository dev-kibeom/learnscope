import assert from "node:assert/strict";
import test from "node:test";
import { readUnit } from "../src/core/content.ts";
import { apply, calculate, interpolate, type Matrix, rotation } from "../src/core/matrix.ts";
import { combinationView, matrixTimeline, routeView, sample } from "../src/core/matrixScene.ts";
import { advance, type Cursor, evaluate, interval, schedule } from "../src/core/playback.ts";
import { inspect } from "../src/core/session.ts";
import { files } from "./content.ts";

const path = "transform/unit.yaml";
const lesson = readUnit(files, path);
const lab = lesson.lab;
assert.ok(lab);
const { initial, cases } = lab;
const run = calculate(initial, "A");
const line = matrixTimeline(run, lab.cues);
test("기본·교환·균일 사례를 검산한다", () => {
  for (const item of Object.values(cases)) {
    const result = calculate({ ...initial, ...item.set }, item.name);
    if (item.expect) {
      assert.deepEqual(result.final, item.expect.final);
      if (item.expect.middle) assert.deepEqual(result.middle, item.expect.middle);
    }
    assert.deepEqual(apply(result.composed, result.input.p), result.final);
  }
  assert.deepEqual(run.composed, [
    [0, -1],
    [2, 0],
  ]);
  assert.deepEqual(run.middle, [2, 1]);
  assert.deepEqual(run.final, [-1, 2]);
});
test("변위는 부호 있는 성분으로, 두 경로의 이동 거리는 길이로 계산한다", () => {
  const from = lesson.blocks.find((b) => b.id === "vector")?.routeFrom;
  const to = cases.route.set?.p;
  assert.ok(from && to);
  const path = routeView(from, to);
  assert.deepEqual(path.displacement, [-2, 3]);
  assert.deepEqual(path.corner, [1, 1]);
  assert.ok(Math.abs(path.direct - Math.sqrt(13)) < 1e-12);
  assert.equal(path.viaCorner, 5);
  const vertical = routeView(from, [3, -2]);
  assert.equal(vertical.direct, 3);
  assert.equal(vertical.viaCorner, 3);
  assert.equal(routeView(from, from).direct, 0);
});
test("선형결합과 비선형 결과를 계산한다", () => {
  const doubled = combinationView([2, 2], "compare");
  assert.deepEqual(doubled.sum, [4, 2]);
  assert.deepEqual(doubled.nonlinear, [6, 2]);
  assert.deepEqual(combinationView([3, 2], "sum").sum, [5, 2]);
  assert.deepEqual(combinationView([2, -1], "parallel").sum, [0, 0]);
});
test("합성, 벡터 계산, 내적 누적의 각 피연산자와 순서", () => {
  assert.equal(run.events.length, 16);
  assert.deepEqual(run.events[3], {
    pass: 0,
    row: 0,
    column: 1,
    k: 1,
    before: 0,
    coefficient: -1,
    component: 1,
    product: -1,
    sum: -1,
  });
  const varied = calculate(
    {
      ...initial,
      p: [3, 4],
      S: [
        [2, -1],
        [3, 5],
      ],
    },
    "B",
  );
  assert.deepEqual(varied.middle, [2, 29]);
  assert.deepEqual(varied.final, [-29, 2]);
  assert.deepEqual(varied.events[9], {
    pass: 1,
    row: 0,
    column: 0,
    k: 1,
    before: 6,
    coefficient: -1,
    component: 4,
    product: -4,
    sum: 2,
  });
  for (const [i, e] of varied.events.entries()) {
    assert.equal(e.k, i % 2);
    assert.equal(e.before, i % 2 ? varied.events[i - 1].sum : 0);
    assert.equal(e.sum, e.before + e.product);
  }
  assert.throws(() => calculate({ ...initial, p: [Number.MAX_VALUE, 1] }, "large"), /범위/);
});
test("특이행렬과 임의 각도에서도 순차 변환과 합성이 일치한다", () => {
  for (const S of [
    [
      [0, 0],
      [0, 0],
    ],
    [
      [1, 2],
      [2, 4],
    ],
    [
      [0.5, 3],
      [-1, -2],
    ],
  ] as Matrix[]) {
    for (const sequence of ["RS", "SR"] as const) {
      const r = calculate({ S, R: rotation(38), p: [-3, 2.125], sequence }, "B");
      apply(r.composed, r.input.p).forEach((v, i) => {
        assert.ok(Math.abs(v - r.final[i]) < 1e-12);
      });
    }
  }
  for (const angle of [90, 180, -75]) {
    const v = apply(interpolate(rotation(angle), 0.5), [3, 4]);
    assert.ok(Math.abs(Math.hypot(...v) - 5) < 1e-12);
  }
});
test("부분합과 표시를 분리하고 누락 프레임, 배속, 구간 반복, 되감기에서 같은 장면을 찾는다", () => {
  const start = line.starts[13];
  const at = (time: number) => sample(run, line, { time });
  const combine = at(start + 900);
  assert.equal(combine.event.sum, -1);
  assert.equal(combine.shown, 0);
  assert.equal(combine.cue.id, "combine");
  const write = line.steps.find((s) => s.index === 13 && s.id === "write");
  assert.ok(write);
  assert.equal(at(write.complete - 1).projectedX, 0);
  assert.equal(at(write.complete).projectedX, -1);
  assert.equal(at(line.starts[14]).projectedX, -1);
  const end = line.duration;
  let cursor: Cursor = { time: 0 };
  while (cursor.time < end) {
    cursor = advance(cursor, 125, 2, end);
    const f = sample(run, line, cursor);
    assert.equal(f.event, run.events[f.index]);
    const direct = at(cursor.time);
    assert.deepEqual(f.point, direct.point);
    assert.equal(f.progress, direct.progress);
  }
  assert.deepEqual(at(end).point, run.final);
  assert.deepEqual(at(line.starts[12]).point, run.middle);
  assert.equal(advance(cursor, 400, 4, end).time, end);
  assert.equal(advance({ time: start }, 0, 0.25, end).time, start);
  const again = at(start + 900);
  assert.equal(again.event, combine.event);
  assert.equal(again.shown, combine.shown);
  assert.equal(again.progress, combine.progress);
  assert.equal(at(start + 360).amount("copyToTerm", "component"), 0.5);
});
test("write, 계산, 여러 계산, 종료 구간의 반복에서 완료한 장면을 거쳐 시작으로 돌아간다", () => {
  const write = line.steps.find((s) => s.index === 13 && s.id === "write");
  assert.ok(write);
  const current = evaluate(line, { time: write.start });
  for (const loop of [
    interval(line, current.phase),
    current.eventRange,
    interval(line, current.phase, current.phase - 3),
    interval(line, line.steps.length - 1),
  ]) {
    for (const [dt, speed] of [
      [16, 1],
      [250, 4],
      [4000, 0.5],
    ]) {
      let cursor: Cursor = { time: loop.start };
      let complete = false;
      let cycles = 0;
      for (let i = 0; i < 500 && cycles < 2; i++) {
        const next = advance(cursor, dt, speed, line.duration, loop);
        const f = sample(run, line, next);
        if (f.progress === 1 && f.cue.end === loop.end) {
          if (loop.end === line.duration) assert.deepEqual(f.point, run.final);
          else {
            assert.equal(f.shown, -1);
            assert.equal(f.projectedX, -1);
          }
          complete = true;
        }
        if (next.time === loop.start) {
          assert.ok(complete);
          complete = false;
          cycles++;
        }
        cursor = next;
      }
      assert.equal(cycles, 2);
    }
  }
});
test("행렬과 무관한 길이의 기록과 상대·병렬 효과, 별도 표시 시간이 없는 연출", () => {
  const cue = {
    id: "swap",
    text: "교환",
    focus: [],
    effects: [
      { id: "x", kind: "move", target: "a", durationMs: 100, delayMs: 0 },
      {
        id: "y",
        kind: "move",
        target: "b",
        durationMs: 100,
        delayMs: 0,
        at: { effect: "x", progress: 0.5 },
      },
    ],
  };
  for (const count of [1, 3, 22]) {
    const timeline = schedule(Array.from({ length: count }, () => [cue, cue]));
    assert.equal(timeline.duration, count * 300);
    const mid = evaluate(timeline, { time: 75 });
    assert.equal(mid.amount("move", "a"), 0.75);
    assert.equal(mid.amount("move", "b"), 0.25);
    const loop = timeline.steps[0];
    const cursor = advance({ time: 70 }, 800, 2, timeline.duration, loop);
    assert.equal(evaluate(timeline, cursor).phase, 0);
    assert.equal(evaluate(timeline, cursor).progress, 1);
    assert.equal(advance(cursor, 20, 4, timeline.duration, loop).time, 0);
    assert.equal(evaluate(timeline, advance(cursor, 20, 1, timeline.duration)).phase, 1);
  }
});
test("선택과 실행 위치, 독립 비교의 실제 값과 표시 값을 같은 시점에서 읽는다", () => {
  const view = inspect(
    lesson.key,
    {
      mode: "원리 관찰",
      block: "observe",
      exp: {
        run,
        a: calculate({ ...initial, sequence: "SR" }, "A"),
        independent: 0,
        selected: "항 2",
        time: line.starts[13] + 900,
      },
    },
    line,
  );
  assert.ok(view);
  assert.equal(view.block, "observe");
  assert.equal(view.term, 1);
  assert.equal(view.codeLine, 1);
  assert.equal(view.f.shown, 0);
  assert.equal(view.f.event.sum, -1);
  assert.equal(view.other?.f.index, 0);
  assert.deepEqual(view.other?.run.final, [-2, 1]);
});
test("합성 계산을 제외한 기록에서도 마지막 좌표가 완성될 때만 공간을 바꾼다", () => {
  assert.ok(lab);
  const shorter = { ...run, events: run.events.filter((e) => e.pass !== 0) };
  const timeline = matrixTimeline(shorter, lab.cues);
  assert.equal(timeline.starts.length, shorter.events.length);
  const movements = timeline.steps.filter((s) => s.id === "space");
  assert.equal(movements.length, 2);
  for (const [i, cue] of movements.entries()) {
    const frame = sample(shorter, timeline, { time: cue.complete });
    assert.deepEqual(frame.point, i ? run.final : run.middle);
    assert.equal(frame.neighbor("cue", -1), timeline.steps[frame.phase - 1].start);
    assert.equal(frame.neighbor("event", 1), timeline.starts[frame.index + 1] ?? timeline.duration);
  }
});
test("반복 중 속도 변경과 정지, 해제, 다음 계산으로 이동", () => {
  const frame = sample(run, line, { time: line.starts[13] });
  const loop = frame.eventRange;
  let p = advance({ time: loop.start }, 400, 0.5, line.duration, loop);
  assert.equal(p.time, loop.start + 200);
  p = advance(p, 0, 4, line.duration, loop);
  assert.equal(p.time, loop.start + 200);
  p = advance(p, 900, 4, line.duration, loop);
  assert.equal(sample(run, line, p).shown, -1);
  const direct = sample(run, line, { time: p.time });
  assert.equal(direct.shown, -1);
  assert.equal(direct.progress, 1);
  const moved = advance(p, loop.end - p.time, 1, line.duration);
  assert.equal(sample(run, line, moved).index, 14);
});
