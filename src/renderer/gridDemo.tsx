import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Block } from "../core/content";
import { arrows, move, tile, original as world } from "../core/grid";
import { advanceGrid, best, choose, create, defaults } from "../core/qLearning";
import { type Estimates, origins, sampleValues } from "../core/valueExperiment";
import {
  begin,
  contributions,
  evaluatePolicy,
  goalTiming,
  normalizeWeights,
  previewMove,
  rewindPolicy,
  takeStep,
  tryWall,
  type WalkState,
  type WalkStep,
  weightFor,
} from "../core/walk";
import { coord, type Focus, Formula, fmt, focusOf, heat, QTable } from "./gridView";
import { useGridKeys } from "./useGridKeys";
import { ValueResults } from "./valueResults";
import "./gridDemo.css";

type Kind = NonNullable<Block["gridDemo"]>;
const titles: Record<Kind, string> = {
  interaction: "에이전트와 환경이 주고받는 것",
  markov: "같은 행동, 두 가지 결과",
  return: "보상이 한 걸음 늦어지면",
  policy: "행동 확률과 실제 선택 횟수",
  values: "행동 가치에서 상태 가치로",
  table: "지도의 한 칸과 표의 한 행",
  bellman: "같은 다음 칸, 두 가지 선택 규칙",
  td: "예측에서 목표까지",
  exploration: "탐험과 활용으로 나뉘는 확률",
  update: "한 번의 경험으로 바뀌는 항",
  convergence: "같은 목표를 반복해서 학습하면",
};
const directions = ["위로", "오른쪽으로", "아래로", "왼쪽으로"];
const point = (i: number) => coord({ w: world }, i);
const sumText = (values: number[]) =>
  values.map((v, i) => (i === 0 ? fmt(v) : v < 0 ? ` − ${fmt(-v)}` : ` + ${fmt(v)}`)).join("");
const maxActions = (row: number[]) =>
  best(row)
    .map((a) => arrows[a])
    .join("");
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

type ValueSession = {
  start: number;
  cells: Estimates;
  weights: number[];
  local: Record<number, number[]>;
  gamma: number;
  rng: number;
};
export type GridMemory = { routes: Map<Kind, WalkState>; values?: ValueSession };
const walking: Kind[] = ["interaction", "return", "markov", "policy", "values"];
export function GridDemo({ kind, memory }: { kind: Kind; memory: GridMemory }) {
  const [version, reset] = useState(0);
  if (walking.includes(kind))
    return (
      <section className="demo" data-demo={kind}>
        <Walk kind={kind} memory={memory} />
      </section>
    );
  return (
    <section className="demo" data-demo={kind}>
      <div className="row heading">
        <div>
          <small>직접 해 보기</small>
          <h2>{titles[kind]}</h2>
        </div>
        <button type="button" onClick={() => reset(version + 1)}>
          다시 시작
        </button>
      </div>
      <div key={version}>
        {kind === "table" ? (
          <TableDemo session={memory.values} />
        ) : kind === "update" ? (
          <UpdateDemo />
        ) : kind === "td" ? (
          <Difference />
        ) : kind === "convergence" ? (
          <Convergence />
        ) : (
          <Actions kind={kind} />
        )}
      </div>
    </section>
  );
}

