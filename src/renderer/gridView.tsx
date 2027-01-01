import { useLayoutEffect, useRef } from "react";
import { arrows, tile } from "../core/grid";
import { best, type Run } from "../core/qLearning";
import { MathText } from "./text";
export const fmt = (n: number) => {
  const rounded = Number(n.toPrecision(4));
  return String(Number.isFinite(rounded) ? rounded : n);
};
function rowText(row: number[], j: number) {
  const value = fmt(row[j]);
  return row.some((v) => v !== row[j] && fmt(v) === value) ? String(row[j]) : value;
}
const policy = (row: number[]) =>
  best(row)
    .map((i) => arrows[i])
    .join("");
export function coord(r: Pick<Run, "w">, i: number) {
  return `(${1 + Math.floor(i / r.w.size)}, ${1 + (i % r.w.size)})`;
}
export function actionEpsilon(r: Run) {
  return (r.event ? r.event.manual : r.manual) ? undefined : (r.event?.epsilon ?? r.epsilon);
}
function explanation(r: Run) {
  const { phase: t, event: e, p } = r;
  const i = e?.s ?? r.s;
  const source = coord(r, i);
  const values = (row: number[]) => row.map((q, a) => arrows[a] + q).join("　");
  if (!t)
    return [
      "관찰 준비",
      r.manual
        ? "방향을 직접 고르거나 계산 단계로 현재 상태부터 확인하세요."
        : "계산 단계로 한 행동을 열거나 한 행동으로 결과까지 진행하세요.",
    ];
  if (t === 1) return ["현재 상태", `s = ${source}`];
  if (!e) return ["행동 가치", `Q(${source}, ·) = ${values(r.q[i])}`];
  const a = arrows[e.a],
    old = e.before[e.a],
    y = e.target,
    d = e.delta;
  const after = r.q[i];
  const next = coord(r, e.next);
  switch (t) {
    case 3:
      if (e.manual) return ["수동 선택", `직접 선택한 방향 ${a}`];
      if (r.evaluating) return ["정책 평가", `최대 행동 ${policy(e.before)} 중 ${a}`];
      return [
        "행동 선택",
        `u = ${e.draw} ${e.explore ? "<" : "≥"} ε = ${e.epsilon} · ${e.explore ? "탐험 ↑→↓←" : `활용 ${policy(e.before)}`} 중 ${a}`,
      ];
    case 4:
      return ["상태 전이", `s ${source} ${a} s′ ${next}${e.blocked ? " · 충돌" : ""}`];
    case 5:
      return ["즉시 보상", `r = ${e.reward} · 누적 ${r.total}`];
    case 6:
      return [
        "다음 최대 가치",
        e.terminal ? "종료 · 미래 가치 0" : `max [${values(e.future)}] = ${e.max}`,
      ];
    case 7:
      return ["TD 목표 y", `y = ${e.reward} + ${p.gamma} × (${e.max}) ≈ ${y}`];
    case 8:
      return ["TD 오차 δ", `δ = ${y} − (${old}) ≈ ${d}`];
    case 9:
      return [
        "Q 갱신",
        r.evaluating
          ? `평가 · ${old} 유지`
          : `${old} + ${p.alpha} × (${d}) ≈ ${after[e.a]}　αδ = ${p.alpha * e.delta}`,
      ];
    default:
      return [
        "최대 행동의 변화",
        `${policy(e.before)} ⇒ ${policy(after)}　·　${a} ${old} → ${after[e.a]}`,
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
  const { event: e, phase: t } = r;
  if (t === 2) return i === r.s;
  if (!e) return false;
  if (t === 6 || t === 7) return !e.terminal && i === e.next && e.future[a] === e.max;
  if (t === 10) return i === e.s && best(r.q[i]).includes(a);
  return (t === 3 || t === 8 || t === 9) && i === e.s && a === e.a;
}
const updateFormula = "Q(s,a)\\gets Q(s,a)+\\alpha[r+\\gamma\\max_b Q(s',b)-Q(s,a)]";
function expression(r: Run) {
  const mark = (tex: string) => `{\\color{#db7725}{${tex}}}`;
  const next = r.event?.terminal ? "0" : "\\max_b Q(s',b)";
  const q = "Q(s,a)";
  switch (r.phase) {
    case 1:
      return mark("s");
    case 2:
      return mark("Q(s,\\cdot)");
    case 3:
      return mark(q);
    case 4:
      return `s\\xrightarrow{a}${mark("s'")}`;
    case 5:
      return mark("r");
    case 6:
      return mark(next);
    case 7:
      return `y=${mark(`r+\\gamma ${next}`)}`;
    case 8:
      return `\\delta=y-${mark(q)}`;
    case 9:
      return r.evaluating ? mark(q) : `${mark("Q_{new}(s,a)")}=Q_{old}(s,a)+\\alpha\\delta`;
    case 10:
      return mark("\\operatorname{argmax}_a Q(s,a)");
    default:
      return updateFormula;
  }
}
export function Formula({ r, focus, pick, hint }: { hint?: string } & ViewProps) {
  const { phase: t, event: e } = r;
  const [label, detail] = explanation(r);
  const source = e?.s ?? r.s;
  const row = r.q[focus.i];
  const a = focus.a;
  const nextFocus = t >= 4 && t <= 7;
  return (
    <div className="q-math">
      <small>
        계산 {t} / 10　·　{label}
      </small>
      <h3>{detail}</h3>
      <p>{hint}</p>
      <small>
        α = {r.p.alpha}　γ = {r.p.gamma}　ε {actionEpsilon(r) ?? "미사용"}
      </small>
      <div className="q-equation">
        <MathText tex={expression(r)} />
      </div>
      <div className="row">
        <button
          type="button"
          aria-pressed={focus.i === source && (!nextFocus || source !== e?.next)}
          onClick={() => pick({ i: source, a: e?.a })}
        >
          s {coord(r, source)} {e && arrows[e.a]}
        </button>
        {e && t >= 4 && (
          <button
            type="button"
            aria-pressed={focus.i === e.next && (nextFocus || source !== e.next)}
            onClick={() => pick({ i: e.next })}
          >
            s′ {coord(r, e.next)} {t >= 5 && `· r ${e.reward}`}
          </button>
        )}
      </div>
      <div className="row">
        {e && t >= 6 && (
          <button type="button" onClick={() => pick({ i: e.next })}>
            {e.terminal ? "종료 후 가치" : "갱신 전 max"} {e.max}
          </button>
        )}
        {e && t >= 7 && <b>y = {e.target}</b>}
        {e && t >= 8 && <b>δ = {e.delta}</b>}
        {e && t >= 9 && (
          <button type="button" onClick={() => pick({ i: e.s, a: e.a })}>
            {r.evaluating ? "평가 Q 유지" : "Q 이전 → 이후"} · {e.before[e.a]} → {r.q[e.s][e.a]}
          </button>
        )}
      </div>
      {e && t >= 9 && (
        <small>
          이번 행동 · {e.reward} + {r.p.gamma} × ({e.max}) ≈ {e.target}　·　
          {e.target} − ({e.before[e.a]}) ≈ {e.delta}
          {!r.evaluating && (
            <>
              　·　{e.before[e.a]} + {r.p.alpha} × ({e.delta}) ≈ {r.q[e.s][e.a]}
            </>
          )}
        </small>
      )}
      {t === 10 && !r.evaluating && (
        <div className="q-equation">
          <MathText tex={updateFormula} />
        </div>
      )}
      {e && t >= 9 && !r.evaluating && (
        <small>
          실제 변화량 {r.q[e.s][e.a] - e.before[e.a]} · 컴퓨터의 수 표현 한계로 아주 작은 보정은
          반영되지 않을 수 있습니다.
        </small>
      )}
      {t >= 2 && (
        <>
          <hr />
          <small>
            선택한 칸 {coord(r, focus.i)} · 현재 Q · 표는 유효 네 자리 근사, 식은 계산값
          </small>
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
                {arrows[j]} {rowText(row, j)}
              </button>
            ))}
          </div>
          {a !== undefined && (
            <small>
              Q({coord(r, focus.i)}, {arrows[a]}) = {row[a]}
            </small>
          )}
        </>
      )}
    </div>
  );
}
export function heat(value: number, max: number) {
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
          const closed = kind === "목표" || kind === "벽";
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
                  {row.map((_, a) => (
                    <b
                      key={arrows[a]}
                      data-active={highlighted(r, i, a)}
                      data-picked={i === focus.i && a === focus.a}
                      style={{ background: heat(row[a], max) }}
                    >
                      {arrows[a]}
                      {rowText(row, a)}
                    </b>
                  ))}
                </div>
              ) : layer === "방문" || layer === "가치" ? (
                fmt(val)
              ) : layer === "정책" && !closed ? (
                policy(t === 9 && e?.s === i ? e.before : row)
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
            background: e?.manual
              ? "var(--manual)"
              : e?.explore
                ? "var(--contrast)"
                : "var(--accent)",
          }}
        />
      </div>
    </div>
  );
}
export function QTable({
  r,
  focus,
  pick,
  sources,
}: ViewProps & { sources?: (string | undefined)[] }) {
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
            <th>{sources ? "출처" : "방문"}</th>
          </tr>
        </thead>
        <tbody>
          {r.q.map((row, i) => (
            <tr
              key={coord(r, i)}
              data-cell={i}
              data-current={!sources && i === r.s}
              data-selected={i === focus.i}
            >
              <td>
                <button type="button" onClick={() => pick({ i })}>
                  {coord(r, i)} {tile(r.w, i)}
                  {!sources && i === r.s && " ●"}
                </button>
              </td>
              {row.map((v, a) => (
                <td key={arrows[a]}>
                  <button
                    type="button"
                    title={sources && !sources[i] ? undefined : String(v)}
                    data-active={highlighted(r, i, a)}
                    aria-pressed={i === focus.i && a === focus.a}
                    onClick={() => pick({ i, a })}
                  >
                    {sources && !sources[i] ? "—" : rowText(row, a)}
                  </button>
                </td>
              ))}
              <td>{sources ? (sources[i] ?? "—") : r.visits[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
