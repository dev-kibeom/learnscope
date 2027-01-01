import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { library, type Slot } from "../core/content";
import { matrixTimeline } from "../core/matrixScene";
import { type Book, gridAnswerKey, previousSection, type Session } from "../core/records";
import type { Experiment, Position } from "../core/session";
import { GridDemo, type GridMemory } from "./gridDemo";
import { LessonActivity } from "./lessonActivity";
import logo from "./logo.svg";
import { PracticeSequence } from "./practiceSequence";
import { PythonLab } from "./pythonLab";
import { Article, MathText, termRenderer } from "./text";
import { useBook } from "./useBook";
import { VectorTable } from "./vectorTable";
import "katex/dist/katex.min.css";
import "./style.css";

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

const themeKey = "learnscope.theme";
const rootStyle = document.documentElement.style;
rootStyle.colorScheme = localStorage.getItem(themeKey) === "dark" ? "dark" : "light";

function NightMode() {
  const [enabled, setEnabled] = useState(rootStyle.colorScheme === "dark");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      className="night-mode"
      onClick={() => {
        const scheme = enabled ? "light" : "dark";
        rootStyle.colorScheme = scheme;
        setEnabled(!enabled);
        localStorage.setItem(themeKey, scheme);
      }}
    >
      야간 모드
    </button>
  );
}