function MapView({
  estimates,
  map = world,
  position,
  previous,
  select,
  landing,
  policy,
  feedback,
}: {
  estimates?: Estimates;
  map?: typeof world;
  feedback?: WalkStep;
  position: number;
  previous?: number;
  select?: (i: number) => void;
  landing?: number;
  policy?: string[];
}) {
  return (
    <div className="q-grid demo-map">
      {Array.from({ length: world.size ** 2 }, (_, i) => {
        const tag = tile(map, i);
        const cell = estimates?.[i];
        const value = cell && cell.policy.sum / cell.n;
        const closed = tag === "목표" || tag === "위험" || tag === "벽";
        const label = (
          <>
            <span>
              {tag}
              {tag === "목표" ? " +10" : tag === "위험" ? " −10" : ""}
            </span>
            {!closed && policy?.[i]}
            {value !== undefined && (!feedback || position !== i) && (
              <strong>{Number(value.toFixed(2))}</strong>
            )}
            {feedback?.wall?.cell === i && (
              <i
                key={feedback.step}
                className={feedback.blocked ? "wall-hit" : "wall-break"}
                aria-hidden="true"
              />
            )}
          </>
        );
        const attrs = {
          "data-cell": i,
          style: value === undefined ? undefined : { background: heat(value, 10) },
          title: cell && value !== undefined ? `V ≈ ${fmt(value)} · ${cell.n}회` : undefined,
          "data-kind": tag,
          "data-source": i === previous,
          "data-next": i === landing,
          "aria-label": `칸 ${point(i)} ${tag}${value === undefined ? "" : ` V ${fmt(value)}`}`,
        };
        return select && !closed && !world.walls.includes(i) ? (
          <button
            key={point(i)}
            type="button"
            {...attrs}
            aria-pressed={position === i}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ) : (
          <div className="fixed" aria-current={policy && position === i} key={point(i)} {...attrs}>
            {label}
          </div>
        );
      })}
      {!policy && (feedback || !estimates?.[position]) && (
        <div
          className="robot"
          style={{
            left: `${(position % 5) * 20 + 10}%`,
            top: `${Math.floor(position / 5) * 20 + 12}%`,
          }}
        >
          {feedback && (
            <span
              aria-hidden="true"
              className="walk-reward"
              key={feedback.step}
              data-positive={feedback.reward > 0}
            >
              {signed(feedback.reward)}
            </span>
          )}
          <svg viewBox="0 0 36 36" role="img" aria-label={`에이전트 ${point(position)}`}>
            <title>에이전트</title>
            <path d="M18 4V12M10 30v4M26 30v4" stroke="currentColor" strokeWidth="4" />
            <circle cx="18" cy="4" r="3" fill="currentColor" />
            <rect x="2" y="9" width="32" height="22" rx="8" fill="currentColor" />
            <rect x="7" y="14" width="22" height="11" rx="5" fill="var(--paper)" />
            <circle cx="13" cy="19" r="2.5" fill="currentColor" />
            <circle cx="23" cy="19" r="2.5" fill="currentColor" />
          </svg>
        </div>
      )}
    </div>
  );
}
function Walk({ kind, memory }: { kind: Kind; memory: GridMemory }) {
  const mdp = kind === "markov";
  const values = kind === "values";
  const policy = kind === "policy" || values;
  const { routes } = memory;
  const saved = values ? memory.values : undefined;
  const [first, setFirst] = useState<number>();
  const [cells, setCells] = useState<Estimates>(saved?.cells ?? {});
  const [invalid, setInvalid] = useState<number>();
  const returns = kind === "return" || policy;
  const detailed = !mdp;
  const [chance, setChance] = useState(50);
  const panel = useRef<HTMLDivElement>(null);
  const [state, setWalk] = useState(() =>
    begin(values ? (saved?.start ?? 3) : mdp ? 21 : kind === "return" ? 2 : world.start),
  );
  const { position, last, history } = state;
  const [prior] = useState(() =>
    Array.from(routes)
      .reverse()
      .find(([k]) => walking.indexOf(k) < walking.indexOf(kind)),
  );
  const [attempt, setAttempt] = useState(0);
  const [action, setAction] = useState(0);
  const [gamma, setGamma] = useState(saved?.gamma ?? 0.9);
  const [weights, setWeights] = useState(saved?.weights ?? [1, 1, 1, 1]);
  const [local, setLocal] = useState<Record<number, number[]>>(saved?.local ?? {});
  const [running, play] = useState(false);
  const batchRng = useRef(saved?.rng ?? defaults.seed);
  useEffect(() => {
    if (values)
      memory.values = { start: state.start, cells, weights, local, gamma, rng: batchRng.current };
  }, [values, memory, state.start, cells, weights, local, gamma]);
  const [batch, setBatch] = useState<ReturnType<typeof evaluatePolicy>>();
  const probabilities = normalizeWeights(local[position] ?? weights);
  const finished = last?.terminal || (detailed && history.length === defaults.limit);
  const outcomes =
    mdp && !finished ? arrows.map((_, a) => previewMove(state.world, position, a)) : undefined;
  useEffect(() => {
    if (policy || mdp) return;
    routes.delete(kind);
    if (history.length) routes.set(kind, state);
  }, [kind, policy, mdp, routes, state, history]);
  function clearBatch() {
    batchRng.current = defaults.seed;
    if (values) {
      setCells({});
      setInvalid(undefined);
    }
    setBatch(undefined);
  }
  function start(next: WalkState, restarting = false) {
    play(false);
    setAction(0);
    setAttempt((n) => n + 1);
    if (values) {
      setInvalid(undefined);
      if (restarting) setCells({});
    } else if (restarting) setBatch(undefined);
    else clearBatch();
    setWalk(mdp || restarting ? { ...next, rng: state.rng } : next);
  }
  function walk(a: number) {
    play(false);
    setWalk((prev) => takeStep(prev, a, detailed, mdp ? chance / 100 : undefined));
    if (mdp) setAction(a);
  }
  function stepPolicy() {
    setWalk((prev) => {
      const row = normalizeWeights(local[prev.position] ?? weights);
      return row ? takeStep(prev, !prev.last && first !== undefined ? first : row, true) : prev;
    });
  }
  const valuePanel = useRef<HTMLDivElement>(null);
  function estimate(all: boolean) {
    play(false);
    const next = sampleValues(
      cells,
      all ? origins : [state.start],
      weights,
      local,
      gamma,
      batchRng.current,
    );
    setInvalid(next.invalid);
    if (next.cells) {
      batchRng.current = next.rng;
      setCells(next.cells);
      if (!all)
        requestAnimationFrame(() => valuePanel.current?.scrollIntoView({ block: "nearest" }));
    }
  }
  function chooseFirst(action?: number) {
    setFirst(action);
    start(begin(state.start));
  }
  const canPlay = !finished && !!probabilities;
  function control(command: "toggle" | "step" | "batch" | "back") {
    play(command === "toggle" && !running && canPlay);
    if (command === "step") stepPolicy();
    if (command === "back") setWalk(rewindPolicy);
    if (command === "batch" && values) estimate(false);
    else if (command === "batch") {
      const result = evaluatePolicy(state.start, weights, local, gamma, batchRng.current);
      if (result.rng !== undefined) batchRng.current = result.rng;
      setBatch(result);
    }
  }
  const tick = useEffectEvent(stepPolicy);
  useEffect(() => {
    if (!running) return;
    if (!canPlay) {
      play(false);
      return;
    }
    const timer = window.setInterval(tick, 650);
    return () => window.clearInterval(timer);
  }, [running, canPlay]);
  function restart() {
    start(begin(state.start), true);
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }
  useGridKeys(
    policy || !finished,
    (a) => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "nearest" });
      if (policy) control((["toggle", "step", "batch", "back"] as const)[a]);
      else walk(a);
    },
    restart,
  );
  const terms = returns ? contributions(history, gamma) : [];
  const selected = cells[state.start];
  const result = returns ? terms.reduce((a, b) => a + b, 0) : (last?.total ?? 0);
  const gain = last?.success ? (returns ? terms[terms.length - 1] : last.reward) : 0;
  return (
    <>
      <div className="row heading">
        <div>
          <small>직접 해 보기</small>
          <h2>{titles[kind]}</h2>
        </div>
        <button type="button" onClick={restart} aria-keyshortcuts="Space">
          다시 시작
        </button>
      </div>
      {values && (
        <>
          <div className="row">
            <button type="button" aria-pressed={first === undefined} onClick={() => chooseFirst()}>
              상태 가치 V
            </button>
            <button
              type="button"
              aria-pressed={first !== undefined}
              onClick={() => chooseFirst(first ?? 1)}
            >
              행동 가치 Q
            </button>
            <button type="button" onClick={() => estimate(true)}>
              전체 지도 평가
            </button>
          </div>
          {first !== undefined && (
            <div className="row">
              <b>첫 행동 고정</b>
              {arrows.map((d, i) => (
                <button
                  type="button"
                  aria-pressed={first === i}
                  key={d}
                  onClick={() => chooseFirst(i)}
                >
                  {d}
                </button>
              ))}
            </div>
          )}
          <p>
            {first === undefined
              ? "첫 행동부터 정책이 선택합니다."
              : `첫 행동만 ${arrows[first]}로 고정하고 두 번째부터 정책을 따릅니다.`}{" "}
            지도에서 출발 칸을 고르고 ↓로 평가하세요.
          </p>
        </>
      )}
      {returns && !values && prior && (
        <div className="row">
          <button
            type="button"
            onClick={() => {
              const [, route] = prior;
              const last = route.history.at(-1);
              if (last) start({ ...route, last, position: last.next });
            }}
          >
            앞 절 경로 가져오기
          </button>
          <small>
            1.{walking.indexOf(prior[0]) + 1} · {point(prior[1].start)}부터{" "}
            {prior[1].history.length}걸음
          </small>
        </div>
      )}
      <div ref={panel} tabIndex={-1} className="walk">
        <div className="scoreboard">
          <div>
            이동 횟수 <b>{last?.step ?? 0}회</b>
            {detailed && <small>한도 {defaults.limit}회</small>}
          </div>
          <div>
            감점 <b className="penalty">{fmt(result - gain)}점</b>
          </div>
          <div>
            득점 <b className="gain">{signed(gain)}점</b>
          </div>
          <div>
            결과 <b className="score">{fmt(result)}점</b>
          </div>
        </div>
        <div className="demo-split">
          <div>
            <MapView
              estimates={values ? cells : undefined}
              map={state.world}
              position={position}
              previous={last?.from}
              feedback={last}
              select={
                mdp || returns
                  ? (i) => {
                      start(begin(i));
                    }
                  : undefined
              }
              landing={
                outcomes?.[action].open?.next ?? outcomes?.[action].normal.next ?? last?.next
              }
            />
            {values && (
              <small>
                {selected
                  ? "숫자는 추정 V입니다. 초록은 양수, 주황은 음수입니다. 칸을 눌러 행동별 Q를 확인하세요."
                  : "전체 지도 평가를 누르면 이동 가능한 칸마다 상태 가치가 표시됩니다."}
              </small>
            )}
            {!values && (mdp || returns) && (
              <small>지도에서 빈칸이나 출발 칸을 고르면 그곳에서 0점으로 새로 시작합니다.</small>
            )}
          </div>
          <div>
            {mdp && (
              <>
                <Slider
                  name="벽 파괴 확률 (%)"
                  value={chance}
                  max={100}
                  step={1}
                  set={(p) => {
                    setChance(p);
                    setWalk((prev) => ({ ...prev, attempts: 0, broken: 0 }));
                  }}
                />
                <small>
                  남은 벽 {state.world.walls.length}개 · {state.attempts}회 시도 · {state.broken}회
                  성공 · 성공률 {rate(state.broken, state.attempts)}
                </small>
              </>
            )}
            {policy && (
              <>
                {!finished && (
                  <>
                    <b>
                      {point(position)} {local[position] ? "이 칸의 정책" : "기본 정책"}
                      {first !== undefined && !last && " · 첫 행동은 고정"}
                    </b>
                    {probabilities ? (
                      <p>
                        {probabilities.map((p, i) => `${arrows[i]} ${fmt(100 * p)}%`).join("　")}
                      </p>
                    ) : (
                      <p role="alert">
                        이 칸의 비중 합이 0입니다. 한 방향 이상의 비중을 올려 주세요.
                      </p>
                    )}
                  </>
                )}
                <div className="policy-buttons">
                  <button type="button" disabled={!last} onClick={() => control("back")}>
                    ← 이전 스텝
                  </button>
                  <button
                    type="button"
                    className="primary"
                    disabled={!canPlay}
                    onClick={() => control("step")}
                  >
                    → 한 스텝
                  </button>
                  <button type="button" disabled={!canPlay} onClick={() => control("toggle")}>
                    ↑ {running ? "일시정지" : "재생"}
                  </button>
                  <button type="button" onClick={() => control("batch")}>
                    ↓ 100회 실행
                  </button>
                </div>
                <small>
                  ←로 되감으면 같은 난수를 다시 씁니다. 스페이스바로 다시 시작하면 다음 난수를
                  뽑습니다.
                </small>
              </>
            )}
            {returns && (
              <>
                <Slider
                  name="할인율 γ"
                  value={gamma}
                  set={(v) => {
                    setGamma(v);
                    clearBatch();
                  }}
                />
                {kind === "return" && <GoalDelay state={state} gamma={gamma} walk={walk} />}
              </>
            )}
            {!mdp && !returns && (
              <div className="exchange">
                <b>에이전트</b>
                <div>
                  <span>행동 {last ? arrows[last.action] : "선택"} ⟶</span>
                  <span>⟵ 보상 {last ? signed(last.reward) : "?"}</span>
                </div>
                <b>환경</b>
              </div>
            )}
            {!policy && (
              <>
                <div className={mdp || returns ? "row walk-directions" : "pad"}>
                  {arrows.map((d, a) => (
                    <button
                      key={d}
                      type="button"
                      aria-label={`${directions[a]} 이동`}
                      disabled={finished}
                      onClick={() => walk(a)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <small>
                  {finished
                    ? "다시 시작을 눌러 한 번 더 움직여 보세요."
                    : "방향키 또는 버튼으로 직접 이동하세요."}{" "}
                  · 스페이스바로 다시 시작
                </small>
              </>
            )}
            <output>
              {last ? (
                <>
                  {last.wall && (
                    <>
                      {last.blocked ? "벽 파괴 실패" : "벽 파괴 성공"} · u = {last.wall.draw}{" "}
                      {last.blocked ? "≥" : "<"} {last.wall.chance}
                      <br />
                    </>
                  )}
                  {policy &&
                    (last.draw === undefined ? (
                      values ? (
                        "첫 행동 고정 · "
                      ) : (
                        "가져온 경로 · "
                      )
                    ) : (
                      <>
                        정책 · u = {last.draw} · {arrows[last.action]}{" "}
                        {fmt(100 * (last.probabilities?.[last.action] ?? 0))}%<br />
                      </>
                    ))}
                  {detailed ? "s " : ""}
                  {point(last.from)} {arrows[last.action]} {detailed ? "s′ " : ""}
                  {point(position)} ·{" "}
                  {last.terminal
                    ? `${tile(world, position)} 도착 · 종료`
                    : finished
                      ? "이동 한도 도달"
                      : last.blocked
                        ? "막혀서 제자리"
                        : "이동 성공"}{" "}
                  · 보상 {signed(last.reward)}점
                </>
              ) : (
                `현재 위치 ${point(position)}`
              )}
            </output>
            {last?.probabilities && last.draw !== undefined && (
              <>
                <div className="policy-strip" aria-hidden="true">
                  {last.probabilities.map((p, i) => (
                    <span
                      key={arrows[i]}
                      data-picked={last.action === i}
                      style={{ width: `${100 * p}%` }}
                    >
                      {p > 0 ? arrows[i] : ""}
                    </span>
                  ))}
                  <i style={{ left: `${100 * last.draw}%` }} />
                </div>
                <small>
                  직전 칸의 행동 확률을 0부터 1까지 이어 놓았습니다. 세로선은 추첨한 난수 u입니다.
                </small>
              </>
            )}
            {last?.wall && (
              <small>0 이상 1 미만의 난수 u가 시도 당시의 파괴 확률보다 작으면 성공합니다.</small>
            )}
            {outcomes && (
              <>
                <small>다음 행동 미리보기 · 방향을 선택하면 전이 확률이 보입니다.</small>
                <div className="row preview-actions">
                  {outcomes.map(({ normal, open }, a) => (
                    <button
                      type="button"
                      key={arrows[a]}
                      aria-pressed={action === a}
                      onClick={() => setAction(a)}
                    >
                      {arrows[a]} {open ? "벽" : normal.blocked ? "경계" : point(normal.next)}
                    </button>
                  ))}
                </div>
                <div className="branches">
                  <b>
                    s {point(position)}
                    <br />
                    {arrows[action]}
                  </b>
                  <div>
                    {outcomes[action].open && (
                      <output>
                        파괴 성공 · {chance}% → {point(outcomes[action].open.next)} ·{" "}
                        {signed(outcomes[action].open.reward)}
                      </output>
                    )}
                    <output>
                      {outcomes[action].open
                        ? "파괴 실패"
                        : outcomes[action].normal.blocked
                          ? "경계"
                          : tile(state.world, outcomes[action].normal.next) || "이동"}{" "}
                      · {outcomes[action].open ? 100 - chance : 100}% →{" "}
                      {point(outcomes[action].normal.next)} ·{" "}
                      {signed(outcomes[action].normal.reward)}
                    </output>
                  </div>
                </div>
              </>
            )}
            {!mdp && (
              <small>
                {returns
                  ? "목표 보상만 할인합니다. 이동 −0.1점과 위험 −10점은 그대로 반영합니다."
                  : "막혀도 한 스텝입니다. 이동 기록에는 실제로 받은 점수를 표시합니다."}
              </small>
            )}
          </div>
        </div>
      </div>
      {mdp && <WallTrials key={`${attempt}-${chance}`} chance={chance} />}
      {policy && (
        <>
          {values && (
            <>
              <small>
                출발 칸마다 정책을 처음부터 따른 경로 100개와 첫 행동을 고정한 경로를 방향별로
                100개씩 평가합니다. 목표, 위험 또는 100걸음에서 끝납니다. 정책은 바뀌지 않습니다.
              </small>
              {invalid !== undefined && (
                <p role="alert">
                  {point(invalid)}의 비중 합이 0입니다. 해당 칸을 선택해 조정하세요.
                </p>
              )}
              {selected && (
                <div ref={valuePanel}>
                  <ValueResults estimate={selected} start={state.start} first={first} />
                </div>
              )}
            </>
          )}
          {batch && <PolicyResults batch={batch} start={state.start} />}
          <PolicyControls
            {...{ position, weights, local, history, finished, values }}
            change={(next, overrides) => {
              play(false);
              clearBatch();
              setWeights(next);
              setLocal(overrides);
            }}
          />
        </>
      )}
      {returns && history.length > 0 && (
        <Discount terms={history} gamma={gamma} discounted={terms} />
      )}
      {detailed && history.length > 0 && (
        <div className="walk-log">
          <table className="article-table">
            <caption>이동 기록 · 최근 스텝부터</caption>
            <thead>
              <tr>
                <th>스텝</th>
                <th>상태 s</th>
                <th>행동 a</th>
                <th>보상 r</th>
                {values && (
                  <>
                    <th>가중치</th>
                    <th>반영 점수</th>
                  </>
                )}
                <th>다음 상태 s′</th>
                <th>{returns ? "누적 점수(할인 전)" : "누적 점수"}</th>
              </tr>
            </thead>
            <tbody>
              {history.toReversed().map((e) => (
                <tr key={e.step}>
                  <td>{e.step}</td>
                  <td>{point(e.from)}</td>
                  <td>
                    {policy && (e.draw === undefined ? (values ? "고정 " : "가져옴 ") : "정책 ")}
                    {arrows[e.action]}
                  </td>
                  <td>{signed(e.reward)}</td>
                  {values && (
                    <>
                      <td>{fmt(weightFor(e.success, e.step, gamma))}</td>
                      <td>{fmt(terms[e.step - 1])}</td>
                    </>
                  )}
                  <td>
                    {point(e.next)} {e.blocked ? "충돌" : tile(world, e.next)}
                  </td>
                  <td>{fmt(e.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Slider({
  name,
  value,
  set,
  min = 0,
  max = 1,
  step = 0.01,
}: {
  name: string;
  value: number;
  set: (v: number) => void;
  min?: number;
  max?: number;
  step?: number | "any";
}) {
  return (
    <label>
      {name} <strong>{step === "any" ? fmt(value) : value}</strong>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
}
function RowEdit({ row, set, name }: { row: number[]; set: (r: number[]) => void; name: string }) {
  return (
    <div className="knobs">
      {row.map((v, a) => (
        <Slider
          key={arrows[a]}
          name={`${arrows[a]} ${name}`}
          value={v}
          min={name === "비중" ? 0 : -10}
          max={10}
          step={1}
          set={(n) => set(row.with(a, n))}
        />
      ))}
    </div>
  );
}
function TableDemo({ session }: { session?: ValueSession }) {
  const {
    start = 3,
    cells = {},
    weights = [1, 1, 1, 1],
    local = {},
    gamma = 0.9,
    rng = defaults.seed,
  } = session ?? {};
  const [focus, pick] = useState<Focus>({
    i: cells[start] ? start : (origins.find((i) => cells[i]) ?? start),
  });
  const [samples, setSamples] = useState<Estimates>(cells);
  const [edits, edit] = useState<Partial<Record<number, number[]>>>({});
  const [invalid, warn] = useState<number>();
  const run = create();
  const sources = run.q.map((_, i) => {
    const sample = samples[i];
    if (!sample) return undefined;
    run.q[i] = edits[i] ?? sample.actions.map((t) => t.sum / sample.n);
    return edits[i] ? "수정" : cells[i] ? "1.5" : "1.6";
  });
  const { i } = focus;
  const row = run.q[i];
  const sample = samples[i];
  function evaluate() {
    const next = sampleValues(samples, [i], weights, local, gamma, rng);
    warn(next.invalid);
    if (next.cells) setSamples(next.cells);
  }
  const select = (f: Focus) => {
    pick(f);
    warn(undefined);
  };
  return (
    <>
      <p>
        1.5절에서 평가한 칸은 각 방향의 평균 리턴을 가져옵니다. —는 값이 없는 자리입니다. 지도
        화살표는 현재 행에서 가장 큰 Q를 가진 방향입니다.
      </p>
      <div className="demo-split">
        <MapView
          position={i}
          policy={run.q.map((r, j) => (sources[j] ? maxActions(r) : ""))}
          select={(i) => select({ i })}
        />
        <div className="demo-table">
          <QTable r={run} focus={focus} pick={select} sources={sources} />
        </div>
      </div>
      {!origins.includes(i) ? (
        <output>
          {point(i)} · {tile(world, i)} 칸에서는 행동을 고르지 않습니다. 다른 칸을 선택하세요.
        </output>
      ) : !sample ? (
        <>
          <p>
            {point(i)} · 아직 평가하지 않았습니다. {session ? "1.5절의 정책" : "균등 정책"}과 할인율{" "}
            {gamma}로 첫 방향별 평균 리턴을 구해 보세요.
          </p>
          <button type="button" onClick={evaluate}>
            이 칸 100회 평가
          </button>
          {invalid !== undefined && (
            <p role="alert">1.5절에서 {point(invalid)}의 비중 합을 0보다 크게 설정하세요.</p>
          )}
        </>
      ) : (
        <>
          <p>
            {point(i)} · {cells[i] ? "1.5" : "1.6"}절에서 방향별 {sample.n}회 평가 · γ = {gamma}{" "}
            {edits[i] && "· 직접 수정한 값으로 비교 중"}
          </p>
          <div className="knobs">
            {row.map((v, a) => (
              <div key={arrows[a]}>
                <Slider
                  name={`${arrows[a]} Q`}
                  value={v}
                  min={world.loss + (defaults.limit - 1) * world.cost}
                  max={world.prize}
                  step="any"
                  set={(n) => edit({ ...edits, [i]: row.with(a, n) })}
                />
                <small>
                  π {fmt(sample.probabilities[a] * 100)}% · 추정{" "}
                  {fmt(sample.actions[a].sum / sample.n)}
                </small>
              </div>
            ))}
          </div>
          <output className="row">
            <b>
              정책 가중평균 ≈ {fmt(row.reduce((sum, q, a) => sum + sample.probabilities[a] * q, 0))}
            </b>
            <b>최댓값 {fmt(Math.max(...row))}</b>
            <b>최대 행동 {maxActions(row)}</b>
          </output>
          <button
            type="button"
            onClick={() => edit({ ...edits, [i]: row.map(() => Math.max(...row)) })}
          >
            네 방향 동률 만들기
          </button>{" "}
          {edits[i] && (
            <button type="button" onClick={() => edit({ ...edits, [i]: undefined })}>
              추정값 복원
            </button>
          )}
        </>
      )}
    </>
  );
}
function GoalDelay({
  state,
  gamma,
  walk,
}: {
  state: WalkState;
  gamma: number;
  walk: (a: number) => void;
}) {
  const timing = goalTiming(state, gamma);
  if (!timing)
    return (
      <p>
        {state.last?.terminal
          ? "위험에 도착해 목표 보상을 받지 못했습니다."
          : "남은 걸음으로는 목표에 닿을 수 없습니다."}
      </p>
    );
  const { earliest, arrival, direct, current } = timing;
  const delay = arrival - earliest;
  const done = state.last?.success;
  const blocked = arrows.findIndex((_, a) => move(world, state.position, a).blocked);
  return (
    <div className="goal-delay">
      <b>목표 +{world.prize}점이 출발 시점의 결과에 더해지는 값</b>
      {[
        [earliest, direct],
        [arrival, current],
      ].map(([step, value], i) => (
        <div className="goal-bar" key={i === 0 ? "direct" : "current"}>
          <span>
            {i === 0 ? "최단" : done ? "실제" : "예상"} · {step}걸음
          </span>
          <div>
            <i style={{ width: `${(100 * value) / world.prize}%` }} />
          </div>
          <b>{fmt(value)}</b>
        </div>
      ))}
      <small>
        {!done && "지금부터 최단 경로로 가면 "}
        {world.prize} × {gamma}
        <sup>{arrival - 1}</sup> ≈ {fmt(current)}
        {delay > 0 && (
          <>
            {" "}
            · {delay}걸음 지연 ·{" "}
            {direct === current ? "변화 없음" : `${fmt(direct - current)} 감소`}
          </>
        )}
      </small>
      {!done && blocked >= 0 && arrival < defaults.limit && (
        <button type="button" onClick={() => walk(blocked)}>
          {arrows[blocked]} 부딪혀 한 걸음 늦추기
        </button>
      )}
      {done && <small>이동 비용까지 합한 값이 점수판의 결과입니다.</small>}
    </div>
  );
}

function Discount({
  terms,
  gamma,
  discounted,
}: {
  terms: WalkStep[];
  gamma: number;
  discounted: number[];
}) {
  const timeline = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = timeline.current;
    if (el && terms.length) el.scrollLeft = el.scrollWidth;
  }, [terms]);
  const zero = terms.at(-1)?.success ? 120 : 0;
  const scale = terms.at(-1)?.terminal ? 12 : 1200;
  return (
    <>
      <small>
        회색은 받은 보상, 초록색과 주황색은 계산에 반영한 값입니다. 기준선 아래는 음의 보상입니다.
      </small>
      <div className="timeline" ref={timeline}>
        {terms.map(({ step, reward }, i) => (
          <div key={step}>
            <div className="bars" style={{ backgroundPositionY: zero }}>
              {[reward, discounted[i]].map((n, j) => (
                <span
                  key={j === 0 ? "raw" : "discount"}
                  style={{
                    height: Math.abs(n) * scale,
                    top: n < 0 ? zero : zero - n * scale,
                    background:
                      j === 0 ? "var(--muted)" : n < 0 ? "var(--contrast)" : "var(--accent)",
                  }}
                />
              ))}
            </div>
            <small>{step}걸음</small>
            <small>
              {reward} × {fmt(weightFor(terms[i].success, step, gamma))}
            </small>
            <b>{fmt(discounted[i])}</b>
          </div>
        ))}
      </div>
      <output>
        {terms.at(-1)?.terminal ? "결과" : "부분합"} ≈ {sumText(discounted)} ≈{" "}
        {fmt(discounted.reduce((a, b) => a + b, 0))}
      </output>
    </>
  );
}

function Actions({ kind }: { kind: Kind }) {
  const [q, setQ] = useState(kind === "exploration" ? [0, 4, 1, 0] : [4, 2, 0, -2]);
  const [epsilon, setEpsilon] = useState(0.2);
  const max = best(q);
  const probabilities = q.map(
    (_, a) => epsilon / 4 + (max.includes(a) ? (1 - epsilon) / max.length : 0),
  );
  const mean = q.reduce((sum, v) => sum + v, 0) / q.length;
  return (
    <>
      <RowEdit row={q} set={setQ} name="Q" />
      {kind === "exploration" && (
        <>
          <Slider name="탐험 확률 ε" value={epsilon} set={setEpsilon} />
          <p>활용 후보 {maxActions(q)} · 탐험할 때는 네 방향 모두 같은 확률입니다.</p>
        </>
      )}
      {kind === "bellman" ? (
        <div className="branches">
          <b>
            즉시 보상 −0.1
            <br />γ = 0.9
          </b>
          <div>
            <output>
              균등 선택 · 평균 {fmt(mean)}
              <br />
              −0.1 + 0.9 × ({fmt(mean)}) ≈ {fmt(-0.1 + 0.9 * mean)}
            </output>
            <output>
              최대 선택 {maxActions(q)} · 최댓값 {Math.max(...q)}
              <br />
              −0.1 + 0.9 × ({Math.max(...q)}) ≈ {fmt(-0.1 + 0.9 * Math.max(...q))}
            </output>
          </div>
        </div>
      ) : (
        <Samples
          key={[...q, epsilon].join()}
          probabilities={probabilities}
          q={q}
          epsilon={epsilon}
        />
      )}
    </>
  );
}

function Samples({
  probabilities,
  q,
  epsilon,
}: {
  probabilities: number[];
  q: number[];
  epsilon: number;
}) {
  const [sample, set] = useState({ rng: defaults.seed, counts: [0, 0, 0, 0], last: "" });
  const n = sample.counts.reduce((a, b) => a + b, 0);
  function draw(count: number) {
    const next = { ...sample, counts: sample.counts.slice(), epsilon };
    for (let i = 0; i < count; i++) {
      const { a, draw, explore } = choose(next, q);
      next.last = `u = ${draw} ${explore ? "<" : "≥"} ${epsilon} · ${explore ? "탐험" : "활용"} ${arrows[a]}`;
      next.counts[a]++;
    }
    set(next);
  }
  return (
    <>
      <div className="row">
        <button className="primary" type="button" onClick={() => draw(1)}>
          한 번 뽑기
        </button>
        <button type="button" onClick={() => draw(100)}>
          100번 뽑기
        </button>
        <b>총 {n}회</b>
      </div>
      <small>
        초록 막대는 정책 확률, 주황 막대는 실제 비율입니다. 조건을 바꾸면 집계를 다시 시작합니다.
      </small>
      {probabilities.map((p, i) => (
        <div className="frequency" key={arrows[i]}>
          <b>
            {arrows[i]} {fmt(p * 100)}%
          </b>
          <div>
            <i style={{ width: `${p * 100}%` }} />
            <i style={{ width: n ? `${(sample.counts[i] / n) * 100}%` : 0 }} />
          </div>
          <span>
            {sample.counts[i]}회 {n ? `· ${fmt((sample.counts[i] / n) * 100)}%` : ""}
          </span>
        </div>
      ))}
      {n > 0 && <output>마지막 추첨 · {sample.last}</output>}
    </>
  );
}
function Difference() {
  const [alpha, set] = useState(0.2);
  const [target, setTarget] = useState(3.5);
  const delta = target - 2;
  const value = 2 + alpha * delta;
  return (
    <>
      <div className="row">
        <Slider name="학습률 α" value={alpha} set={set} />
        <Slider name="TD 목표 y" value={target} set={setTarget} max={4} step={0.1} />
      </div>
      <small>회색 점은 이전 예측 2, 빈 원은 목표, 초록 점은 새 예측입니다.</small>
      <svg
        className="plot"
        viewBox="0 0 500 108"
        role="img"
        aria-label={`예측 2에서 목표 ${target} 쪽으로 이동한 새 예측 ${fmt(value)}`}
      >
        <title>TD 오차의 일부 반영</title>
        <path d="M50 55H450" stroke="var(--line)" strokeWidth="3" />
        {[0, 1, 2, 3, 4].map((t) => (
          <text key={t} x={50 + t * 100} y={78}>
            {t}
          </text>
        ))}
        <path
          d={`M250 55H${50 + target * 100}`}
          stroke="var(--contrast)"
          strokeDasharray="4 3"
          strokeWidth="3"
        />
        <path d={`M250 55H${50 + value * 100}`} stroke="var(--accent)" strokeWidth="5" />
        <circle cx="250" cy="55" r="6" fill="var(--muted)" />
        <circle
          cx={50 + target * 100}
          cy="55"
          r="9"
          stroke="var(--contrast)"
          fill="none"
          strokeWidth="2"
        />
        <circle cx={50 + value * 100} cy="55" r="6" fill="var(--accent)" />
        <text x={50 + value * 100} y={30}>
          새 값 {fmt(value)}
        </text>
        <text x={50 + target * 100} y={101}>
          목표 {target}
        </text>
      </svg>
      <output>
        오차 δ ≈ {fmt(delta)}　·　새 예측 2 + {alpha} × ({fmt(delta)}) ≈ {fmt(value)}
      </output>
    </>
  );
}

function UpdateDemo() {
  const scenarios = [
    { name: "목표", s: 3, a: 1 },
    { name: "위험", s: 17, a: 0 },
    { name: "일반 이동", s: 20, a: 1 },
  ];
  const [scenario, select] = useState(scenarios[0]);
  function begin(s: number) {
    const r = create({ ...world, start: s });
    r.manual = true;
    r.q[21] = [4, 2, 0, -2];
    return r;
  }
  const [run, set] = useState(() => begin(scenario.s));
  const [selection, pick] = useState<Focus>();
  const focus = selection ?? focusOf(run);
  const step = (unit: "phase" | "action") => {
    pick(undefined);
    set(
      advanceGrid(
        run,
        unit,
        1,
        run.phase === 2 || (unit === "action" && run.phase < 2) ? scenario.a : undefined,
      ),
    );
  };
  return (
    <>
      <div className="row">
        {scenarios.map((v) => (
          <button
            type="button"
            key={v.name}
            aria-pressed={v.name === scenario.name}
            onClick={() => {
              select(v);
              pick(undefined);
              set(begin(v.s));
            }}
          >
            {v.name} {arrows[v.a]}
          </button>
        ))}
      </div>
      <p>
        {point(scenario.s)}에서 {arrows[scenario.a]}를 선택하는 예입니다.{" "}
        {scenario.s === 20
          ? "다음 칸의 행동 가치는 [4, 2, 0, −2]로 가정합니다."
          : "종료 칸으로 이동합니다."}
      </p>
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={run.phase === 10}
          onClick={() => step("phase")}
        >
          다음 계산
        </button>
        <button type="button" disabled={run.phase === 10} onClick={() => step("action")}>
          끝까지 계산
        </button>
      </div>
      <div className="demo-split" data-phase={run.phase}>
        <Formula r={run} focus={focus} pick={pick} />
        <div className="demo-table">
          <QTable r={run} focus={focus} pick={pick} />
        </div>
      </div>
    </>
  );
}
function Convergence() {
  const [alpha, set] = useState(0.3);
  const [n, steps] = useState(5);
  function series(rate: number) {
    let value = 0;
    return Array.from({ length: n + 1 }, (_, i) => {
      if (i) value += rate * (10 - value);
      return value;
    });
  }
  const selected = series(alpha),
    reference = series(0.1);
  const points = (values: number[]) =>
    values.map((v, i) => `${40 + (420 * i) / n},${160 - 13 * v}`).join(" ");
  return (
    <>
      <div className="row">
        <Slider name="학습률 α" value={alpha} set={set} />
        <Slider name="갱신 횟수" value={n} set={steps} min={1} max={50} step={1} />
      </div>
      <p>같은 행동으로 매번 목표에 도착해 +10을 받는 경우입니다. 시작값은 0입니다.</p>
      <svg
        className="plot"
        viewBox="0 0 500 200"
        role="img"
        aria-label="반복 횟수에 따른 행동 가치"
      >
        <title>학습률 비교</title>
        <path d="M40 30V160H460M40 95H460M40 30H460" stroke="var(--line)" fill="none" />
        <text x="20" y="35">
          10
        </text>
        <text x="20" y="100">
          5
        </text>
        <text x="20" y="165">
          0
        </text>
        <text x="40" y="182">
          0회
        </text>
        <text x="460" y="182">
          {n}회
        </text>
        <polyline fill="none" strokeWidth="3" stroke="var(--accent)" points={points(selected)} />
        <polyline
          fill="none"
          strokeWidth="2"
          strokeDasharray="6 4"
          stroke="var(--contrast)"
          points={points(reference)}
        />
      </svg>
      <output>
        {n}회 후　실선 α = {alpha} → {fmt(selected[n])}　·　점선 α = 0.1 → {fmt(reference[n])}
      </output>
      <small>
        한 행동의 고정된 목표에 대한 예입니다. 이 그래프만으로 전체 정책의 수렴을 판단할 수
        없습니다.
      </small>
    </>
  );
}

function PolicyControls({
  values,
  position,
  weights,
  local,
  history,
  finished,
  change,
}: {
  position: number;
  weights: number[];
  local: Record<number, number[]>;
  history: WalkStep[];
  finished: boolean | undefined;
  values: boolean;
  change: (next: number[], overrides: Record<number, number[]>) => void;
}) {
  const counts = arrows.map(
    (_, a) => history.filter((e) => e.draw !== undefined && e.action === a).length,
  );
  const row = local[position] ?? weights;
  return (
    <>
      <p>
        이번 경로에서 정책이 고른 횟수 · {counts.map((n, i) => `${arrows[i]} ${n}회`).join("　")}{" "}
        {values ? "(고정한 첫 행동 제외)" : "(가져온 이동 제외)"}
      </p>
      {!finished && (
        <>
          <div className="row">
            <b>전체 지도에 적용</b>
            <button type="button" onClick={() => change([1, 1, 1, 1], {})}>
              균등 무작위
            </button>
            <button type="button" onClick={() => change([1, 0, 0, 0], {})}>
              위쪽만 이동
            </button>
            <button type="button" onClick={() => change([4, 4, 1, 1], {})}>
              위·오른쪽 선호
            </button>
          </div>
          <label>
            <input
              type="checkbox"
              checked={!!local[position]}
              onChange={(e) => {
                const next = { ...local };
                if (e.target.checked) next[position] = weights;
                else delete next[position];
                change(weights, next);
              }}
            />{" "}
            {point(position)}에서만 별도 비중 사용
          </label>
          <RowEdit
            name="비중"
            row={row}
            set={(next) =>
              local[position]
                ? change(weights, { ...local, [position]: next })
                : change(next, local)
            }
          />
          <small>
            비중을 전체 합으로 나누면 행동 확률이 됩니다. 한 방향에만 비중을 주면 항상 그 방향을
            선택합니다.
          </small>
        </>
      )}
    </>
  );
}

function rate(successes: number, n: number) {
  return n ? `${fmt((successes / n) * 100)}%` : "—";
}

function WallTrials({ chance }: { chance: number }) {
  const [trial, set] = useState({ rng: defaults.seed, n: 0, success: 0 });
  function repeat() {
    set((prev) => {
      const next = { ...prev };
      for (let i = 0; i < 100; i++) {
        if (tryWall(next, chance / 100).broken) next.success++;
        next.n++;
      }
      return next;
    });
  }
  return (
    <div className="wall-trials">
      <div className="row">
        <button type="button" onClick={repeat}>
          100회 반복 실험
        </button>
        <b>
          시도 {trial.n}회 · 성공 {trial.success}회 · 실패 {trial.n - trial.success}회
        </b>
      </div>
      <small>
        매번 같은 벽을 복원해 실험합니다. 지도와 점수는 그대로입니다. 확률을 바꾸면 집계를 새로
        시작합니다.
      </small>
      <div className="frequency">
        <b>설정 {chance}%</b>
        <div>
          <i style={{ width: `${chance}%` }} />
          <i style={{ width: trial.n ? `${(trial.success / trial.n) * 100}%` : 0 }} />
        </div>
        <span>실제 {rate(trial.success, trial.n)}</span>
      </div>
    </div>
  );
}

function PolicyResults({
  batch,
  start,
}: {
  batch: ReturnType<typeof evaluatePolicy>;
  start: number;
}) {
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    if (batch.episodes) summary.current?.scrollIntoView({ block: "nearest" });
  }, [batch]);
  if (batch.invalid !== undefined)
    return (
      <p role="alert">
        {point(batch.invalid)}의 행동 비중 합이 0입니다. 비중을 조정한 뒤 다시 실행하세요.
      </p>
    );
  const { episodes, goals, risks, moves, score, counts } = batch;
  return (
    <section ref={summary} className="policy-results" aria-live="polite">
      <h3>
        {point(start)} 출발 · {episodes}개 에피소드
      </h3>
      <small>
        현재 경로와 별도로 실행합니다. 매회 같은 정책으로 목표·위험 도착 또는 {defaults.limit}
        걸음까지 이동합니다.
      </small>
      <div className="row">
        <b>목표 도달 {rate(goals, episodes)}</b>
        <b>위험 진입 {rate(risks, episodes)}</b>
        <b>한도 도달 {rate(episodes - goals - risks, episodes)}</b>
      </div>
      <div className="row">
        <b>평균 이동 {fmt(moves / episodes)}회</b>
        <b>평균 리턴 {fmt(score / episodes)}점</b>
      </div>
      <small>행동별 선택 빈도 · 총 {moves}회</small>
      {counts.map((n, a) => (
        <div className="frequency" key={arrows[a]}>
          <b>
            {arrows[a]} {n}회
          </b>
          <div>
            <i style={{ width: `${(100 * n) / moves}%` }} />
          </div>
          <span>{rate(n, moves)}</span>
        </div>
      ))}
    </section>
  );
}
