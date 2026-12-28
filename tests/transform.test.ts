import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { parse, stringify } from "yaml";
import { library, readUnit } from "../src/core/content.ts";
import { apply, calculate, interpolate, type Matrix, rotation } from "../src/core/matrix.ts";
import { advance, sample } from "../src/core/playback.ts";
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
const { initial, cases, line } = lab;
const run = calculate(initial, "A");
test("두 경로의 단원과 기본·교환·균일 사례를 검산한다", () => {
  const { routes, errors } = library(files);
  assert.deepEqual(errors, []);
  assert.deepEqual(lesson.errors, []);
  assert.equal(routes[0].lesson, routes[1].lesson);
  for (const item of Object.values(cases)) {
    const result = calculate({ ...initial, ...item.set }, item.name);
    if (item.expect) {
      assert.deepEqual(result.final, item.expect.final);
      if (item.expect.middle) assert.deepEqual(result.middle, item.expect.middle);
    }
    assert.deepEqual(apply(result.composed, initial.p), result.final);
  }
  assert.deepEqual(run.composed, [
    [0, -1],
    [2, 0],
  ]);
  assert.deepEqual(run.middle, [2, 1]);
  assert.deepEqual(run.final, [-1, 2]);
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
  const combine = sample(run, line, start + 900);
  assert.equal(combine.event.sum, -1);
  assert.equal(combine.shown, 0);
  assert.equal(combine.cue.id, "combine");
  assert.equal(sample(run, line, start + 1490).shown, 0);
  assert.equal(sample(run, line, line.starts[14] - 1).projectedX, 0);
  assert.equal(sample(run, line, line.starts[14]).projectedX, -1);
  const end = line.duration;
  let time = 0;
  while (time < end) {
    time = advance(time, 125, 2, end);
    const f = sample(run, line, time);
    assert.equal(f.event, run.events[f.index]);
  }
  assert.deepEqual(sample(run, line, end).point, run.final);
  assert.deepEqual(sample(run, line, line.starts[12]).point, run.middle);
  assert.equal(advance(start, 0, 0.25, end), start);
  assert.equal(advance(start, 2300, 2, end, [start, start + 1000]), start + 600);
  const again = sample(run, line, start + 900);
  assert.equal(again.event, combine.event);
  assert.equal(again.shown, combine.shown);
  assert.equal(again.progress, combine.progress);
  assert.equal(sample(run, line, start + 440).amount("copyToTerm", "component"), 0.5);
});
test("원본 편집으로 본문·경로·식·입력·예제·장면·연출을 바꾼다", () => {
  const data = parse(files[path]);
  data.blocks[2].steps[0].latex = "a+b";
  data.experiment.inputs.p.initial = [2, 4];
  data.experiment.cases.more = { name: "추가", set: { p: [3, 5] } };
  data.scenes.plane.objects.extra = { kind: "point", bind: "final", label: "끝" };
  const cues = data.scenes.plane.trace.cues;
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
  assert.equal(routes.length, 3);
  const l = routes[0].lesson;
  assert.equal(l.blocks[0].text, "새 문단");
  assert.equal(l.blocks[2].steps[0].latex, "a+b");
  assert.deepEqual(l.lab?.initial.p, [2, 4]);
  assert.deepEqual(l.lab?.cases.more.set?.p, [3, 5]);
  assert.equal(l.lab?.objects.extra.kind, "point");
  assert.equal(l.lab?.line.steps[1].text, "열부터");
  assert.deepEqual(l.lab?.line.steps[1].focus, ["component"]);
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
