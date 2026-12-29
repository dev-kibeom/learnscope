import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { Activity, Block } from "../core/content";
import { column, type Inputs, type Matrix, type Point, type Run, rotation } from "../core/matrix";
import source from "../core/matrix.ts?raw";
import { combinationView, matrixTimeline, routeView, targets } from "../core/matrixScene";
import { advance, interval, type Loop, type Timeline } from "../core/playback";
import type { Experiment, inspect } from "../core/session";
import { Calculation, fmt, homeCamera, Plane, pair } from "./scene";
import { MathText } from "./text";

type Props = {
  line?: Timeline;
  view: ReturnType<typeof inspect>;
  lab: Activity;
  vectorOnly?: boolean;
  compareFrom?: Point;
  routeFrom?: Point;
  combination?: Block["combination"];
  state: Experiment;
  update: (patch: Partial<Experiment>) => void;
  mode: string;
  save: () => void;
  restore?: () => void;
  playing: boolean;
  play: (on: boolean) => void;
  choose?: string;
  clear: () => void;
};
const sourceLines = source.split("\n");
const lines = ["const coefficient", "const product", "sum = before"].map((t) =>
  sourceLines.findIndex((s) => s.includes(t)),
);
function factor(n: number) {
  return fmt(n).replace(/e([+-]?\d+)$/, "\\times 10^{$1}");
}
function Numeric({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const invalid = draft !== undefined && (!draft.trim() || !Number.isFinite(Number(draft)));
  return (
    <label>
      {label}
      <input
        aria-label={label}
        inputMode="decimal"
        value={draft ?? String(value)}
        aria-invalid={invalid}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          if (text.trim() && Number.isFinite(+text)) change(+text);
        }}
        onBlur={() => setDraft(undefined)}
      />
      {invalid && <small>숫자 입력 · 이전 결과 유지</small>}
    </label>
  );
}
function PointEditor({
  input,
  change,
  label = "시작점 P",
  axes = "xy",
}: {
  label?: string;
  axes?: string;
  input: Inputs;
  change: (i: Inputs) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {input.p.map((n, i) => (
        <Numeric
          key={axes[i]}
          label={axes[i]}
          value={n}
          change={(v) => change({ ...input, p: i ? [input.p[0], v] : [v, input.p[1]] })}
        />
      ))}
    </fieldset>
  );
}
function Editor({ input, change }: { input: Inputs; change: (i: Inputs) => void }) {
  function matrix(key: "S" | "R") {
    return (
      <fieldset>
        <legend>{key}</legend>
        {input[key].flatMap((row, i) =>
          row.map((n, j) => (
            <Numeric
              key={["11", "12", "21", "22"][2 * i + j]}
              label={key + (i + 1) + (j + 1)}
              value={n}
              change={(v) => {
                const m = structuredClone(input[key]);
                m[i][j] = v;
                change({ ...input, [key]: m });
              }}
            />
          )),
        )}
      </fieldset>
    );
  }
  return (
    <>
      <PointEditor input={input} change={change} />
      {matrix("S")}
      {matrix("R")}
      <details>
        <summary>확대·회전 행렬 만들기</summary>
        <small>S는 대각 행렬, R은 회전 행렬로 교체합니다.</small>
        <fieldset>
          <Numeric
            label="가로"
            value={input.S[0][0]}
            change={(v) =>
              change({
                ...input,
                S: [
                  [v, 0],
                  [0, input.S[1][1]],
                ],
              })
            }
          />
          <Numeric
            label="세로"
            value={input.S[1][1]}
            change={(v) =>
              change({
                ...input,
                S: [
                  [input.S[0][0], 0],
                  [0, v],
                ],
              })
            }
          />
          <Numeric
            label="각도°"
            value={+fmt((Math.atan2(input.R[1][0], input.R[0][0]) * 180) / Math.PI)}
            change={(v) => change({ ...input, R: rotation(v) })}
          />
        </fieldset>
      </details>
    </>
  );
}
function matrixText(m: Matrix) {
  return m.map(pair).join(" ");
}
function Summary({ run, label }: { run: Run; label: string }) {
  return (
    <div>
      <b>
        {label} · {run.input.sequence}
      </b>
      　{pair(run.input.p)} → {pair(run.middle)} → {pair(run.final)}
      <small>
        S {matrixText(run.input.S)}　R {matrixText(run.input.R)}
      </small>
    </div>
  );
}
export function Lab({
  line,
  vectorOnly,
  compareFrom,
  routeFrom,
  combination,
  view,
  lab,
  state,
  update,
  mode,
  save,
  restore,
  playing,
  play,
  choose,
  clear,
}: Props) {
  const { initial, cases } = lab;
  const duration = line?.duration ?? 0;
  const { run, a, independent, selected, split } = state;

  const [sameTarget, setSameTarget] = useState(false);
  const [camera, setCamera] = useState(homeCamera);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState<Loop>();
  const [from, setFrom] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState(mode === "자유 실험");
  const [code, setCode] = useState(false);
  const [error, setError] = useState("");
  const expected = useMemo(() => {
    if (!run) return;
    const values = JSON.stringify(run.input);
    return Object.values(cases).find(
      (c) => c.expect && JSON.stringify({ ...initial, ...c.set }) === values,
    )?.expect;
  }, [cases, initial, run]);
  const input = state.request?.input ?? run?.input ?? initial;
  const pending = !!state.request && !error;
  const undo = useRef<Experiment[]>([]);
  const worker = useRef<Worker | null>(null);
  const latest = useRef("");
  const current = useRef({ state, update, play });
  current.current = { state, update, play };
  const inline = mode === "개념 학습";
  useEffect(() => {
    if (!expanded) return;
    function exit(ev: KeyboardEvent) {
      if (ev.key === "Escape") setExpanded(false);
    }
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [expanded]);
  useEffect(() => {
    if (mode === "자유 실험") setPanel(true);
  }, [mode]);
  function execute(next: Inputs, remember = true, id: string = crypto.randomUUID()) {
    if (remember && run && !state.request) undo.current.push(state);
    update({ request: { id, input: next } });
    setError("");

    latest.current = id;
    if (!worker.current) {
      const w = new Worker(new URL("../worker/plane.ts", import.meta.url), { type: "module" });
      worker.current = w;
      w.onmessage = ({ data }) => {
        if (data.id !== latest.current) return;
        if (data.error) {
          setError(data.error);
          return;
        }
        const { state, update } = current.current;
        if (state.run) update({ run: data.run, request: undefined });
        else {
          const line = matrixTimeline(data.run, lab.cues);
          if (state.event !== undefined && line.starts[state.event] === undefined)
            setError(`계산 ${state.event + 1}에 해당하는 사건이 없습니다`);
          update({
            run: data.run,
            request: undefined,
            time: state.event === undefined ? line.duration : (line.starts[state.event] ?? 0),
            event: undefined,
          });
        }
      };
      w.onerror = (e) => {
        setError(e.message || "계산 워커 실행 실패");
        worker.current = null;
        w.terminate();
      };
    }
    worker.current.postMessage({ id, input: next });
    play(false);
  }
  const load = useEffectEvent((input: Inputs, remember: boolean, id?: string) =>
    execute(input, remember, id),
  );
  const consume = useEffectEvent(clear);
  useEffect(() => {
    const exp = current.current.state;
    if (exp.request || !exp.run) load(exp.request?.input ?? initial, false, exp.request?.id);
    return () => {
      latest.current = "";
      worker.current?.terminate();
      worker.current = null;
    };
  }, [initial]);
  useEffect(() => {
    if (choose && cases[choose]) {
      load({ ...initial, ...cases[choose].set }, true);
      consume();
    }
  }, [choose, initial, cases]);
  useEffect(() => {
    if (!playing || !line) return;
    const starts = line.starts;
    let last = performance.now(),
      handle = 0;
    function frame(now: number) {
      const { state, update, play } = current.current;
      const next = advance(state, Math.max(0, now - last), speed, duration, loop);
      last = now;
      update({
        ...next,
        selected:
          next.time >= (starts.find((s) => s > state.time) ?? duration) ? "" : state.selected,
      });
      if (!loop && next.time === duration) play(false);
      else handle = requestAnimationFrame(frame);
    }
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  }, [playing, speed, duration, loop, line]);
  function seek(t: number, name = "") {
    play(false);
    setLoop(undefined);
    update({ time: t, ending: false, selected: name });
  }
  function select(name: string, i: number) {
    seek(starts[i], name);
  }
  const drag = useRef<Experiment | null>(null);
  if (!run || !view || !line)
    return error ? (
      <p role="alert">
        {error}
        <button type="button" onClick={() => execute(initial)}>
          다시 계산
        </button>
      </p>
    ) : (
      <p>계산 중…</p>
    );
  const { f, other, codeLine, time } = view;
  const { starts, steps } = line;
  const points = targets(run);
  const { index, event: e, phase, cue } = f;
  const operation = e.pass === 0 ? "합성 행렬" : e.pass === 1 ? "첫 변환" : "둘째 변환";
  function selectOther(name: string, i: number) {
    if (independent === undefined) select(name, i);
    else update({ independent: starts[i] });
  }
  const bindings = { lab, camera, setCamera, selected, select, selectOther };

  const rowStart = index - e.k;
  function repeat(range: Loop) {
    setLoop(range);
    update({ time: range.start, ending: false, selected: "" });
    play(true);
  }
  function swap() {
    execute({ ...input, sequence: input.sequence === "RS" ? "SR" : "RS" });
  }
  function goBack() {
    const old = undo.current.pop() ?? (state.request ? state : undefined);
    if (old?.run) {
      latest.current = "";
      setError("");
      setLoop(undefined);
      play(false);
      update({
        a: undefined,
        split: false,
        independent: undefined,
        ending: false,
        ...old,
        request: undefined,
      });
    }
  }
  const move = (p: Point, commit: boolean) => {
    if (!drag.current) drag.current = state;
    if (commit) {
      undo.current.push(drag.current);
      drag.current = null;
    }
    execute({ ...input, p }, false);
  };
  const cameraControls = (
    <>
      {" "}
      <button
        type="button"
        aria-label="확대"
        onClick={() => setCamera({ ...camera, zoom: camera.zoom * 1.3 })}
      >
        ＋
      </button>
      <button
        type="button"
        aria-label="축소"
        onClick={() => setCamera({ ...camera, zoom: camera.zoom / 1.3 })}
      >
        −
      </button>
      <button type="button" onClick={() => setCamera(homeCamera)}>
        시점 초기화
      </button>
    </>
  );
  if (combination) {
    const diagram = combinationView(run.input.p, combination);
    return (
      <section className="lab inline">
        <div className="row">
          <PointEditor
            input={input}
            change={execute}
            label={diagram.nonlinear ? "입력" : "계수"}
            axes="ab"
          />
          <button type="button" onClick={() => execute({ ...input, p: [1, 1] })}>
            a = b = 1
          </button>
          <button
            type="button"
            onClick={() => execute({ ...input, p: [2 * input.p[0], 2 * input.p[1]] })}
          >
            {diagram.nonlinear ? "입력 2배" : "두 계수 2배"}
          </button>
          {cameraControls}
        </div>
        {error && <p role="alert">{error} · 이전 결과 유지</p>}
        <div className="row" aria-live="polite">
          {diagram.nonlinear ? (
            <>
              <b>실선 L = {pair(diagram.sum)}</b>
              <b>점선 N = {pair(diagram.nonlinear)}</b>
            </>
          ) : (
            <>
              <span>u = (1, 0)　v = {combination === "parallel" ? "(2, 0)" : "(1, 1)"}</span>
              <span>
                au = {pair(diagram.first)}　bv = {pair(diagram.second)}
              </span>
              <b>합 = {pair(diagram.sum)}</b>
            </>
          )}
        </div>
        <Plane {...bindings} run={run} f={f} diagram={diagram} />
      </section>
    );
  }
  if (vectorOnly) {
    const p = run.input.p;
    const route = routeFrom && routeView(routeFrom, p);
    const second = compareFrom && {
      from: compareFrom,
      to: sameTarget ? p : ([compareFrom[0] + p[0], compareFrom[1] + p[1]] as Point),
    };
    return (
      <section className="lab inline">
        <div className="row">
          {second && (
            <>
              <button type="button" aria-pressed={!sameTarget} onClick={() => setSameTarget(false)}>
                같은 변위
              </button>
              <button type="button" aria-pressed={sameTarget} onClick={() => setSameTarget(true)}>
                같은 목적지
              </button>
            </>
          )}
          <PointEditor
            input={input}
            change={execute}
            label={second ? "A의 도착점 P" : "도착점 P"}
          />
          {route ? (
            <b>출발점 A {pair(route.from)}</b>
          ) : (
            <b>
              {second ? "A의 변위의 크기" : "벡터의 길이"} {fmt(Math.hypot(...p))}
            </b>
          )}
          {cameraControls}
        </div>
        {error && <p role="alert">{error} · 이전 결과 유지</p>}
        {second && (
          <div className="row" aria-live="polite">
            <b>
              A　(0, 0) → {pair(p)} · 변위 {pair(p)}
            </b>
            <b>
              B　{pair(second.from)} → {pair(second.to)} · 변위{" "}
              {pair(sameTarget ? [p[0] - second.from[0], p[1] - second.from[1]] : p)}
            </b>
            <span>
              {sameTarget ? "두 차가 한 점에 모입니다." : "두 차의 상대 위치가 유지됩니다."}
            </span>
          </div>
        )}
        {route && (
          <div aria-live="polite">
            <b>
              변위 {pair(route.displacement)} · 변위의 크기 {fmt(route.direct)}칸
            </b>
            <div className="row">
              <span>실선 · 직선 이동 거리 {fmt(route.direct)}칸</span>
              <span>점선 · 가로 후 세로 이동 거리 {fmt(route.viaCorner)}칸</span>
            </div>
          </div>
        )}
        <Plane {...bindings} run={run} f={f} move={move} vectorOnly second={second} route={route} />
      </section>
    );
  }
  const result = (
    <div className="row results">
      {(["p", "middle", "final"] as const).map((key, i) => (
        <button type="button" key={key} onClick={() => select(["P", "Q", "Z"][i], points[key])}>
          {["P 출발", "Q 중간", "Z 도착"][i]} {pair(key === "p" ? run.input.p : run[key])}
        </button>
      ))}
    </div>
  );
  return (
    <section className={`lab ${expanded ? "expanded" : ""} ${inline ? "inline" : ""}`}>
      <div className="row toolbar">
        <b>
          {run.input.sequence}　{run.input.sequence[1]} → {run.input.sequence[0]}
        </b>
        <button type="button" onClick={swap}>
          순서 교환
        </button>
        <select
          aria-label="변환 예제"
          value=""
          onChange={(ev) => execute({ ...initial, ...cases[ev.target.value].set })}
        >
          <option value="" disabled>
            변환 예제
          </option>
          {Object.entries(cases).map(([id, c]) => (
            <option key={id} value={id}>
              {c.name}
            </option>
          ))}
        </select>
        <button type="button" aria-pressed={panel} onClick={() => setPanel(!panel)}>
          입력
        </button>
        <button type="button" aria-pressed={code} onClick={() => setCode(!code)}>
          실행 코드
        </button>
        {!inline && (
          <button type="button" onClick={() => setExpanded(!expanded)}>
            {expanded ? "축소" : "장면 확대"}
          </button>
        )}
      </div>
      {error && <p role="alert">{error} · 이전 결과 유지</p>}
      <div className="columns">
        <div className="stage">
          <div className="row">
            <b>
              {operation} · {e.row + 1}행 {e.column + 1}열
            </b>
            {[0, 1].map((k) => {
              const term = run.events[rowStart + k];
              return (
                <button
                  type="button"
                  key={String(k)}
                  aria-label={`내적 항 ${k + 1}`}
                  aria-pressed={e.k === k}
                  onClick={() => select(`항 ${k + 1}`, rowStart + k)}
                >
                  <MathText
                    tex={lab.terms[k]
                      .replaceAll("{a}", factor(term.coefficient))
                      .replaceAll("{b}", factor(term.component))}
                  />
                </button>
              );
            })}
            <span>= {fmt(run.events[rowStart + 1].sum)}</span>
          </div>
          <div className={`visual ${other && split ? "duo" : ""}`}>
            {!inline && !(other && split) && (
              <Calculation run={run} f={f} selected={selected} select={select} />
            )}
            {other && split && (
              <div>
                <b>A · {other.f.index + 1}단계</b>
                <Plane {...bindings} {...other} select={selectOther} />
              </div>
            )}
            <div>
              {other && split && <b>B · {index + 1}단계</b>}
              <Plane {...bindings} run={run} f={f} other={split ? undefined : other} move={move} />
            </div>
          </div>
          <div className="row">
            <small>
              {e.pass === 0
                ? `합성 C의 ${e.column + 1}열 · 기저 도착 ${pair(column(run.composed, e.column))}`
                : `v 표시 ${pair(f.point)}`}
              {" · "}점선은 원래 도형 · P 끌기
            </small>
            {cameraControls}
          </div>
          {result}
          {expected && (
            <small>
              예제 예상 도착 {pair(expected.final)} ·{" "}
              {expected.final.every((v, i) => v === run.final[i]) ? "관찰과 일치" : "관찰과 다름"}
            </small>
          )}
          <div className="reason">
            <b>
              {selected && `${selected} · `}
              {cue.text}
            </b>
            <div>
              직전 {fmt(e.before)} ＋ 곱 {fmt(e.product)} → 실제 합 {fmt(e.sum)}　|　표시{" "}
              {fmt(f.shown)}{" "}
              {e.row === 1 && f.projectedX !== undefined && ` · 확정 x ${fmt(f.projectedX)}`}{" "}
              {pending && " · 새 입력 계산 중"}
            </div>
          </div>
          <input
            type="range"
            aria-label="재생 위치"
            min="0"
            max={duration}
            step="any"
            value={time}
            onChange={(ev) => seek(+ev.target.value)}
          />
          <div className="row controls">
            <button type="button" onClick={() => seek(0)}>
              처음
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (!playing && !loop && time === duration)
                  update({ time: 0, ending: false, selected: "" });
                play(!playing);
              }}
            >
              {playing ? "Ⅱ 정지" : "▶ 재생"}
            </button>
            <button type="button" onClick={() => seek(duration)}>
              끝
            </button>
            <button
              type="button"
              aria-label="이전 계산"
              onClick={() => seek(f.neighbor("event", -1))}
            >
              ‹
            </button>
            계산 {index + 1}/{starts.length}
            <button
              type="button"
              aria-label="다음 계산"
              onClick={() => seek(f.neighbor("event", 1))}
            >
              ›
            </button>
            <button
              type="button"
              aria-label="이전 연출"
              onClick={() => seek(f.neighbor("cue", -1))}
            >
              ‹
            </button>
            연출 {phase + 1}/{steps.length} · {Math.round(f.progress * 100)}%
            <button type="button" aria-label="다음 연출" onClick={() => seek(f.neighbor("cue", 1))}>
              ›
            </button>
            <select
              aria-label="재생 속도"
              value={speed}
              onChange={(ev) => setSpeed(+ev.target.value)}
            >
              {[0.25, 0.5, 1, 1.5, 2, 4].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
          <div className="row">
            <button type="button" onClick={() => seek(starts[points.p])}>
              점 변환부터
            </button>
            <button type="button" onClick={() => repeat(f.eventRange)}>
              계산 반복
            </button>
            <button type="button" onClick={() => repeat(interval(line, phase))}>
              연출 반복
            </button>
            <button type="button" onClick={() => setFrom(phase)}>
              시작 지정 ({from + 1})
            </button>
            <button type="button" onClick={() => repeat(interval(line, from, phase))}>
              여기까지 반복
            </button>
            {loop && (
              <button type="button" onClick={() => setLoop(undefined)}>
                반복 해제
              </button>
            )}
          </div>
        </div>
        {(panel || code) && (
          <aside className="inspect">
            {panel && (
              <>
                <h3>변환 입력</h3>
                <Editor input={input} change={execute} />
                <div className="row">
                  <button
                    type="button"
                    disabled={!undo.current.length && !state.request}
                    onClick={goBack}
                  >
                    실행 취소
                  </button>
                  <button type="button" onClick={() => execute(initial)}>
                    초기 조건
                  </button>
                  <button type="button" onClick={() => execute(input)}>
                    재계산
                  </button>
                </div>
              </>
            )}
            {code && (
              <>
                <h3>실행 원본 · matrix.ts</h3>
                <small>
                  {run.module} · {view.unit}
                </small>
                <small>
                  내적 {Math.floor(index / 2) + 1}회차 · k = {e.k}
                </small>
                {lines.map((n, i) => (
                  <button
                    type="button"
                    className="source"
                    key={n}
                    aria-pressed={i === codeLine}
                    onClick={() =>
                      seek(
                        steps.find(
                          (s) =>
                            s.index === index &&
                            s.effects.some((e) => e.kind === ["copyToTerm", "reveal", "write"][i]),
                        )?.start ?? starts[index],
                        `줄 ${n + 1}`,
                      )
                    }
                  >
                    <b>{n + 1} │ </b>
                    {sourceLines
                      .slice(n, i === 0 ? lines[1] : n + 1)
                      .map((s) => s.trim())
                      .join(" ")}
                  </button>
                ))}
                <p>
                  coefficient = {fmt(e.coefficient)}
                  <br />
                  component = {fmt(e.component)}
                  <br />
                  before = {fmt(e.before)}
                  <br />
                  product = {fmt(e.product)}
                  <br />
                  sum = {fmt(e.sum)}
                </p>
                <small>같은 줄의 계산 회차</small>
                <div className="row">
                  {run.events.map((step, i) => (
                    <button
                      type="button"
                      key={[step.pass, step.row, step.column, step.k].join()}
                      aria-pressed={index === i}
                      onClick={() => select(`계산 ${i + 1}`, i)}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}
      </div>
      <div className="row footer">
        {!a ? (
          <button
            type="button"
            onClick={() => update({ a: run, pinTime: time, independent: undefined })}
          >
            A 고정 · 비교 시작
          </button>
        ) : (
          <>
            <button type="button" onClick={() => update({ split: !split })}>
              {split ? "겹쳐 보기" : "나란히 보기"}
            </button>
            <button
              type="button"
              onClick={() => update({ independent: independent === undefined ? time : undefined })}
            >
              {independent === undefined ? "A 독립 탐색" : "단계 동기화"}
            </button>
            <button
              type="button"
              onClick={() => {
                play(false);
                setLoop(undefined);
                latest.current = "";
                setError("");
                undo.current = [];
                update({
                  run: a,
                  request: undefined,
                  ending: false,
                  a: undefined,
                  time: state.pinTime ?? time,
                  independent: undefined,
                  split: false,
                });
              }}
            >
              A로 복귀
            </button>
            <button
              type="button"
              onClick={() => update({ a: undefined, split: false, independent: undefined })}
            >
              B 유지 · 비교 종료
            </button>
          </>
        )}
        <button type="button" onClick={save}>
          실험 저장
        </button>
        {restore && (
          <button type="button" onClick={restore}>
            저장본 열기
          </button>
        )}
      </div>
      {a && (
        <div className="comparison">
          <Summary run={a} label="A 기준" />
          {independent !== undefined && (
            <input
              aria-label="A 위치"
              type="range"
              min="0"
              max={duration}
              value={independent}
              onChange={(ev) => update({ independent: +ev.target.value })}
            />
          )}
          <Summary run={run} label="B 변경" />
          <b>도착 차이 B − A　{pair([run.final[0] - a.final[0], run.final[1] - a.final[1]])}</b>
        </div>
      )}
    </section>
  );
}
