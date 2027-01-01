import assert from "node:assert/strict";
import test from "node:test";
import { parse, stringify } from "yaml";
import { layout } from "../src/core/atlasLayout.ts";
import { dateLabel, readKnowledge } from "../src/core/knowledge.ts";
import { library } from "../src/core/library.ts";
import { navigation } from "../src/core/navigation.ts";
import { files } from "./content.ts";

test("실제 자료의 선수·응용·분기와 합류는 대표 사건의 선후와 독립적이다", () => {
  const { knowledge: k, routes, errors } = library(files);
  assert.deepEqual(errors, []);
  for (const route of routes) assert.deepEqual(route.lesson.errors, [], route.id);
  assert.equal(dateLabel(k.years.geometry), "기원전 300년경");
  assert.equal(k.years.learning, 1989);
  assert.ok(Number(k.years.camera) > Number(k.years.vision3d));
  assert.ok(k.nodes.camera.prerequisite.includes("vision3d"));
  assert.ok(k.nodes.learning.application.includes("intelligence"));
  const before = k.adjacent.slam
    .filter((l) => l.to === "slam" && l.kind === "prerequisite")
    .map((l) => l.from);
  for (const id of ["linear", "probability", "vision3d"]) assert.ok(before.includes(id));
  for (const id of ["analytic", "projective", "non-euclidean"])
    assert.ok(k.nodes.geometry.foundation.includes(id));
  assert.ok(!k.nodes.analytic.foundation.includes("projective"));
  for (const id of ["analytic", "calculus"])
    assert.ok(k.nodes[id].foundation.includes("differential"));
  const nav = navigation(k, routes);
  assert.ok(nav.choices("linear").shared.has("imaging"));
  assert.ok(nav.choices("td").targets.some((t) => t.block === "td"));
});

test("이름과 분류를 바꾸거나 같은 자료로 챕터를 늘려도 기존 기록 키와 모든 진입점이 유지된다", () => {
  const math = parse(files["knowledge/algebra.yaml"]);
  math.nodes.linear.name = "새 이름";
  math.nodes.linear.fields = ["vision", "algebra"];
  const catalog = parse(files["catalog.yaml"]);
  const paths = catalog.courses.linear.paths;
  paths.more = {
    goal: "복습",
    entries: [{ id: "again", goal: "내적", unit: "plane.compose@7", start: "dot" }],
  };
  const { knowledge, routes, errors } = library({
    ...files,
    "catalog.yaml": stringify(catalog),
    "knowledge/algebra.yaml": stringify(math),
  });
  assert.deepEqual(errors, []);
  const nav = navigation(knowledge, routes);
  const chapters = nav.chapters.get("linear");
  assert.equal(chapters?.[0].id, "linear/basics/order/plane.compose@7");
  assert.equal(chapters?.[0].field, "컴퓨터 비전");
  assert.equal(chapters?.[1].chapter, "02. 복습");
  assert.equal(chapters?.[1].subject, "새 이름");
  const { targets, paths: choices } = nav.choices("math.dot");
  const ids = new Set(targets.filter((t) => t.block === "dot").map((t) => t.route.id));
  for (const id of [
    "linear/basics/order/plane.compose@7",
    "linear/more/again/plane.compose@7",
    "imaging/logo/vertex/plane.compose@7",
  ]) {
    assert.ok(ids.has(id));
    assert.ok(choices.some((r) => r.id === id));
  }
});

test("같은 이름, 다중 분류, 여러 사건, 자료 없는 독립 항목과 먼 미래도 탐색한다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/new.yaml": `
fields:
  new: {name: 새 분야}
nodes:
  a: {name: A, kind: subject, fields: [new], application: [b]}
  b: {name: B, kind: subject, fields: [new], application: [a]}
  mid: {name: 중간, kind: topic, parents: [a]}
  k: {name: 공유, kind: concept, parents: [mid, b], since: -4000}
  other: {name: 공유, kind: topic}
events:
  first: {year: 3000, text: 등장, knowledge: [k, a], sources: [https://example.org/first]}
  next: {year: 3100, text: 발전, knowledge: [k], sources: [https://example.org/next]}
`,
    },
    errors,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(new Set(k.subjectsOf("k")), new Set(["a", "b"]));
  assert.equal(k.years.k, -4000);
  assert.equal(k.history.k[0].id, k.history.a[0].id);
  assert.equal(k.history.k[1].id, "next");
  const map = layout(k, "세부 포함");
  assert.deepEqual(new Set(map.timeline.map((n) => n.id)), new Set(Object.keys(k.nodes)));
  assert.ok(map.edges.every((e) => e.from !== "k" && e.to !== "k"));
  assert.deepEqual(navigation(k, []).choices("other").paths, []);
});

