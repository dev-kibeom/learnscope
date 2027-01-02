import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { library } from "../src/core/library.ts";
import { calculate, identity, rotation } from "../src/core/matrix.ts";
import { create } from "../src/core/qLearning.ts";
import {
  type Book,
  type Change,
  changes,
  gridAnswerKey,
  mergeGridIntro,
  writer,
} from "../src/core/records.ts";
import { openRecords } from "../src/main/records.ts";
import { files } from "./content.ts";

// main 2ed25dc의 create와 advanceGrid로 → → ↑ ↑ 중 8단계, 종료, 평가 시작을 저장.
import oldGrid from "./fixtures/grid-risk-main.json" with { type: "json" };

const run = calculate({ p: [1, 1], S: identity, R: rotation(90), sequence: "RS" }, "baseline");
const exp = { run, time: 750, selected: "항 1", a: run, independent: 510, split: true };
const position = { mode: "자유 실험", block: "intro", exp };
const session = {
  ...position,
  notes: { intro: "처음" },
  marks: { intro: position },
  answers: { q: 1 },
  done: ["intro"],
  saved: exp,
};
const book: Book = { last: "linear", sessions: { linear: session } };
function edit(note: string, time: number): Book {
  return {
    ...book,
    sessions: { linear: { ...session, notes: { intro: note }, exp: { ...exp, time } } },
  };
}

test("연속 메모와 탐색을 합치고 저장 중 변경은 완료 순서대로 반영한다", async () => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requests: Change[][] = [];
  const q = writer(
    book,
    async (batch) => {
      requests.push(batch);
      await pending;
    },
    () => {},
  );
  q.stage(edit("가", 751), false);
  q.stage(edit("가나", 752), false);
  const first = q.flush();
  q.stage(edit("가나다", 800), false);
  q.stage(edit("최신", 900), false);
  assert.equal(requests.length, 1);
  assert.ok(q.dirty);
  release();
  assert.equal(await first, true);
  assert.deepEqual(
    requests.map((r) => r.map((c) => c.value)),
    [
      ["가나", 752],
      ["최신", 900],
    ],
  );
  assert.equal(q.dirty, false);
  const moving = edit("최신", 901);
  q.stage(moving, true);
  assert.equal(requests.length, 2);
  await q.flush();
  assert.deepEqual(requests[2], [{ path: ["linear", "exp", "time"], value: 901 }]);
});
test("저장 오류를 알리고 수정된 최신 값으로 재시도한다", async () => {
  const requests: Change[][] = [];
  let error: string | undefined;
  const q = writer(
    book,
    async (batch) => {
      requests.push(batch);
      if (requests.length === 1) throw Error("쓰기 실패");
    },
    (status) => {
      error = status.error;
    },
  );
  q.stage(edit("실패", 60), false);
  assert.equal(await q.flush(), false);
  assert.match(error ?? "", /쓰기 실패/);
  assert.ok(q.dirty);
  q.stage(edit("재시도", 90), false);
  assert.equal(await q.flush(), true);
  assert.deepEqual(
    requests[1].map((c) => c.value),
    ["재시도", 90],
  );
  assert.equal(error, undefined);
});
test("구형 notebook을 보존하고 두 연결의 독립 변경, 충돌 및 재시작을 처리한다", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "records-"));
  const file = join(dir, "learning.sqlite");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const original = new DatabaseSync(file);
  original.exec("CREATE TABLE notebook (id INTEGER PRIMARY KEY,body TEXT NOT NULL)");
  original.prepare("INSERT INTO notebook VALUES(1,?)").run(JSON.stringify(book));
  original.close();
  const a = openRecords(file),
    b = openRecords(file);
  assert.deepEqual(a.read().sessions.linear, JSON.parse(JSON.stringify(session)));
  const previous = b.read();
  a.save(changes(book, edit("메모 A", 750)));
  a.save([{ path: ["linear", "openedAt"], value: 100 }]);
  const next = structuredClone(previous);
  next.sessions.linear.openedAt = 200;
  next.sessions.linear.notes.dot = "다른 절";
  delete next.sessions.linear.marks.intro;
  next.sessions.linear.done = [];
  b.save(changes(previous, next));
  const conflict: Change[] = [
    { path: ["linear", "exp", "time"], value: 450 },
    { path: ["linear", "notes", "intro"], value: "메모 B" },
  ];
  assert.throws(() => b.save(conflict), /다른 창/);
  assert.equal(a.read().sessions.linear.exp.time, 750);
  assert.equal(a.read().sessions.linear.notes.intro, "메모 A");
  b.save(conflict, true);
  a.close();
  b.close();
  const reopened = openRecords(file);
  const current = reopened.read();
  assert.equal(current.last, book.last);
  const saved = current.sessions.linear;
  assert.equal(saved.openedAt, 200);
  assert.deepEqual(saved.notes, { intro: "메모 B", dot: "다른 절" });
  assert.deepEqual(saved.done, []);
  assert.deepEqual(saved.marks, {});
  assert.equal(saved.exp.time, 450);
  assert.equal(saved.saved?.time, 750);
  assert.equal(saved.exp.independent, 510);
  assert.equal(saved.exp.run?.events.length, run.events.length);
  reopened.close();
  const check = new DatabaseSync(file);
  assert.equal(
    check.prepare("SELECT body FROM notebook WHERE id=1").get()?.body,
    JSON.stringify(book),
  );
  check.close();
});

