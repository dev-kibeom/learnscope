import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { library } from "../core/content";
import { type Experiment, inspect, type Position } from "../core/session";
import { Lab } from "./lab";
import { Article, MathText } from "./text";
import "katex/dist/katex.min.css";
import "./style.css";

declare global {
  interface Window {
    records: {
      read: () => { body?: string; error?: string };
      save: (body: string) => { error?: string };
    };
  }
}
const files = import.meta.glob("../../content/**/*.{yaml,md}", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;
const { routes, concepts, errors } = library(
  Object.fromEntries(
    Object.entries(files).map(([path, text]) => [path.slice("../../content/".length), text]),
  ),
);
const modes = ["개념 학습", "원리 관찰", "자유 실험"];

type Session = Position & {
  done: string[];
  notes: Record<string, string>;
  marks: Record<string, Position>;
  answers: Record<string, number>;
  saved?: Experiment;
};
type Book = { last?: string; sessions: Record<string, Session> };
const record = window.records.read();
let initial: Book = { sessions: {} };
try {
  if (record.body) initial = JSON.parse(record.body);
} catch (e) {
  record.error = String(e);
}
function App() {
  const [book, setBook] = useState(initial);
  const [failure, setFailure] = useState(record.error);
  const [route, setRoute] = useState<string>();
  const [playing, play] = useState(false);
  const [side, setSide] = useState(true);
  const [notes, setNotes] = useState(false);
  const [choose, setChoose] = useState<string>();
  const [generation, reload] = useState(0);
  const stack = useRef<(Position & { scroll: number })[]>([]);
  const readScroll = useRef(0);
  const active = routes.find((r) => r.id === route);
  const latest = useRef(book);
  latest.current = book;
  useLayoutEffect(() => {
    if (!playing && !record.error) setFailure(window.records.save(JSON.stringify(book)).error);
  }, [book, playing]);
  useEffect(() => {
    function persist() {
      if (!record.error) window.records.save(JSON.stringify(latest.current));
    }
    window.addEventListener("beforeunload", persist);
    return () => window.removeEventListener("beforeunload", persist);
  }, []);
  function open(id: string) {
    const r = routes.find((x) => x.id === id);
    if (!r) return;
    stack.current = [];
    readScroll.current = 0;
    const l = r.lesson;
    const saved = book.sessions[id];
    const block = l.blocks.find((b) => b.id === (saved?.block ?? r.start)) ?? l.blocks[0];
    const session: Session = saved
      ? { ...saved, block: block.id }
      : {
          block: block.id,
          mode: modes[0],
          exp: { time: l.lab?.line.duration ?? 0, selected: "" },
          done: [],
          notes: {},
          marks: {},
          answers: {},
        };
    setBook({ ...book, last: id, sessions: { ...book.sessions, [id]: session } });
    setRoute(id);
    setNotes(false);
    setSide(session.mode === modes[0]);
    window.scrollTo(0, 0);
  }
  const status = failure ? (
    <mark>미저장 · {failure}</mark>
  ) : (
    <small>{playing ? "재생 중" : "로컬 자동 저장"}</small>
  );
  const brand = (
    <button
      type="button"
      className="brand"
      onClick={() => {
        play(false);
        setRoute(undefined);
      }}
    >
      ◈ LearnScope
    </button>
  );
  const recent = routes.find((r) => r.id === book.last);
  if (!active)
    return (
      <>
        <header>
          {brand}
          <span className="push" />
          {status}
        </header>
        <main className="home">
          <section className="hero">
            <div>
              <small>LEARN SCOPE　 /　 학습 라이브러리</small>
              <h1>{recent ? "이어서 탐구해 볼까요?" : "그림으로 이해하는 원리"}</h1>
              <p>
                {recent
                  ? recent.title +
                    "　·　" +
                    recent.lesson.blocks.find((b) => b.id === book.sessions[recent.id]?.block)
                      ?.title
                  : routes[0]?.lesson.title}
              </p>
              {recent && (
                <button type="button" className="primary" onClick={() => open(recent.id)}>
                  최근 학습 이어보기 →
                </button>
              )}
            </div>
            <svg viewBox="0 0 300 174" aria-hidden="true">
              <title>한 점의 두 경로</title>
              <path d="M10 120H290M145 6V168" stroke="currentColor" opacity=".35" />
              <path d="M145 120H229L201 64Z" fill="#15ae9b33" stroke="currentColor" />
              <path d="M145 120V8L89 36Z" fill="#15ae9b55" stroke="currentColor" />
              <path
                d="M201 64H257Q240 -12 89 36"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="5 4"
                fill="none"
              />
              <circle cx="201" cy="64" r="6" fill="currentColor" />
              <circle cx="89" cy="36" r="6" fill="currentColor" />
            </svg>
          </section>
          <h2>학습 경로</h2>
          {errors.map((s) => (
            <pre key={s}>{s}</pre>
          ))}
          <div className="cards">
            {routes.map((r) => {
              const s = book.sessions[r.id];
              return (
                <section key={r.id}>
                  <small>
                    {r.field}　 /　 {r.title}
                  </small>
                  <h2>{r.path}</h2>
                  <p>{r.goal}</p>
                  <hr />
                  <b>{r.lesson.title}</b>
                  <p>{r.lesson.goal}</p>
                  <div className="row">
                    <button type="button" className="primary" onClick={() => open(r.id)}>
                      {s ? "이어보기" : "학습 시작"} →
                    </button>
                    <small>
                      {s?.done.length ?? 0} / {r.lesson.blocks.length} 절 완료
                    </small>
                  </div>
                </section>
              );
            })}
          </div>
        </main>
      </>
    );
  const { lesson: l, id } = active;
  const s = book.sessions[id];
  const b = l.blocks.find((x) => x.id === s.block) ?? l.blocks[0];
  const i = l.blocks.indexOf(b);
  const reading = s.mode === modes[0] || !l.lab;
  const pos = { block: b.id, mode: s.mode, exp: s.exp };
  function patch(change: Partial<Session>) {
    setBook((old) => ({
      ...old,
      sessions: { ...old.sessions, [id]: { ...old.sessions[id], ...change } },
    }));
  }
  function update(change: Partial<Experiment>) {
    setBook((old) => {
      const prev = old.sessions[id];
      return {
        ...old,
        sessions: { ...old.sessions, [id]: { ...prev, exp: { ...prev.exp, ...change } } },
      };
    });
  }
  function restore(p: Position & { scroll?: number }) {
    play(false);
    patch({ block: p.block, mode: p.mode, exp: p.exp });
    setSide(p.mode === modes[0]);
    reload((n) => n + 1);
    requestAnimationFrame(() => window.scrollTo(0, p.scroll ?? 0));
  }
  function go(block: string) {
    if (!l.blocks.some((x) => x.id === block)) return;
    stack.current.push({ ...pos, scroll: window.scrollY });
    play(false);
    patch({ block, mode: modes[0] });
    setSide(true);
    window.scrollTo(0, 0);
  }
  function mode(m: string) {
    if (reading) readScroll.current = window.scrollY;
    play(false);
    patch({ mode: m });
    setSide(m === modes[0]);
    requestAnimationFrame(() => window.scrollTo(0, m === modes[0] ? readScroll.current : 0));
  }
  const marked = s.marks[b.id];
  const answered = s.answers[b.id];
  const done = s.done.includes(b.id);
  const activity =
    l.lab && (!reading || b.scene === l.lab.sceneId) ? (
      <Lab
        key={generation}
        lab={l.lab}
        view={inspect(l.key, pos, l.lab.line)}
        state={s.exp}
        update={update}
        mode={s.mode}
        playing={playing}
        play={play}
        choose={choose}
        clear={() => setChoose(undefined)}
        save={() => {
          play(false);
          patch({ saved: s.exp });
        }}
        restore={s.saved ? () => restore({ ...pos, exp: s.saved as Experiment }) : undefined}
      />
    ) : null;
  return (
    <>
      <header>
        {brand}
        <button type="button" onClick={() => setSide(!side)}>
          ☰ 목차
        </button>
        <small>
          {active.title}　/　{i + 1}. {b.title ?? b.id}　v{l.edition}
        </small>
        {stack.current.length > 0 && (
          <button type="button" onClick={() => restore(stack.current.pop() as Position)}>
            ‹ 이전 위치
          </button>
        )}
        <span className="push" />
        {status}
        <button
          type="button"
          aria-pressed={!!marked}
          onClick={() => {
            const marks = { ...s.marks };
            if (marked) delete marks[b.id];
            else marks[b.id] = pos;
            patch({ marks });
          }}
        >
          {marked ? "★" : "☆"} 북마크
        </button>
        <button type="button" aria-pressed={notes} onClick={() => setNotes(!notes)}>
          메모
        </button>
        <button
          type="button"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          전체 화면
        </button>
      </header>
      <main className="workspace">
        {side && (
          <nav>
            <small>
              {active.field}　/　{s.done.length}절 완료
            </small>
            <h3>{active.path}</h3>
            {l.blocks.map((x, n) => (
              <button type="button" key={x.id} aria-pressed={x === b} onClick={() => go(x.id)}>
                {s.done.includes(x.id) ? "✓" : String(n + 1).padStart(2, "0")}　{x.title ?? x.id}
              </button>
            ))}
            <hr />
            <h3>선수 · 관련 개념</h3>
            {[
              ...new Set([
                ...l.prerequisites,
                ...l.concepts,
                ...l.concepts.flatMap((k) => concepts[k]?.related ?? []),
              ]),
            ].map((k) => {
              const target = l.blocks.find((x) => x.concept === k);
              return (
                target && (
                  <button type="button" key={k} onClick={() => go(target.id)}>
                    {l.prerequisites.includes(k) ? "선수" : "관련"}　{concepts[k]?.name ?? k}
                  </button>
                )
              );
            })}
            {Object.entries(s.marks).map(([k, p]) => (
              <button type="button" key={k} onClick={() => restore(p)}>
                ★ {l.blocks.find((x) => x.id === k)?.title ?? k}
              </button>
            ))}
          </nav>
        )}
        <div className="body">
          {l.errors.map((err) => (
            <pre key={err}>
              {l.file} · {err}
            </pre>
          ))}
          <div className="row heading">
            <h1>{reading ? (b.title ?? l.title) : l.title}</h1>
            {l.lab && (
              <div className="row tabs">
                {modes.map((m) => (
                  <button type="button" key={m} aria-pressed={m === s.mode} onClick={() => mode(m)}>
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
          {notes && (
            <section>
              <label>
                {b.title} · 개인 메모
                <textarea
                  value={s.notes[b.id] ?? ""}
                  onChange={(ev) => patch({ notes: { ...s.notes, [b.id]: ev.target.value } })}
                />
              </label>
            </section>
          )}
          {reading && (
            <article>
              {b.text && <Article text={b.text} go={go} />}
              {b.question && (
                <>
                  <h3>{b.question}</h3>
                  <div className="row">
                    {b.choices.map((choice, n) => (
                      <button
                        type="button"
                        key={choice}
                        aria-pressed={answered === n}
                        onClick={() => patch({ answers: { ...s.answers, [b.id]: n } })}
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                  {b.choices.length ? (
                    answered !== undefined && (
                      <p>
                        <b>{answered === b.answer ? "맞습니다." : "다시 살펴보세요."}</b>{" "}
                        {b.explanation}
                      </p>
                    )
                  ) : (
                    <details>
                      <summary>해설</summary>
                      {b.explanation}
                    </details>
                  )}
                  {b.cases.map(
                    (k) =>
                      l.lab?.cases[k] && (
                        <button type="button" key={k} onClick={() => setChoose(k)}>
                          {l.lab.cases[k].name}
                        </button>
                      ),
                  )}
                </>
              )}
              {(!b.question || answered !== undefined) &&
                b.steps.map((step, n) => (
                  <section key={step.latex}>
                    <small>STEP {n + 1}</small>
                    <div className="formula">
                      <MathText tex={step.latex} />
                    </div>
                    {step.text}
                    {step.event && l.lab && (
                      <button
                        type="button"
                        onClick={() => {
                          mode(modes[1]);
                          update({ time: l.lab?.line.starts[(step.event ?? 1) - 1], selected: "" });
                        }}
                      >
                        계산 {step.event} 관찰 →
                      </button>
                    )}
                  </section>
                ))}
            </article>
          )}
          {activity}
          {reading && (
            <div className="row footer">
              {i > 0 && (
                <button type="button" onClick={() => go(l.blocks[i - 1].id)}>
                  ‹ 이전 절
                </button>
              )}
              <button
                type="button"
                aria-pressed={done}
                onClick={() =>
                  patch({ done: done ? s.done.filter((k) => k !== b.id) : [...s.done, b.id] })
                }
              >
                {done ? "✓ 완료 표시 해제" : "학습 완료 표시"}
              </button>
              {l.blocks[i + 1] && (
                <button type="button" className="primary" onClick={() => go(l.blocks[i + 1].id)}>
                  다음 · {l.blocks[i + 1].title} →
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
