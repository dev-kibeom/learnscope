import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse, stringify } from "yaml";
import { library, readUnit } from "../src/core/content.ts";
import { developments, extensions } from "../src/core/developments.ts";
import { calculate } from "../src/core/matrix.ts";
import { matrixTimeline } from "../src/core/matrixScene.ts";
import { relation, subjectLinks, subjects } from "../src/core/subjects.ts";
import { dateLabel, events, histories, milestones } from "../src/core/timeline.ts";
import { files } from "./content.ts";

const path = "transform/unit.yaml";
const lesson = readUnit(files, path);
test("학습 경로와 판본, 절 구성, 잘못된 격자 장면을 검사한다", () => {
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
  assert.ok(routes.every((r) => r.lesson.id !== lesson.id || r.lesson.key === lesson.key));
  assert.equal(lesson.blocks.filter((b) => b.part).length, 8);
  assert.ok(lesson.blocks.every((b) => b.text && b.meaning));
  assert.equal(lesson.blocks.at(-1)?.number, "8.5");
  assert.equal(lesson.blocks.length, 50);
  assert.equal(grid.blocks.length, 31);
  const parts = [
    ["interaction", "cost", "policy", "markov", "world-practice"],
    [
      "improvement",
      "table",
      "dp",
      "mc",
      "td",
      "exploration",
      "sarsa",
      "update",
      "compare-learning",
    ],
    [
      "recursion",
      "expectation",
      "bellman",
      "iteration",
      "targets",
      "control-targets",
      "convergence",
      "learning-practice",
      "zero",
      "high",
      "rate",
      "greedy",
      "random",
      "penalty",
      "wave",
      "obstacle",
      "relocate",
    ],
  ];
  assert.deepEqual(
    grid.blocks.map((b) => [b.number, b.id]),
    parts.flatMap((ids, i) => ids.map((id, j) => [`${i + 1}.${j + 1}`, id])),
  );
  for (const block of grid.blocks.slice(0, 5)) assert.doesNotMatch(block.text ?? "", /Q-Table/);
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
  assert.ok(lesson.lab);
  const run = calculate(lesson.lab.initial, "A");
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

test("잘못된 예제만 빼고 다른 실험을 유지한다", () => {
  const l = readUnit(
    { ...files, [path]: files[path].replace("sequence: SR", "sequence: wrong") },
    path,
  );
  assert.match(l.errors.join(), /cases.swapped/);
  assert.ok(l.lab?.cases.uniform);
  assert.equal(l.lab?.cases.swapped, undefined);
});

test("Markdown 파일에 실습을 반복 배치하고 절 자료는 지정한 위치에 한 번만 둔다", () => {
  const text = [
    "첫 설명",
    "![첫 경로](practice:return)",
    "중간 설명",
    "![확인 문제](part:question)",
    "![둘째 경로](practice:return)",
    "![실험](part:scene)",
    "마지막 설명",
  ].join("\n\n");
  const unit = readUnit({ ...files, "transform/intro.md": text }, path);
  assert.deepEqual(unit.errors, []);
  const first = unit.blocks[0];
  assert.ok(first.inlineScene);
  assert.deepEqual(
    first.parts.flatMap((p): string[] => {
      if (p.type === "practice") return [`${p.title} ${p.repeated}`];
      if (p.type === "slot")
        return ["question", "scene", "meaning"].includes(p.name) ? [p.name] : [];
      return p.tokens.map((t) => t.raw.trim()).filter(Boolean);
    }),
    [
      "첫 설명",
      "첫 경로 false",
      "중간 설명",
      "question",
      "둘째 경로 true",
      "scene",
      "마지막 설명",
      "meaning",
    ],
  );
});

test("본문 자료 오류는 절과 대상을 알리고 나머지 문단과 이전 gridDemo를 보존한다", () => {
  const file = "grid/unit.yaml";
  const data = parse(files[file]);
  const first = data.blocks[0];
  data.blocks = [first];
  first.gridDemo = "interaction";
  first.text = [
    "앞 문단",
    "![빠짐](practice:missing)",
    "![없음](part:vectorTable)",
    "![확인](part:question)",
    "![한 번 더](part:question)",
    "```md\n![예시](practice:return)\n```",
    "뒤 문단",
  ].join("\n\n");
  const lesson = readUnit({ ...files, [file]: stringify(data) }, file);
  assert.deepEqual(lesson.errors, [
    "interaction · 실습 없음 practice:missing",
    "interaction · 자료 없음 part:vectorTable",
    "interaction · 중복 배치 part:question",
  ]);
  assert.equal(lesson.blocks[0].gridDemo, "interaction");
  assert.ok(!lesson.blocks[0].parts.some((p) => p.type === "practice"));
  assert.ok(
    lesson.blocks[0].parts.some(
      (p) => p.type === "markdown" && p.tokens.some((t) => t.raw.includes("뒤 문단")),
    ),
  );
});

test("용어는 최초 설명을 공유하고 잘못된 참조는 해당 절에 알린다", () => {
  const file = "grid/unit.yaml";
  const data = parse(files[file]);
  data.blocks = [
    {
      id: "one",
      title: "시작",
      part: "예시",
      text: "[**보상**(Reward)은 받은 점수입니다.](define)",
    },
    { id: "two", text: "[보상](term)과 [없는 용어](term)\n\n[**보상**은 중복입니다.](define)" },
  ];
  const { glossary, errors } = readUnit({ [file]: stringify(data) }, file);
  assert.equal(glossary.get("보상")?.section, "1.1 시작");
  assert.deepEqual(errors, ["two · 앞서 정의한 용어 없음 없는 용어", "two · 중복 정의 보상"]);
});

test("지도 과목과 관계의 양 끝을 확인하고 선수·응용 방향과 공통 자료를 구분한다", () => {
  const { routes } = library(files);
  const edges = subjectLinks(routes);
  const connected = new Set<string>();
  for (const { from, to } of edges) {
    assert.notEqual(from, to);
    connected.add(from);
    connected.add(to);
  }
  assert.deepEqual(connected, new Set(Object.keys(subjects)));
  for (const r of routes.filter((r) => r.subject)) assert.equal(subjects[r.subject].field, r.field);
  const prerequisites = edges.filter((e) => e.to === "SLAM" && e.kind === "선수 지식");
  assert.deepEqual(
    prerequisites.map((e) => e.from),
    ["선형대수", "확률론", "3D 비전"],
  );
  assert.equal(relation(prerequisites[0], "선형대수"), "후속 과목");
  const application = edges.find((e) => e.from === "강화학습" && e.to === "로봇 지능");
  assert.ok(application);
  assert.equal(relation(application, "강화학습"), "응용 분야");
  assert.equal(relation(application, "로봇 지능"), "활용하는 지식");
  assert.deepEqual(
    edges.filter((e) => e.kind === "공통 학습 자료"),
    [{ from: "선형대수", to: "이미지의 기하", kind: "공통 학습 자료" }],
  );
});

test("과목별 대표 사건은 기원전과 현대의 시점을 구분하며 학습 관계와 독립적이다", () => {
  assert.deepEqual(new Set(Object.keys(milestones)), new Set(Object.keys(subjects)));
  assert.equal(dateLabel(milestones.기하학.year), "기원전 300년경");
  assert.equal(dateLabel(milestones.강화학습.year), "1989년");
  assert.ok(milestones["카메라 모델"].year > milestones["3D 비전"].year);
  assert.ok(subjects["3D 비전"].before?.includes("카메라 모델"));
});

test("여섯 분야의 연대순 목록과 지식의 분기·합류를 구분한다", () => {
  const fields = new Set(Object.values(developments).map((d) => subjects[d.subject].field));
  assert.deepEqual(fields, new Set(Object.values(subjects).map((s) => s.field)));
  assert.deepEqual(histories.기하학, [
    "기하학",
    "해석기하학",
    "사영기하학",
    "미분기하학",
    "비유클리드 기하학",
    "리만 기하학",
    "변환 기하학",
  ]);
  const ends = new Set<string>();
  for (const { from, to } of extensions) {
    assert.ok(events[from] && events[to]);
    assert.notEqual(from, to);
    ends.add(from);
    ends.add(to);
  }
  for (const name of Object.keys(developments)) assert.ok(ends.has(name), name);
  const next = (name: string) => extensions.filter((e) => e.from === name).map((e) => e.to);
  assert.deepEqual(next("기하학"), ["해석기하학", "사영기하학", "비유클리드 기하학"]);
  assert.ok(!next("해석기하학").includes("사영기하학"));
  assert.ok(next("해석기하학").includes("미분기하학"));
  assert.ok(next("미적분학").includes("미분기하학"));
});