for (const [id, target] of [
  ["transition", "interaction"],
  ["state", "interaction"],
  ["return", "cost"],
  ["values", "policy"],
]) {
  test(`${target} 절은 ${id}의 메모와 코드, 진도, 응답, 책갈피를 보존한다`, () => {
    const prior = {
      ...session,
      block: id,
      notes: { [target]: "A", [id]: "B" },
      drafts: { [target]: "x=1", [id]: "y=2" },
      marks: { [id]: { ...position, block: id } },
      done: [id, target, "markov"],
      answers: { [id]: 1 },
    };
    const merged = mergeGridIntro(prior);
    assert.equal(merged.block, target);
    assert.match(merged.notes[target], /^A\n\n.+\nB$/);
    assert.match(merged.drafts?.[target] ?? "", /x=1[\s\S]*y=2/);
    assert.deepEqual(merged.done, [target, "markov"]);
    assert.equal(merged.marks[target].block, target);
    assert.deepEqual(merged.answers, { [id]: 1 });
    assert.deepEqual(mergeGridIntro(merged), merged);
    assert.equal(prior.notes[id], "B");
  });
}

test("용어 완료와 해제는 절 진도와 별개의 항목으로 저장한다", () => {
  const learned: Book = {
    sessions: { linear: { ...session, learnedTerms: ["보상", "보상 함수"] } },
    last: book.last,
  };
  const remaining: Book = {
    sessions: { linear: { ...session, learnedTerms: ["보상 함수"] } },
    last: book.last,
  };
  assert.deepEqual(changes(book, learned), [
    { path: ["linear", "learnedTerms", "보상"], value: true },
    { path: ["linear", "learnedTerms", "보상 함수"], value: true },
  ]);
  assert.deepEqual(changes(learned, remaining), [
    { path: ["linear", "learnedTerms", "보상"], value: undefined },
  ]);
});

test("위험 종료와 진행 중인 계산, 평가, A를 실행별로 구분하고 새 실행은 유지한다", () => {
  assert.equal(oldGrid.ended.event.terminal, true);
  assert.equal(oldGrid.ended.history.length, 1);
  assert.equal(oldGrid.middle.phase, 8);
  assert.equal(oldGrid.middle.event.delta, -10);
  const current = create();
  const previous = JSON.parse(
    JSON.stringify({
      ...session,
      exp: {
        time: 0,
        selected: "",
        grid: oldGrid.middle,
        evaluation: oldGrid.evaluation,
        baseline: current,
      },
      saved: { time: 0, selected: "", grid: oldGrid.ended },
      marks: {
        intro: {
          ...position,
          exp: { time: 0, selected: "", grid: current, baseline: oldGrid.ended },
        },
      },
    }),
  );
  const next = mergeGridIntro(previous);
  assert.equal(next.gridReset, true);
  assert.deepEqual(next.exp, { time: 0, selected: "", baseline: previous.exp.baseline });
  assert.equal(next.saved, undefined);
  assert.deepEqual(next.marks.intro.exp, {
    time: 0,
    selected: "",
    grid: previous.marks.intro.exp.grid,
  });
  assert.equal(previous.exp.grid.event.terminal, true);
  const clean = {
    ...next,
    gridReset: undefined,
    exp: { ...next.exp, grid: current, evaluation: create(current.w, current.p, current, true) },
  };
  assert.deepEqual(mergeGridIntro(clean), clean);
});

