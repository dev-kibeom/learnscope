import { useLayoutEffect, useRef } from "react";
import { arrows, tile } from "../core/grid";
import { best, type Run } from "../core/qLearning";
import { MathText } from "./text";
export const fmt = (n: number) => Number(n.toPrecision(4)).toString();
const policy = (row: number[]) =>
  best(row)
    .map((i) => arrows[i])
    .join("");
export function coord(r: Run, i: number) {
  return `(${1 + Math.floor(i / r.w.size)}, ${1 + (i % r.w.size)})`;
}
export function explanation(r: Run) {
  const { phase: t, event: e, p } = r;
  const i = e?.s ?? r.s;
  const source = coord(r, i);
  const values = (row: number[]) => row.map((q, a) => arrows[a] + fmt(q)).join("　");
  if (!t) return ["관찰 준비", "계산 단계로 한 행동을 열거나 한 행동으로 결과까지 진행하세요."];
  if (t === 1) return ["현재 상태", `s = ${source}`];
  if (!e) return ["행동 가치", `Q(${source}, ·) = ${values(r.q[i])}`];
  const a = arrows[e.a],
    old =
      e.delta !== 0 && fmt(e.before[e.a]) === fmt(e.target)
        ? String(e.before[e.a])
        : fmt(e.before[e.a]),
    y = e.delta !== 0 && fmt(e.before[e.a]) === fmt(e.target) ? String(e.target) : fmt(e.target),
    d = fmt(e.delta);
  const after = r.q[i];
  const next = coord(r, e.next);
  switch (t) {
    case 3:
      return [
        "행동 선택",
        `u = ${e.draw} ${e.explore ? "<" : "≥"} ε = ${e.epsilon} · ${e.explore ? "탐험 ↑→↓←" : `활용 ${policy(e.before)}`} 중 ${a}`,
      ];
    case 4:
      return ["상태 전이", `s ${source} ${a} s′ ${next} ${e.blocked ? "· 충돌" : ""}`];
    case 5:
      return ["즉시 보상", `r = ${e.reward} · 누적 ${fmt(r.total)}`];
    case 6:
      return [
        "다음 최대 가치",
        e.terminal ? "종료 · 미래 가치 0" : `max [${values(e.future)}] = ${fmt(e.max)}`,
      ];
    case 7:
      return ["TD 목표 y", `y = ${e.reward} + ${p.gamma} × (${fmt(e.max)}) ≈ ${y}`];
    case 8:
      return ["TD 오차 δ", `δ = ${y} − (${old}) ≈ ${d}`];
    case 9:
      return [
        "Q 갱신",
        r.evaluating
          ? `평가 · ${old} 유지`
          : `${old} + ${p.alpha} × (${d}) ≈ ${fmt(after[e.a])}　Δ ${fmt(p.alpha * e.delta)}`,
      ];
    default:
      return [
        "최대 행동의 변화",
        `${policy(e.before)} ⇒ ${policy(after)}　·　${a} ${old} → ${fmt(after[e.a])}`,
      ];
  }
}
export type Focus = { i: number; a?: number };
export function focusOf(r: Run): Focus {
  const e = r.event;
  if (!e) return { i: r.s };
  if (r.phase >= 4 && r.phase <= 7) return { i: e.next };
  return { i: e.s, a: e.a };
}
type ViewProps = { r: Run; focus: Focus; pick: (f: Focus) => void };
function highlighted(r: Run, i: number, a: number) {
  const e = r.event;
  if (!e) return false;
  if (r.phase === 6 || r.phase === 7) return !e.terminal && i === e.next && e.future[a] === e.max;
  if (r.phase === 10 && i === e.s) return best(r.q[i]).includes(a);
  return i === e.s && a === e.a;
}
export function Formula({ r, focus, pick, hint }: { hint?: string } & ViewProps) {
  const { phase: t, event: e } = r;
  const [label, detail] = explanation(r);
  const source = e?.s ?? r.s;
  const row = r.q[focus.i];
  const a = focus.a;
  const term = (tex: string, active: boolean) => (active ? `{\\color{#db7725}{${tex}}}` : tex);
  const current = term(
    "Q(s,a)",
    focus.i === source && (a === undefined || a === e?.a) && !(t >= 4 && t <= 7),
  );
  const future = term(
    "\\max_b Q(s',b)",
    !!e && t >= 4 && focus.i === e.next && (source !== e.next || t === 6 || t === 7),
  );
  const reward = term("r", t === 5 || t === 7);
  const alpha = term("\\alpha", t === 9);
  const gamma = term("\\gamma", t === 7);
  return (
    <div className="q-math">
      <small>
        계산 {t} / 10　·　{label}
      </small>
      <h3>{detail}</h3>
      <p>{hint}</p>
      <small>
        α = {r.p.alpha}　γ = {r.p.gamma}　ε ≈ {fmt(e?.epsilon ?? r.epsilon)}
      </small>
      <div className="q-equation">
        <MathText
          tex={String.raw`${current}\gets ${current}+${alpha}\underbrace{[\underbrace{${reward}+${gamma}${future}}_{y}-${current}]}_{\delta}`}
        />
      </div>
      <div className="row">
        <button
          type="button"
          aria-pressed={focus.i === source && t !== 6 && t !== 7}
          onClick={() => pick({ i: source, a: e?.a })}
        >
          s {coord(r, source)} {e && arrows[e.a]}
        </button>
        {e && t >= 4 && (
          <button
            type="button"
            aria-pressed={focus.i === e.next && (t === 6 || t === 7 || source !== e.next)}
            onClick={() => pick({ i: e.next })}
          >
            s′ {coord(r, e.next)} {t >= 5 && `· r ${e.reward}`}
          </button>
        )}
      </div>
      <div className="row">
        {e && t >= 6 && (
          <button type="button" onClick={() => pick({ i: e.next })}>
            max {fmt(e.max)}
          </button>
        )}
        {e && t >= 7 && <b>y ≈ {fmt(e.target)}</b>}
        {e && t >= 8 && <b>δ ≈ {fmt(e.delta)}</b>}
        {e && t >= 9 && (
          <button type="button" onClick={() => pick({ i: e.s, a: e.a })}>
            Q {fmt(e.before[e.a])} → {fmt(r.q[e.s][e.a])}
          </button>
        )}
      </div>
      {e && t >= 9 && (
        <small>
          이번 행동 · {e.reward} + {r.p.gamma} × ({fmt(e.max)}) ≈ {fmt(e.target)}　·　
          {e.target} − ({e.before[e.a]}) ≈ {fmt(e.delta)}
          {!r.evaluating && (
            <>
              　·　{fmt(e.before[e.a])} + {r.p.alpha} × ({fmt(e.delta)}) ≈ {fmt(r.q[e.s][e.a])}
            </>
          )}
        </small>
      )}
      <hr />
      <small>선택한 칸 {coord(r, focus.i)} · 현재 Q · 숫자는 유효 네 자리로 근사</small>
      <div className="row">
        {row.map((v, j) => (
          <button
            type="button"
            key={arrows[j]}
            title={String(v)}
            aria-pressed={a === j}
            data-active={highlighted(r, focus.i, j)}
            onClick={() => pick({ i: focus.i, a: j })}
          >
            {arrows[j]} {fmt(v)}
          </button>
        ))}
      </div>
      {a !== undefined && (
        <small>
          Q({coord(r, focus.i)}, {arrows[a]}) = {row[a]} · 최대 행동 {policy(row)}
        </small>
      )}
    </div>
  );
}
function heat(value: number, max: number) {
  return `color-mix(in srgb, var(${value < 0 ? "--contrast" : "--accent"}) ${max ? (Math.abs(value) / max) * 38 : 0}%, var(--paper))`;
}
function useFollow(i: number) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = panel.current;
    if (!box) return;
    function reveal() {
      box?.querySelector(`[data-cell="${i}"]`)?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        container: "nearest",
      } as ScrollIntoViewOptions);
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(box);
    reveal();
    return () => observer.disconnect();
  }, [i]);
  return panel;
}
export function Board({
  r,
  focus,
  pick,
  layer,
  speed,
}: { layer: string; speed: number } & ViewProps) {
  const { w, q, event: e, phase: t } = r,
    n = w.size;
  const x = (i: number) => (i % n) + 0.5,
    y = (i: number) => Math.floor(i / n) + 0.5;
  const max = q.reduce(
    (m, row, i) =>
      Math.max(
        m,
        layer === "방문"
          ? r.visits[i]
          : layer === "가치"
            ? Math.abs(Math.max(...row))
            : Math.max(...row.map(Math.abs)),
      ),
    0,
  );
  const scroll = useFollow(focus.i);
  const width = layer === "행동 가치" ? 106 : 72;
  const moving = e && t >= 4;
  return (
    <div className="q-scroll" ref={scroll}>
      <div
        className="q-grid"
        style={{ gridTemplateColumns: `repeat(${n},1fr)`, minWidth: n * width }}
      >
        {q.map((row, i) => {
          const kind = tile(w, i);
          const closed = kind && kind !== "출발";
          const val = layer === "방문" ? r.visits[i] : Math.max(...row);
          return (
            <button
              type="button"
              key={coord(r, i)}
              aria-label={`칸 ${coord(r, i)} ${kind}`}
              aria-pressed={focus.i === i}
              data-kind={kind}
              data-cell={i}
              data-source={e?.s === i}
              data-next={moving && e.next === i}
              style={{
                background:
                  kind !== "벽" && (layer === "방문" || layer === "가치")
                    ? heat(val, max)
                    : undefined,
              }}
              onClick={() => pick({ i })}
            >
              <span>
                {kind} {i === e?.s && arrows[e.a]}
                {moving && e.next === i && t >= 5 && ` ${e.reward}`}
              </span>
              {layer === "행동 가치" && !closed ? (
                <div className="q-four">
                  {row.map((v, a) => (
                    <b
                      key={arrows[a]}
                      data-active={highlighted(r, i, a)}
                      style={{ background: heat(v, max) }}
                    >
                      {arrows[a]}
                      {fmt(v)}
                    </b>
                  ))}
                </div>
              ) : layer === "방문" || layer === "가치" ? (
                fmt(val)
              ) : layer === "정책" && !closed ? (
                policy(row)
              ) : null}
            </button>
          );
        })}
        {layer === "경로" && (
          <svg viewBox={`0 0 ${n} ${n}`} aria-hidden="true">
            <title>이번 경로</title>
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth=".055"
              strokeDasharray=".09 .055"
              points={r.path.map((i) => `${x(i)},${y(i)}`).join(" ")}
            />
          </svg>
        )}
        <div
          key={layer}
          className="q-agent"
          style={{
            left: `${(x(r.s) / n) * 100}%`,
            top: `${((y(r.s) + (layer === "경로" ? 0 : 0.34)) / n) * 100}%`,
            transitionDuration: `${speed ? Math.min(350, 550 / speed) : 0}ms`,
            background: e?.explore ? "var(--contrast)" : "var(--accent)",
          }}
        />
      </div>
    </div>
  );
}
export function QTable({ r, focus, pick }: ViewProps) {
  const scroll = useFollow(focus.i);
  return (
    <div className="q-scroll" ref={scroll}>
      <table className="article-table">
        <thead>
          <tr>
            <th>행, 열</th>
            {arrows.map((a) => (
              <th key={a}>{a}</th>
            ))}
            <th>방문</th>
          </tr>
        </thead>
        <tbody>
          {r.q.map((row, i) => (
            <tr
              key={coord(r, i)}
              data-cell={i}
              data-current={i === r.s}
              data-selected={i === focus.i}
            >
              <td>
                <button type="button" onClick={() => pick({ i })}>
                  {coord(r, i)} {tile(r.w, i)}
                  {i === r.s && " ●"}
                </button>
              </td>
              {row.map((v, a) => (
                <td key={arrows[a]}>
                  <button
                    type="button"
                    title={String(v)}
                    data-active={highlighted(r, i, a)}
                    aria-pressed={
                      (i === focus.i && a === focus.a) || (i === r.event?.s && a === r.event.a)
                    }
                    onClick={() => pick({ i, a })}
                  >
                    {fmt(v)}
                  </button>
                </td>
              ))}
              <td>{r.visits[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
