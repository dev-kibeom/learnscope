import type { Experiment, Position } from "./session.ts";

export type Session = Position & {
  done: string[];
  learnedTerms?: string[];
  drafts?: Record<string, string>;
  notes: Record<string, string>;
  marks: Record<string, Position>;
  answers: Record<string, number>;
  saved?: Experiment;
};
export type Book = { last?: string; sessions: Record<string, Session> };
export type Change = { path: string[]; value: unknown };

// 같은 참조의 실행 기록과 다른 경로의 세션은 다시 보내지 않는다.
export function changes(before: Book, after: Book) {
  const result: Change[] = [];
  if (before.last !== after.last) result.push({ path: ["last"], value: after.last });
  for (const [id, s] of Object.entries(after.sessions)) {
    const old = before.sessions[id];
    if (s === old) continue;
    for (const key of ["block", "mode", "saved"] as const) {
      if (old?.[key] !== s[key]) result.push({ path: [id, key], value: s[key] });
    }
    for (const key of ["drafts", "notes", "answers", "marks", "exp"] as const) {
      if (old?.[key] === s[key]) continue;
      const a: Record<string, unknown> = old?.[key] ?? {};
      const b: Record<string, unknown> = s[key] ?? {};
      for (const item of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (a[item] !== b[item]) result.push({ path: [id, key, item], value: b[item] });
      }
    }
    for (const key of ["done", "learnedTerms"] as const) {
      if (old?.[key] === s[key]) continue;
      const a = new Set(old?.[key]);
      const b = new Set(s[key]);
      for (const item of new Set([...a, ...b])) {
        if (a.has(item) !== b.has(item))
          result.push({ path: [id, key, item], value: b.has(item) ? true : undefined });
      }
    }
  }
  return result;
}

export function assemble(rows: Change[], book: Book = { sessions: Object.create(null) }): Book {
  for (const {
    path: [id, field, key],
    value,
  } of rows) {
    if (!field) {
      book.last = value as string;
      continue;
    }
    book.sessions[id] ??= {
      block: "",
      mode: "",
      notes: {},
      marks: {},
      answers: {},
      done: [],
      exp: { time: 0, selected: "" },
    };
    const session = book.sessions[id];
    if (field === "done" || field === "learnedTerms") {
      session[field] ??= [];
      const items = session[field];
      if (!items.includes(key)) items.push(key);
    } else if (key !== undefined) {
      if (field === "drafts") session.drafts ??= {};
      const group = session[field as "notes" | "marks" | "answers" | "exp"];
      Object.defineProperty(group, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
      });
    } else Object.assign(session, { [field]: value });
  }
  return book;
}

export type SaveStatus = { pending: boolean; error?: string };
export function writer(
  initial: Book,
  save: (items: Change[], overwrite: boolean) => Promise<void>,
  notify: (status: SaveStatus) => void,
) {
  let saved = initial,
    latest = initial;
  let queued = initial;
  let active: Promise<boolean> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let error: string | undefined;
  async function drain(overwrite: boolean) {
    try {
      while (queued !== saved) {
        const snapshot = queued;
        const batch = changes(saved, snapshot);
        if (batch.length) await save(batch, overwrite);
        overwrite = false;
        saved = snapshot;
      }
      return true;
    } catch (e) {
      error = String(e);
      return false;
    }
  }
  function commit(snapshot: Book, overwrite = false) {
    clearTimeout(timer);
    queued = snapshot;
    if (active) return active;
    error = undefined;
    active = drain(overwrite).finally(() => {
      active = undefined;
      notify({ pending: saved !== latest, error });
    });
    return active;
  }
  function stage(book: Book, playing: boolean) {
    const id = book.last;
    const immediate =
      id !== latest.last || (id && book.sessions[id]?.saved !== latest.sessions[id]?.saved);
    const session = id ? book.sessions[id] : undefined;
    const prior = id ? latest.sessions[id] : undefined;
    latest = book;
    if (error || saved === latest) return;
    // 재생 프레임은 현재 위치만 갱신하고 저장 요청을 만들지 않는다.
    if (
      playing &&
      session?.notes === prior?.notes &&
      session?.marks === prior?.marks &&
      session?.answers === prior?.answers &&
      session?.done === prior?.done
    )
      return;
    queued = latest;
    if (active) return;
    clearTimeout(timer);
    notify({ pending: true });
    if (immediate) void commit(book);
    else timer = setTimeout(() => commit(queued), 250);
  }
  return {
    stage,
    flush: (overwrite = false) => commit(latest, overwrite),
    get dirty() {
      return saved !== latest;
    },
  };
}

const mergedSections = [
  ["transition", "interaction", "상태, 행동과 보상"],
  ["state", "interaction", "상태와 행동"],
  ["return", "cost", "리턴과 할인율"],
  ["values", "policy", "상태 가치와 행동 가치"],
] as const;

export function mergeGridIntro(s: Session): Session {
  const notes = { ...s.notes };
  const drafts = { ...s.drafts };
  const answers = { ...s.answers };
  const marks = { ...s.marks };
  const parent = (id: string) => mergedSections.find(([old]) => old === id)?.[1] ?? id;
  for (const [id, target, title] of mergedSections) {
    if (notes[id] !== undefined) {
      notes[target] = [notes[target], notes[id]].filter(Boolean).join("\n\n");
      delete notes[id];
    }
    if (drafts[id] !== undefined) {
      drafts[target] = [drafts[target], drafts[id]].filter(Boolean).join(`\n\n# ${title}\n`);
      delete drafts[id];
    }
    if (answers[id] !== undefined) {
      answers[target] = answers[id];
      delete answers[id];
    }
    if (marks[id]) {
      marks[target] ??= { ...marks[id], block: target };
      delete marks[id];
    }
  }
  return {
    ...s,
    block: parent(s.block),
    done: [...new Set(s.done.map(parent))],
    notes,
    drafts,
    marks,
    answers,
  };
}