test("여러 절을 통합한 SQLite 기록은 다시 열어도 중복되거나 덮이지 않는다", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "records-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "learning.sqlite");
  const blocks = ["interaction", "transition", "state"];
  const grid = {
    ...session,
    block: "state",
    done: [...blocks, "table"],
    learnedTerms: ["보상"],
    notes: { interaction: "A", transition: "B", state: "C" },
    drafts: { interaction: "x=1", transition: "y=2", state: "z=3", return: "" },
    answers: { interaction: 0, transition: 1, state: 2, table: 1, update: 2 },
    marks: Object.fromEntries(
      blocks.map((block, time) => [
        block,
        { block, mode: "개념 학습", exp: { time, selected: block } },
      ]),
    ),
    exp: { time: 0, selected: "" },
    saved: undefined,
  };
  const db = openRecords(file);
  db.save(changes({ sessions: {} }, { last: "grid", sessions: { linear: session, grid } }));
  const before = db.read();
  const merged = mergeGridIntro(before.sessions.grid);
  assert.equal(merged.block, "interaction");
  assert.deepEqual(merged.done, ["interaction", "table"]);
  assert.deepEqual(merged.learnedTerms, ["보상"]);
  assert.deepEqual({ ...merged.answers }, grid.answers);
  assert.equal(merged.answers[gridAnswerKey("interaction")], undefined);
  assert.equal(merged.answers[gridAnswerKey("update")], undefined);
  assert.equal(merged.answers[gridAnswerKey("table")], 1);
  assert.equal(merged.drafts?.cost, "");
  assert.match(merged.drafts?.interaction ?? "", /^x=1[\s\S]*y=2[\s\S]*z=3$/);
  assert.match(merged.notes.interaction, /^A[\s\S]*B[\s\S]*C$/);
  for (const block of blocks) {
    assert.equal(merged.marks[block].block, "interaction");
    assert.equal(merged.marks[block].exp.selected, block);
  }
  db.save(changes(before, { ...before, sessions: { ...before.sessions, grid: merged } }));
  db.close();
  const reopened = openRecords(file);
  const after = reopened.read();
  reopened.close();
  assert.equal(after.last, "grid");
  assert.deepEqual(after.sessions.linear, before.sessions.linear);
  assert.deepEqual(after.sessions.grid, JSON.parse(JSON.stringify(merged)));
  assert.deepEqual(
    changes(after, {
      ...after,
      sessions: { ...after.sessions, grid: mergeGridIntro(after.sessions.grid) },
    }),
    [],
  );
});

test("과정 분할과 챕터 이동은 지정한 기존 SQLite 세션과 저장 실행을 그대로 연다", () => {
  const key = "linear/basics/order/plane.compose@7";
  const saved = { ...session, openedAt: 123, learnedTerms: ["벡터"], drafts: { intro: "x = 1" } };
  const db = openRecords(":memory:");
  try {
    db.read();
    db.save(changes({ sessions: {} }, { last: key, sessions: { [key]: saved } }));
    const before = db.read();
    const { routes, errors } = library({
      ...files,
      "catalog.yaml": `format: 2
courses:
  revised:
    title: 새 과정
    subject: imaging
    paths:
      moved:
        goal: 재배치
        entries:
          - {id: moved, unit: plane.compose@7, record: ${key}, goal: 이어가기}
          - {id: review, unit: plane.compose@7, goal: 다시 보기}
`,
    });
    assert.deepEqual(errors, []);
    const loaded = db.read();
    assert.equal(loaded.last, routes[0].id);
    assert.deepEqual(loaded.sessions[routes[0].id], before.sessions[key]);
    assert.equal(loaded.sessions[routes[1].id], undefined);
  } finally {
    db.close();
  }
});
