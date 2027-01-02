import assert from "node:assert/strict";
import test from "node:test";
import katex from "katex";
import { parse, stringify } from "yaml";
import { layout } from "../src/core/atlasLayout.ts";
import { readKnowledge } from "../src/core/knowledge.ts";
import { knowledgeSearch } from "../src/core/knowledgeSearch.ts";
import { library } from "../src/core/library.ts";
import { navigation } from "../src/core/navigation.ts";
import { files } from "./content.ts";

test("실제 자료의 선수·응용·분기와 합류는 대표 사건의 선후와 독립적이다", () => {
  const { knowledge: k, routes, errors } = library(files);
  assert.deepEqual(errors, []);
  for (const route of routes) assert.deepEqual(route.lesson.errors, [], route.id);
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
  k: {name: 공유, kind: concept, parents: [mid, b], since: -4000, representative: next}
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
  const map = layout(k, "세부 지식");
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

test("공개된 분류는 소속마다 과목과 대표 항목을 찾을 수 있고 각 과목에는 소개가 있다", () => {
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
      new Set(layout(k, "전체 과목", scope).timeline.map((n) => n.id)),
      new Set(subjects.map(([k]) => k)),
    );
    assert.deepEqual(
      new Set(layout(k, "세부 지식", scope).timeline.map((n) => n.id)),
      new Set(Object.keys(k.nodes).filter((key) => k.nodes[key].fields.includes(id))),
    );
  }
  for (const [id, n] of Object.entries(k.nodes)) {
    if (n.kind !== "subject") continue;
    assert.ok(n.english && n.summary && n.nature && n.fields.length, id);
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
  shared: {name: 공유, kind: subject, fields: [one,two], representative: era, prerequisite: [next], foundation: [next]}
  next: {name: 다음, kind: subject, fields: [two]}
events:
  unknown: {text: 시기 미상, knowledge: [shared,next], sources: [https://example.org]}
  earlier: {year: 1700, text: 선행 사례, knowledge: [shared,next], sources: [https://example.org]}
  era: {approximate: true, year: 1800, endYear: 1805, text: 여러 해, knowledge: [shared], sources: [https://example.org]}
`,
    },
    errors,
  );
  assert.deepEqual(errors, []);
  assert.equal(k.years.next, undefined);
  assert.equal(k.dates.shared, "1800년 – 1805년경");
  assert.ok(k.fields.two.featured.includes("shared"));
  assert.deepEqual(
    new Set(k.adjacent.shared.map((l) => l.kind)),
    new Set(["foundation", "prerequisite"]),
  );
  assert.deepEqual(
    layout(k, "전체 과목").edges.map((l) => l.from),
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

test("참고 자료는 역사에 들어가지 않고 지식에 연결된 사건만 대표로 선택할 수 있다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/sample.yaml": `
nodes:
  a: {name: 이름, kind: topic, representative: guide, aliases: [ABC], keywords: [aBc]}
  b: {name: 다른 지식, kind: topic, representative: fact}
references:
  guide: {text: 강의 자료, knowledge: [a,absent], sources: [https://example.org]}
events:
  fact: {text: 연구, knowledge: [a], sources: [https://example.org], approximate: true}
`,
    },
    errors,
  );
  assert.equal(k.reading.a[0].id, "guide");
  assert.ok(!k.history.a.some((e) => e.id === "guide"));
  assert.equal(k.years.a, undefined);
  for (const msg of [
    "명칭·별칭·검색어 중복",
    "대표 사건 guide",
    "대표 사건 fact",
    "참고 자료 지식 없음",
    "사건 기간",
  ])
    assert.ok(
      errors.some((e) => e.includes(msg)),
      msg,
    );
});
test("동일 검색어를 공식 명칭, 약어, 부분 명칭, 검색어, 설명 순서로 찾고 동음어를 보존한다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/sample.yaml": `
nodes:
  context: {name: 설명, kind: subject, summary: 로봇}
  keyword: {name: 검색어, kind: subject, keywords: [로봇]}
  part: {name: 로봇 팔, kind: subject}
  alias: {name: 별칭, kind: topic, aliases: [로봇]}
  first: {name: 로봇, kind: concept}
  second: {name: 로봇, kind: topic}
`,
    },
    errors,
  );
  assert.deepEqual(errors, []);
  const ids = knowledgeSearch(k)("로 봇").map(([id]) => id);
  for (const [a, b] of [
    ["first", "alias"],
    ["second", "alias"],
    ["alias", "part"],
    ["part", "keyword"],
    ["keyword", "context"],
  ])
    assert.ok(ids.includes(a) && ids.indexOf(a) < ids.indexOf(b));
});
test("별칭과 하위 주제, 검색어의 의미를 구분한다", () => {
  const k = readKnowledge(files, []);
  const search = knowledgeSearch(k);
  for (const [q, id] of [
    ["생산 관리", "production"],
    ["언어 모델 학습 및 평가", "llm"],
  ]) {
    assert.ok(k.nodes[id].keywords.includes(q));
    assert.ok(search(q).some(([key]) => key === id));
  }
  assert.equal(search("GPIO")[0][0], "io.gpio");
  const ids = search("임피던스 제어").map(([key]) => key);
  assert.equal(ids[0], "impedance");
  assert.ok(ids.includes("robot-control"));
  assert.equal(search("lLm")[0][0], "llm");
  assert.equal(search("impedance control")[0][0], "impedance");
});

test("참고 자료만 있어도 탐색하며 사건의 시기를 추측하지 않는다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/source.yaml": `
nodes:
  only: {kind: subject, name: 과목}
references:
  guide: {text: 제조 입문 강의, knowledge: [only], sources: [https://example.org]}
`,
    },
    errors,
  );
  assert.deepEqual(errors, []);
  assert.equal(k.dates.only, "연대 미상");
  assert.equal(knowledgeSearch(k)("제조")[0][0], "only");
  assert.ok(layout(k, "전체 과목").timeline.some((item) => item.id === "only"));
});
test("참고 자료에 사건 날짜를 부여할 수 없다", () => {
  const errors: string[] = [];
  readKnowledge(
    {
      "knowledge/source.yaml": `
nodes:
  only: {kind: subject, name: 과목}
references:
  guide: {year: 2000, text: 강의, knowledge: [only], sources: [https://example.org]}
`,
    },
    errors,
  );
  assert.match(errors.join(), /year/);
});

test("소속 분야마다 세부 분류를 탐색하고 전체 지도에는 공유 항목을 한 번만 표시한다", () => {
  const k = readKnowledge(files, []);
  for (const [id, n] of Object.entries(k.nodes)) {
    for (const field of n.fields) assert.ok(k.subfieldsOf(id, field).length, `${field}/${id}`);
  }
  for (const level of ["전체 과목", "세부 지식"] as const) {
    const all = layout(k, level).timeline.map((n) => n.id);
    assert.equal(new Set(all).size, all.length);
    for (const [field, f] of Object.entries(k.fields)) {
      const scope = new Set([field]);
      for (const key of Object.keys(f.subfields)) {
        const selected = layout(k, level, scope, key);
        const expected = Object.entries(k.nodes)
          .filter(
            ([id, n]) =>
              (level === "세부 지식" || n.kind === "subject") &&
              k.subfieldsOf(id, field).includes(key),
          )
          .map(([id]) => id);
        assert.deepEqual(new Set(selected.timeline.map((n) => n.id)), new Set(expected));
        assert.ok(
          selected.edges.every((e) => expected.includes(e.from) && expected.includes(e.to)),
        );
      }
    }
  }
});
test("다중 상위 분류의 세부 분야를 이어받되 소속 밖 참조와 중복을 검출한다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/sample.yaml": `
fields:
  one:
    name: 분야
    subfields:
      a: {name: 첫, members: [x,x]}
      b: {name: 둘, members: [y,absent]}
      c: {name: 둘, members: [other]}
  two: {name: 다른 분야}
nodes:
  x: {name: X, kind: subject, fields: [one]}
  y: {name: Y, kind: subject, fields: [one]}
  mid: {name: M, kind: topic, fields: [one], parents: [x,y]}
  concept: {name: C, kind: concept, fields: [one], parents: [mid]}
  other: {name: O, kind: topic, fields: [two], parents: [mid]}
`,
    },
    errors,
  );
  assert.deepEqual(new Set(k.subfieldsOf("concept", "one")), new Set(["a", "b"]));
  assert.deepEqual(k.subfieldsOf("other", "one"), []);
  assert.ok(knowledgeSearch(k)("첫").some(([id]) => id === "concept"));
  for (const msg of [
    "세부 분야 소속 중복",
    "세부 분야 이름 중복",
    "소속 오류 other",
    "소속 오류 absent",
  ])
    assert.ok(
      errors.some((e) => e.includes(msg)),
      msg,
    );
});

test("절의 지식 역할과 단원 밖 자료는 분류나 경로 없이도 역조회한다", () => {
  const independent = {
    format: 1,
    id: "review",
    edition: 1,
    title: "한 단계 가치",
    goal: "복습",
    blocks: [{ id: "intro", text: "한 단계", knowledge: { "rl.bellman": "review" } }],
  };
  const { routes, knowledge, errors } = library({
    ...files,
    "review/unit.yaml": stringify(independent),
  });
  assert.deepEqual(errors, []);
  const { choices } = navigation(knowledge, routes);
  for (const key of ["agent", "environment", "state", "action", "reward"]) {
    assert.ok(
      choices(`rl.${key}`).targets.some((t) => t.block === "interaction" && t.role === "teach"),
    );
  }
  assert.deepEqual(
    choices("rl.bellman").targets.map((t) => [t.role, t.block]),
    [
      ["teach", "expectation"],
      ["teach", "bellman"],
      ["review", "intro"],
      ["apply", "iteration"],
      ["apply", "wave"],
      ["reference", "update"],
    ],
  );
  assert.ok(
    choices("math.vector").targets.some((t) => t.role === "prerequisite" && t.block === "imaging"),
  );
  assert.equal(choices("rl.bellman").targets[2].route.id, "review@1");
});

test("융합 과정은 각 과목에서 같은 방문으로 열리고 과정마다 챕터를 센다", () => {
  const catalog = parse(files["catalog.yaml"]);
  const { linear, learning } = catalog.courses;
  catalog.courses.mix = {
    title: "두 가지 모델",
    subject: "learning",
    also: ["linear"],
    prerequisites: ["math.dot"],
    paths: { ...linear.paths, ...learning.paths },
  };
  const { routes, errors, knowledge } = library({ ...files, "catalog.yaml": stringify(catalog) });
  assert.deepEqual(errors, []);
  const nav = navigation(knowledge, routes);
  const mix = routes.filter((r) => r.course?.id === "mix");
  assert.deepEqual(
    mix.map((r) => r.chapter.slice(0, 2)),
    ["01", "02"],
  );
  for (const id of ["linear", "learning"])
    assert.deepEqual(
      nav.choices(id).paths.filter((r) => r.course?.id === "mix"),
      mix,
    );
  assert.equal(mix[0].lesson, routes[0].lesson);
  assert.notEqual(mix[0].id, routes[0].id);
});

test("다른 판본과의 기록 혼용, 중복 키, 존재하지 않는 선수·절 지식을 진단한다", () => {
  const catalog = parse(files["catalog.yaml"]);
  const course = catalog.courses.linear;
  course.prerequisites = ["unknown"];
  const entries = course.paths.basics.entries;
  entries.push(
    { ...entries[0], id: "again", record: "linear/basics/order/plane.compose@7" },
    { ...entries[0], id: "older", record: "linear/basics/order/plane.compose@6" },
  );
  const { routes, errors } = library({
    ...files,
    "catalog.yaml": stringify(catalog),
    "grid/unit.yaml": files["grid/unit.yaml"].replace("rl.agent: teach", "missing: teach"),
  });
  for (const msg of ["중복 기록 키", "기록 키와 단원 불일치", "선수 지식 없음"])
    assert.ok(errors.some((e) => e.includes(msg)));
  assert.ok(routes.find((r) => r.lesson.grid)?.lesson.errors.includes("개념 없음 missing"));
});

test("공개 지식에서 과목·설명·근거를 확인하고 상세 수식을 모두 렌더링한다", () => {
  const k = readKnowledge(files, []);
  for (const [id, n] of Object.entries(k.nodes)) {
    assert.ok(n.summary && n.fields.length, id);
    assert.ok(k.subjectsOf(id).length, id);
    assert.ok(k.history[id].length || k.reading[id].length, id);
    if (n.kind === "subject") assert.ok(k.children[id].length, id);
    const text = n.detail ?? "";
    const plain = text.replace(/\$([^$\n]+)\$/g, (_, tex: string) => {
      assert.doesNotThrow(() => katex.renderToString(tex), id);
      return "";
    });
    assert.ok(!plain.includes("$"), id);
  }
});

test("공유 수학과 학습 알고리즘은 실제 설명과 활용 절로 연결된다", () => {
  const { knowledge: k, routes } = library(files);
  const search = knowledgeSearch(k);
  const { choices } = navigation(k, routes);
  for (const [q, id] of [
    ["SVD", "math.svd"],
    ["기대값", "prob.mean"],
    ["PDE", "de.pde"],
    ["SARSA", "rl.sarsa"],
  ]) {
    assert.equal(search(q)[0][0], id);
  }
  for (const [id, block, role] of [
    ["math.span", "span", "teach"],
    ["math.projection", "projection", "teach"],
    ["math.matvec", "robot", "apply"],
    ["rl.error", "td", "teach"],
    ["rl.discount", "zero", "apply"],
    ["rl.sarsa", "control-targets", "review"],
    ["rl.return", "mc", "prerequisite"],
  ])
    assert.ok(
      choices(id).targets.some((t) => t.block === block && t.role === role),
      id,
    );
  assert.deepEqual(new Set(k.subjectsOf("math.ls")), new Set(["linear", "regression"]));
});

test("전체 세부 지도의 카드 위치는 고유하고 관계선은 유효한 좌표를 갖는다", () => {
  const k = readKnowledge(files, []);
  const { timeline, edges } = layout(k, "세부 지식");
  assert.equal(new Set(timeline.map((p) => [p.x, p.y].join())).size, Object.keys(k.nodes).length);
  for (const e of edges) assert.doesNotMatch(e.path, /NaN|Infinity|undefined/);
});

test("발전 흐름은 시기와 선수 순서에서 독립적이고 상호 응용도 보존한다", () => {
  const errors: string[] = [];
  const k = readKnowledge(
    {
      "knowledge/flow.yaml": `
nodes:
  a: {name: A, kind: subject, foundation: [b], since: 2000}
  b: {name: B, kind: topic, development: [c], since: 1900}
  c: {name: C, kind: subject, application: [a], prerequisite: [a]}
  d: {name: D, kind: concept, parents: [c]}
  e: {name: E, kind: topic, application: [f]}
  f: {name: F, kind: topic, application: [e]}
`,
    },
    errors,
  );
  assert.deepEqual(errors, []);
  const { timeline, edges } = layout(k, "세부 지식");
  const x = Object.fromEntries(timeline.map((p) => [p.id, p.x]));
  assert.ok(x.a < x.b && x.b < x.c);
  assert.equal(x.c, x.d);
  assert.equal(x.e, x.f);
  assert.equal(edges.length, 5);
  const subjects = layout(k, "전체 과목");
  assert.deepEqual(
    subjects.stages.map((s) => s.stage),
    [0, 2],
  );
  assert.equal(k.dates.c, "연대 미상");
});

test("전체 지도에서 기반과 응용의 방향을 보존하고 두 갈래의 지식이 합류한다", () => {
  const k = readKnowledge(files, []);
  const { timeline } = layout(k, "세부 지식");
  const x = Object.fromEntries(timeline.map((p) => [p.id, p.x]));
  for (const path of [
    ["math.matrix", "rot.matrix", "rob.se3", "rob.fk", "rob.jacobian"],
    ["rl.mdp", "rl.bellman", "rl.error", "rl.q", "dqn"],
    ["neural", "deep-learning", "dqn"],
    ["rl.mc", "rl.evaluation"],
    ["td", "rl.evaluation"],
    ["dds", "ros2", "rob.nav2"],
    ["math.svd", "prog.numpy"],
  ])
    for (const [i, id] of path.entries()) if (i) assert.ok(x[path[i - 1]] < x[id], id);
});
