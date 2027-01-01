import type { Experiment, Position } from "./session.ts";

export type Session = Position & {
  openedAt?: number;
  done: string[];
  learnedTerms?: string[];
  drafts?: Record<string, string>;
  notes: Record<string, string>;
  marks: Record<string, Position>;
  answers: Record<string, number>;
  saved?: Experiment;
  gridReset?: boolean;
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
    for (const key of ["openedAt", "block", "mode", "saved", "gridReset"] as const) {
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

// 선택지의 보상이나 문제의 종료 조건이 바뀐 두 문항만 새 응답 키를 쓴다.
export function gridAnswerKey(id: string) {
  return id === "interaction" || id === "update" ? `${id}/risk-continues` : id;
}

export function previousSection(id: string) {
  return mergedSections.find(([old]) => old === id);
}

export function mergeGridIntro(s: Session): Session {
  const notes = { ...s.notes };
  const drafts = { ...s.drafts };
  const marks = { ...s.marks };
  const parent = (id: string) => previousSection(id)?.[1] ?? id;
  let gridReset = s.gridReset;
  // 과거 전이 전체가 없어 Q, 진행 중인 TD 계산과 회차 지표를 재구성할 수 없다.
  function compatible(exp: Experiment) {
    let next = exp;
    for (const key of ["grid", "evaluation", "baseline"] as const) {
      const run = exp[key];
      if (!run || run.rules === "risk-continues") continue;
      if (next === exp) next = { ...exp };
      delete next[key];
      gridReset = true;
    }
    return next;
  }
  for (const [id, target, title] of mergedSections) {
    for (const group of [notes, drafts]) {
      if (group[id] === undefined) continue;
      const separator = group === drafts ? "# " : "";
      group[target] =
        group[target] === undefined
          ? group[id]
          : `${group[target]}\n\n${separator}${title}\n${group[id]}`;
      delete group[id];
    }
  }
  for (const [key, mark] of Object.entries(s.marks)) {
    const block = parent(mark.block);
    const exp = compatible(mark.exp);
    if (block === mark.block && exp === mark.exp) continue;
    // 충돌한 책갈피는 원래 키로 남겨 대상 책갈피와 독립적으로 열고 삭제한다.
    const dest = block !== mark.block && !marks[block] ? block : key;
    if (dest !== key) delete marks[key];
    marks[dest] = { ...mark, block, exp };
  }
  const exp = compatible(s.exp);
  let saved = s.saved && compatible(s.saved);
  if (
    saved &&
    saved !== s.saved &&
    !saved.grid &&
    !saved.evaluation &&
    !saved.baseline &&
    !saved.run
  )
    saved = undefined;
  return {
    ...s,
    block: parent(s.block),
    done: [...new Set(s.done.map(parent))],
    notes,
    drafts,
    marks,
    exp,
    saved,
    gridReset,
  };
}