test("파일 간 중복과 잘못된 참조, 자기 관계, 대칭 중복, 금지된 순환을 보고한다", () => {
  for (const kind of ["prerequisite", "parents", "development", "related"]) {
    const errors: string[] = [];
    readKnowledge(
      {
        "knowledge/a.yaml": `
nodes:
  a: {name: A, kind: topic, ${kind}: [b], fields: [missing]}
  b: {name: B, kind: topic, ${kind}: [a], foundation: [b, lost]}
events:
  fact: {year: 2000, text: 사례, knowledge: [unknown], sources: [https://example.org]}
`,
        "knowledge/b.yaml": "nodes: {a: {name: C, kind: topic}}",
      },
      errors,
    );
    for (const expected of [
      "중복 ID a",
      "분야 없음 missing",
      "자기 관계",
      "지식 없음 lost",
      "사건 지식 없음 unknown",
      kind === "related" ? "중복 관계" : `${kind} 순환`,
    ])
      assert.ok(
        errors.some((e) => e.includes(expected)),
        errors.join(),
      );
  }
});
test("경로 오류가 다른 과목이나 독립 자료의 해석을 막지 않는다", () => {
  const catalog = parse(files["catalog.yaml"]);
  const entries = catalog.courses.linear.paths.basics.entries;
  entries.push(
    { ...entries[0] },
    { ...entries[0], id: "bad", start: "absent" },
    { ...entries[0], id: "lost", unit: "lost@1" },
  );
  catalog.courses.learning.subject = "unknown";
  const { routes, errors } = library({ ...files, "catalog.yaml": stringify(catalog) });
  for (const message of ["중복 경로 항목", "시작 위치 없음", "단원 없음", "과목 없음"])
    assert.ok(errors.some((e) => e.includes(message)));
  assert.equal(new Set(routes.map((r) => r.id)).size, routes.length);
  assert.ok(routes.some((r) => r.subjectId === "imaging"));
});

test("다른 판본을 보존한 경로와 새 과정에서 같은 개념에 다른 콘텐츠를 연결한다", () => {
  const catalog = parse(files["catalog.yaml"]);
  const entries = catalog.courses.linear.paths.basics.entries;
  entries.push({ ...entries[0], unit: "plane.compose@6", archived: true });
  const unit = {
    format: 1,
    id: "plane.compose",
    edition: 6,
    title: "이전 자료",
    goal: "복습",
    concepts: ["math.dot"],
    blocks: [{ id: "old", text: "이전 설명" }],
  };
  const extra = {
    format: 2,
    courses: {
      short: {
        subject: "linear",
        paths: {
          review: { goal: "복습", entries: [{ id: "short", unit: "review@1", goal: "내적" }] },
        },
      },
    },
  };
  const { routes, errors, knowledge } = library({
    ...files,
    "catalog.yaml": stringify(catalog),
    "old/unit.yaml": stringify(unit),
    "courses/short.yaml": stringify(extra),
    "review/unit.yaml": stringify({ ...unit, id: "review", edition: 1 }),
  });
  assert.deepEqual(errors, []);
  assert.ok(routes.some((r) => r.id === "linear/basics/order/plane.compose@6" && r.archived));
  const { targets } = navigation(
    knowledge,
    routes.filter((r) => !r.archived),
  ).choices("math.dot");
  assert.ok(targets.some((t) => t.route.lesson.key === "review@1" && !t.block));
  assert.ok(targets.some((t) => t.route.lesson.key === "plane.compose@7" && t.block === "dot"));
});

test("단원 오류를 표시하면서 유효한 본문과 지식은 남긴다", () => {
  const unit = {
    format: 1,
    id: "lesson",
    edition: 1,
    title: "설명",
    goal: "읽기",
    concepts: ["absent", "absent"],
    blocks: [
      { id: "first", text: "본문\n\n![예시](grid:missing)", question: "고르기", choices: ["예"] },
      { id: "first", text: "다른 설명" },
    ],
  };
  const { routes, errors } = library({
    "one/unit.yaml": stringify(unit),
    "two/unit.yaml": stringify({ ...unit, format: 9 }),
    "knowledge/test.yaml": "nodes: {x: {kind: topic, name: 독립}}",
  });
  assert.match(errors.join(), /two\/unit.yaml/);
  const lesson = routes[0].lesson;
  for (const message of [
    "개념 없음 absent",
    "중복 지식 참조",
    "중복 블록",
    "그림 없음",
    "정답 누락",
  ])
    assert.ok(lesson.errors.some((e) => e.includes(message)));
  assert.match(lesson.blocks[0].text ?? "", /^본문/);
});