function App({ initial, readError }: { initial: Book; readError?: string }) {
  const [gridMemory] = useState<GridMemory>(() => ({ routes: new Map() }));
  const [route, setRoute] = useState<string>();
  const [playing, play] = useState(false);

  const { book, setBook, status } = useBook(initial, readError, routes, playing, play);
  const [side, setSide] = useState(true);
  const [notes, setNotes] = useState(false);
  const [choose, setChoose] = useState<string>();
  const [generation, reload] = useState(0);
  const stack = useRef<(Position & { scroll: number })[]>([]);
  const readScroll = useRef(0);
  const active = routes.find((r) => r.id === route);
  const selectedSection = useRef<HTMLButtonElement>(null);
  const currentBlock = active && book.sessions[active.id]?.block;
  useLayoutEffect(() => {
    if (side && currentBlock) {
      const options = { block: "nearest", container: "nearest" } as const;
      selectedSection.current?.scrollIntoView(options);
    }
  }, [side, currentBlock]);
  const run = active && book.sessions[active.id]?.exp.run;
  const cues = active?.lesson.lab?.cues;
  const line = useMemo(() => (run && cues ? matrixTimeline(run, cues) : undefined), [run, cues]);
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
          exp: { time: 0, selected: "" },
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
  const brand = (
    <button
      type="button"
      className="brand"
      onClick={() => {
        play(false);
        setRoute(undefined);
      }}
    >
      <img src={logo} width="32" height="32" alt="" />
      LearnScope
    </button>
  );
  const category = (r: (typeof routes)[number]) => [r.field, r.subject].filter(Boolean).join(" / ");
  const recent = routes.find((r) => r.id === book.last);
  if (!active)
    return (
      <>
        <header>
          {brand}
          <span className="push" />
          {status}
          <NightMode />
        </header>
        <main className="home">
          <section className="hero">
            <div>
              <small>LEARN SCOPE　 /　 학습 라이브러리</small>
              <h1>{recent ? "이어서 탐구해 볼까요?" : "그림으로 이해하는 원리"}</h1>
              <p>
                {recent
                  ? [
                      category(recent),
                      recent.chapter,
                      recent.lesson.blocks.find((b) => b.id === book.sessions[recent.id]?.block)
                        ?.title,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "분야와 과목을 살펴보고 관심 있는 챕터를 골라 보세요."}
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
              if (r.archived && !s) return null;
              return (
                <section key={r.id}>
                  <small>{category(r)}</small>
                  <h2>
                    {r.archived ? `이전 판본 v${r.lesson.edition} · ` : ""}
                    {r.chapter}
                  </h2>
                  <p>{r.goal}</p>
                  {r.goal !== r.lesson.goal && (
                    <details>
                      <summary>학습 목표</summary>
                      <p>{r.lesson.goal}</p>
                    </details>
                  )}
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
  const history = l.history[b.id];
  const reading = s.mode === modes[0] || !(l.lab || l.grid);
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
        sessions: {
          ...old.sessions,
          [id]: {
            ...prev,
            saved:
              change.run && prev.saved?.request?.id === change.run.id
                ? { ...prev.saved, run: change.run, request: undefined }
                : prev.saved,
            exp: { ...prev.exp, ...change },
          },
        },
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
  const answerKey = l.grid ? gridAnswerKey(b.id) : b.id;
  const answered = s.answers[answerKey];
  const previousAnswers = l.grid
    ? Object.entries(s.answers).filter(
        ([key]) => (key === b.id && key !== answerKey) || previousSection(key)?.[1] === b.id,
      )
    : [];
  const done = s.done.includes(b.id);
  const practice = reading && b.python && (
    <PythonLab
      key={b.id}
      title={b.scene ? "전체 학습 반복문" : b.title}
      example={b.python}
      source={s.drafts?.[b.id] ?? b.python.source}
      edit={(code) => {
        const drafts = { ...s.drafts };
        if (code === b.python?.source) delete drafts[b.id];
        else drafts[b.id] = code;
        patch({ drafts });
      }}
    />
  );

  const activity = (
    <LessonActivity
      key={generation}
      lesson={l}
      block={b}
      position={pos}
      reading={reading}
      line={line}
      update={update}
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
  );
  const learned = new Set(s.learnedTerms);
  const terms = termRenderer(l.glossary, go, learned, (word) => {
    const next = new Set(learned);
    if (next.has(word)) next.delete(word);
    else next.add(word);
    patch({ learnedTerms: [...next] });
  });
  const materials: Record<Slot, React.ReactNode> = {
    vectorTable: b.vectorTable && <VectorTable key={b.id} vectors={b.vectorTable} />,
    steps:
      (b.text || !b.question || answered !== undefined) &&
      b.steps.map((step, n) => (
        <section key={step.latex}>
          <small>STEP {n + 1}</small>
          <div className="formula">
            <MathText tex={step.latex} />
          </div>
          {terms(step.text)}
          {step.event && line && step.event > line.starts.length && (
            <mark>계산 {step.event}에 해당하는 사건이 없습니다</mark>
          )}
          {step.event && l.lab && (!line || step.event <= line.starts.length) && (
            <button
              type="button"
              onClick={() => {
                mode(modes[1]);
                const event = (step.event ?? 1) - 1;
                update({
                  time: line?.starts[event] ?? 0,
                  ending: false,
                  event: line ? undefined : event,
                  selected: "",
                });
              }}
            >
              계산 {step.event} 관찰 →
            </button>
          )}
        </section>
      )),
    focus: b.focus && (
      <blockquote className="lesson-note">
        <p>
          <b>Q</b> {terms(b.focus)}
        </p>
      </blockquote>
    ),
    history: history && (
      <details className="history" key={b.id}>
        <summary>수학사 · {history.title}</summary>
        <Article text={history.text} go={go} />
        <details>
          <summary>참고 자료와 원문 주소</summary>
          {history.sources.map((source) => (
            <p key={source.url}>
              {source.title}
              <br />
              <small>{source.url}</small>
            </p>
          ))}
        </details>
      </details>
    ),
    cases: l.lab && b.cases.length > 0 && (
      <div className="row">
        <b>실험 조건</b>
        {b.cases.map(
          (k) =>
            l.lab?.cases[k] && (
              <button type="button" key={k} onClick={() => setChoose(k)}>
                {l.lab.cases[k].name}
              </button>
            ),
        )}
      </div>
    ),
    question: b.question && (
      <>
        <h3>{terms(b.question)}</h3>
        <div className="row">
          {b.choices.map((choice, n) => (
            <button
              type="button"
              key={choice}
              aria-pressed={answered === n}
              onClick={() => patch({ answers: { ...s.answers, [answerKey]: n } })}
            >
              {choice}
            </button>
          ))}
        </div>
        {b.choices.length ? (
          answered !== undefined && (
            <p>
              <b>{answered === b.answer ? "맞습니다." : "다시 살펴보세요."}</b>{" "}
              {terms(b.explanation)}
            </p>
          )
        ) : (
          <details>
            <summary>해설</summary>
            {terms(b.explanation)}
          </details>
        )}
      </>
    ),
    python: practice,
    meaning: b.meaning && (
      <p className="meaning">
        <b>핵심 의미</b>
        {terms(b.meaning)}
      </p>
    ),
    scene: activity,
  };
  return (
    <>
      <header>
        {brand}
        <button type="button" onClick={() => setSide(!side)}>
          ☰ 목차
        </button>
        <small>
          {active.chapter}　/　{b.number} {b.title ?? b.id}　v{l.edition}
        </small>
        {stack.current.length > 0 && (
          <button type="button" onClick={() => restore(stack.current.pop() as Position)}>
            ‹ 이전 위치
          </button>
        )}
        <span className="push" />
        {status}
        <NightMode />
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
              {category(active)} · {s.done.length}절 완료
            </small>
            <h3>{active.chapter}</h3>
            {l.blocks.map((x) => (
              <Fragment key={x.id}>
                {x.part && (
                  <h4>
                    Part {x.number.split(".")[0]} · {x.part}
                  </h4>
                )}
                <button
                  type="button"
                  data-block={x.id}
                  ref={x === b ? selectedSection : undefined}
                  aria-pressed={x === b}
                  onClick={() => go(x.id)}
                >
                  {s.done.includes(x.id) && "✓ "}
                  {x.number}　{x.title ?? x.id}
                </button>
              </Fragment>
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
              <Fragment key={k}>
                <button type="button" onClick={() => restore(p)}>
                  ★ {l.blocks.find((x) => x.id === p.block)?.title ?? k}
                  {k !== p.block && ` · 이전 ${previousSection(k)?.[2] ?? k}`}
                </button>
                {k !== p.block && (
                  <button
                    type="button"
                    onClick={() => {
                      const marks = { ...s.marks };
                      delete marks[k];
                      patch({ marks });
                    }}
                  >
                    이전 {previousSection(k)?.[2] ?? k} 북마크 삭제
                  </button>
                )}
              </Fragment>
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
            {(l.lab || l.grid) && (
              <div className="row tabs">
                {modes.map((m) => (
                  <button type="button" key={m} aria-pressed={m === s.mode} onClick={() => mode(m)}>
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
          {s.gridReset && (
            <section role="status">
              위험 칸에서도 이동을 계속하도록 규칙이 바뀌고 기본 보상도 달라졌습니다. 적용된 규칙을
              확인할 수 없는 이전 실행의 Q표와 계산 단계, 학습 지표를 초기화했습니다. 평가와 비교,
              북마크 속 실행에도 같은 기준을 적용했습니다. 메모와 학습 진도는 유지됩니다.
              <button type="button" onClick={() => patch({ gridReset: undefined })}>
                확인
              </button>
            </section>
          )}
          {reading && previousAnswers.length > 0 && (
            <details>
              <summary>이전 확인 문제 응답</summary>
              {previousAnswers.map(([key, n]) => (
                <p key={key}>
                  {previousSection(key)?.[2] ?? b.title} · 이전 문항에서 {n + 1}번 선택
                </p>
              ))}
              문항이나 선택지가 바뀌어 현재 문제의 채점에는 반영하지 않습니다.
            </details>
          )}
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
            <article key={b.id}>
              <PracticeSequence
                terms={terms}
                parts={b.parts}
                materials={materials}
                go={go}
                memory={gridMemory}
              />
            </article>
          )}
          {reading && b.gridDemo && <GridDemo memory={gridMemory} key={b.id} kind={b.gridDemo} />}
          {(!reading || !b.inlineScene) && activity}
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
if (root) {
  const app = createRoot(root);
  window.records.read().then(
    (initial) => app.render(<App initial={initial} />),
    (e) => app.render(<App initial={{ sessions: {} }} readError={String(e)} />),
  );
}
