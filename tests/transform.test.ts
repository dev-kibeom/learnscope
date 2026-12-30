import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { parse, stringify } from "yaml";
import { library, readUnit } from "../src/core/content.ts";
import { apply, calculate, interpolate, type Matrix, rotation } from "../src/core/matrix.ts";
import { combinationView, matrixTimeline, routeView, sample } from "../src/core/matrixScene.ts";
import { advance, type Cursor, evaluate, interval, schedule } from "../src/core/playback.ts";
import { inspect } from "../src/core/session.ts";

const files = Object.fromEntries(
  globSync("**/*.{yaml,md}", { cwd: "content" }).map((p) => [
    p,
    readFileSync(`content/${p}`, "utf8"),
  ]),
);
const path = "transform/unit.yaml";
const lesson = readUnit(files, path);
const lab = lesson.lab;
assert.ok(lab);
const { initial, cases } = lab;
const run = calculate(initial, "A");
const line = matrixTimeline(run, lab.cues);
test("두 경로의 단원과 기본·교환·균일 사례를 검산한다", () => {
  const { routes, errors } = library(files);
  assert.deepEqual(errors, []);
  assert.deepEqual(lesson.errors, []);
  const current = routes.filter((r) => !r.archived);
  assert.deepEqual(
    current.map((r) => [r.field, r.subject, r.chapter, r.id]),
    [
      ["수학", "선형대수", "01. 벡터, 행렬과 선형변환", "linear/basics/order/plane.compose@7"],
      [
        "컴퓨터 비전",
        "이미지의 기하",
        "01. 로고 꼭짓점의 위치 예측",
        "imaging/logo/vertex/plane.compose@7",
      ],
      ["AI", "강화학습", "01. 강화학습의 기초", "learning/tabular/grid/rl.grid@1"],
    ],
  );
  assert.equal(current[0].lesson, current[1].lesson);
  assert.equal(current[1].start, "imaging");
  const grid = current.find((route) => route.lesson.key === "rl.grid@1")?.lesson;
  assert.ok(grid?.grid);
  assert.deepEqual(grid.errors, []);
  const data = parse(files[grid.file]);
  data.scenes.world.cues.pop();
  const invalid = readUnit({ ...files, [grid.file]: stringify(data) }, grid.file);
  assert.equal(invalid.grid, undefined);
  assert.match(invalid.errors[0], /scenes.world/);
  assert.equal(lesson.title, "선형대수");
  for (let edition = 1; edition < lesson.edition; edition++) {
    assert.ok(
      routes.some((r) => r.archived && r.id === `linear/basics/order/plane.compose@${edition}`),
    );
  }
  assert.equal(lesson.blocks.filter((b) => b.part).length, 8);
  assert.ok(lesson.blocks.every((b) => b.text && b.meaning));
  assert.equal(lesson.blocks.at(-1)?.number, "8.5");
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
test("행과 열, 선형성, 선형결합을 먼저 익히고 기저와 변환에 적용한다", () => {
  const numbers = Object.fromEntries(lesson.blocks.map((b) => [b.id, b.number]));
  assert.deepEqual(
    [
      "rows",
      "orientation",
      "linearity",
      "nonlinear",
      "combination",
      "span",
      "independence",
      "basis",
    ].map((id) => numbers[id]),
    ["2.2", "2.4", "3.1", "3.2", "3.3", "3.5", "3.6", "5.1"],
  );
  const combination = lesson.blocks.find((b) => b.id === "combination");
  assert.match(combination?.steps.at(-1)?.text ?? "", /\(a, b\)에 대한 선형 규칙은 아닙니다/);
  const doubled = combinationView([2, 2], "compare");
  assert.deepEqual(doubled.sum, [4, 2]);
  assert.deepEqual(doubled.nonlinear, [6, 2]);
  assert.deepEqual(combinationView([3, 2], "sum").sum, [5, 2]);
  assert.deepEqual(combinationView([2, -1], "parallel").sum, [0, 0]);
});
test("수학사 보충 자료는 해당 절에 연결되고 잘못된 자료는 본문과 분리된다", () => {
  const file = "transform/history.yaml";
  assert.equal(Object.keys(lesson.history).length, 8);
  assert.match(lesson.history.intro.text, /벨라비티스/);
  const altered = readUnit(
    {
      ...files,
      [file]: files[file]
        .replace("intro:", "missing:")
        .replace("unit.yaml#angle", "unit.yaml#lost"),
    },
    path,
  );
  assert.match(altered.errors.join(), /블록 없음 missing/);
  assert.match(altered.errors.join(), /블록 없음 lost/);
  assert.deepEqual(altered.blocks, lesson.blocks);
  assert.deepEqual(readUnit({ ...files, [file]: "[" }, path).blocks, lesson.blocks);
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
test("원본 편집으로 본문·경로·식·입력·예제·장면·연출을 바꾼다", () => {
  const data = parse(files[path]);
  data.blocks[2].steps[0].latex = "a+b";
  data.experiment.inputs.p.initial = [2, 4];
  data.experiment.cases.more = { name: "추가", set: { p: [3, 5] } };
  data.scenes.plane.objects.extra = { kind: "point", bind: "final", label: "끝" };
  const cues = data.scenes.plane.trace.cues;
  cues[0].durationMs = 970;
  cues[0].focus = ["component"];
  cues[0].text = "열부터";
  cues.splice(1, 0, { ...cues[0], id: "again" });
  const catalog = parse(files["catalog.yaml"]);
  catalog.courses.linear.paths.next = catalog.courses.linear.paths.basics;
  const routes = library({
    ...files,
    [path]: stringify(data),
    "catalog.yaml": stringify(catalog),
    "transform/intro.md": "새 문단",
  }).routes;
  assert.equal(routes.filter((r) => !r.archived && r.lesson.lab).length, 3);
  assert.equal(
    routes.find((r) => r.id === "linear/next/order/plane.compose@7")?.chapter,
    "02. 벡터, 행렬과 선형변환",
  );
  const l = routes[0].lesson;
  assert.equal(l.blocks[0].text, "새 문단");
  assert.equal(l.blocks[2].steps[0].latex, "a+b");
  assert.deepEqual(l.lab?.initial.p, [2, 4]);
  assert.deepEqual(l.lab?.cases.more.set?.p, [3, 5]);
  assert.equal(l.lab?.objects.extra.kind, "point");
  assert.ok(l.lab);
  const changed = matrixTimeline(run, l.lab.cues);
  assert.equal(changed.steps[1].start, 970);
  assert.equal(changed.steps[1].text, "열부터");
  assert.deepEqual(changed.steps[1].focus, ["component"]);
});
test("잘못된 장면과 참조는 위치를 알리고 독립 본문을 남긴다", () => {
  const l = readUnit(
    {
      ...files,
      [path]: files[path]
        .replace("effect: mark", "effect: missing")
        .replace("applications.md", "lost.md"),
    },
    path,
  );
  assert.match(l.errors.join(), /factors.*missing/);
  assert.match(l.errors.join(), /uses.*lost.md/);
  assert.ok(l.blocks[0].text);
  assert.equal(l.lab, undefined);
});
test("의존성 역전 원본은 계산 모듈 없이 글과 질문을 제공한다", () => {
  const file = "docs/designs/mld/examples/inversion/unit.yaml";
  const l = readUnit({ [file]: readFileSync(file, "utf8") }, file);
  assert.equal(l.lab, undefined);
  assert.deepEqual(l.errors, []);
  assert.match(l.blocks[0].text ?? "", /주문 서비스/);
  assert.match(l.blocks[2].explanation ?? "", /영수증/);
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
test("잘못된 예제만 빼고 다른 실험을 유지한다", () => {
  const l = readUnit(
    { ...files, [path]: files[path].replace("sequence: SR", "sequence: wrong") },
    path,
  );
  assert.match(l.errors.join(), /cases.swapped/);
  assert.ok(l.lab?.cases.uniform);
  assert.equal(l.lab?.cases.swapped, undefined);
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