test("공개된 분류는 소속마다 과목과 대표 항목을 찾을 수 있고 각 과목에는 출처가 있는 사건과 소개가 있다", () => {
  const k = readKnowledge(files, []);
  for (const [area, a] of Object.entries(k.areas)) {
    assert.ok(a.summary && Object.values(k.fields).some((f) => f.areas.includes(area)), area);
  }
  for (const [id, f] of Object.entries(k.fields)) {
    assert.ok(f.areas.length && f.english && f.summary && f.featured.length, id);
    const scope = new Set([id]);
    const subjects = Object.entries(k.nodes).filter(
      ([, n]) => n.kind === "subject" && n.fields.includes(id),
    );
    assert.deepEqual(
      new Set(layout(k, "과목", scope).timeline.map((n) => n.id)),
      new Set(subjects.map(([k]) => k)),
    );
    assert.deepEqual(
      new Set(layout(k, "대표 과목", scope).timeline.map((n) => n.id)),
      new Set(f.featured),
    );
  }
  for (const [id, n] of Object.entries(k.nodes)) {
    if (n.kind !== "subject") continue;
    assert.ok(
      n.english &&
        n.summary &&
        n.nature &&
        n.fields.length &&
        k.history[id].some((e) => e.sources.length),
      id,
    );
  }
  assert.ok(k.nodes.linear.foundation.includes("deep-learning"));
  assert.ok(k.nodes.calculus.prerequisite.includes("ode"));
  assert.ok(k.nodes["rl.q"].development.includes("dqn"));
  assert.ok(k.nodes.optimization.application.includes("planning"));
  assert.ok(k.nodes.rrt.implementation.includes("ompl"));
  assert.ok(k.nodes.dds.foundation.includes("ros2"));
});

test("다중 영역과 대표 소속, 같은 쌍의 여러 의미, 사건 범위와 미상 시기를 보존한다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/sample.yaml": `
areas:
  a: {name: A, english: Area A, summary: 설명}
  b: {name: B, english: Area B, summary: 설명}
fields:
  one: {name: 첫, areas: [a,b]}
  two: {name: 둘, featured: [shared]}
nodes:
  shared: {name: 공유, kind: subject, fields: [one,two], prerequisite: [next], foundation: [next]}
  next: {name: 다음, kind: subject, fields: [two]}
events:
  unknown: {text: 시기 미상, knowledge: [shared,next], sources: [https://example.org]}
  era: {year: 1800, endYear: 1805, text: 여러 해, knowledge: [shared], sources: [https://example.org]}
`,
    },
    errors,
  );
  assert.deepEqual(errors, []);
  assert.equal(k.years.next, undefined);
  assert.equal(dateLabel(k.years.shared, k.history.shared[0].endYear), "1800년 – 1805년");
  assert.equal(layout(k, "대표 과목").lanes[0].field, "two");
  assert.deepEqual(
    new Set(k.adjacent.shared.map((l) => l.kind)),
    new Set(["foundation", "prerequisite"]),
  );
  assert.deepEqual(
    layout(k, "과목").edges.map((l) => l.from),
    ["shared"],
  );
});

test("누락된 영역과 잘못된 대표 소속·구현 대상, 기반 순환, 사건 범위 오류를 구별한다", () => {
  const errors: string[] = [];
  readKnowledge(
    {
      "knowledge/bad.yaml": `
fields:
  f: {name: 분야, areas: [missing], featured: [x,y,y]}
nodes:
  x: {name: X, kind: topic, fields: [f], implementation: [y], foundation: [y]}
  y: {name: Y, kind: subject, foundation: [x]}
events:
  reversed: {year: 1990, endYear: 1980, text: 역전, knowledge: [y], sources: [https://example.org]}
`,
    },
    errors,
  );
  for (const expected of [
    "영역 없음",
    "대표 과목 오류 x",
    "대표 과목 오류 y",
    "중복 분류",
    "구현체 성격",
    "foundation 순환",
    "사건 기간",
  ])
    assert.match(errors.join(), new RegExp(expected));
});
