import { useEffect, useEffectEvent, useRef, useState } from "react";
import { arrows, move, tile, original as world } from "../core/grid";
import { defaults } from "../core/qLearning";
import {
  begin,
  choiceWorld,
  compareGoals,
  contributions,
  goalTiming,
  normalizeWeights,
  previewMove,
  replay,
  rewindPolicy,
  takeStep,
  type WalkState,
  type WalkStep,
  weightFor,
} from "../core/walk";
import {
  directions,
  type GridMemory,
  type Kind,
  MapView,
  point,
  Slider,
  signed,
  sumText,
  titles,
  walking,
} from "./demoControls";
import { fmt } from "./gridView";
import { PolicyComparison } from "./policyComparison";
import { PolicyControls, PolicyResults, rate, WallTrials } from "./policyControls";
import { useGridKeys } from "./useGridKeys";
import { usePolicyBatch } from "./usePolicyBatch";
import { ValueResults } from "./valueResults";

const introductoryWorld = { ...world, cost: 0 };

export function Walk({ kind, memory, title }: { kind: Kind; memory: GridMemory; title?: string }) {
  const choice = kind === "return";
  const cost = kind === "cost";
  const initialWorld = kind === "interaction" ? introductoryWorld : choice ? choiceWorld : world;
  const mdp = kind === "markov";
  const values = kind === "values";
  const policy = kind === "policy" || values;
  const { routes } = memory;
  const saved = values ? memory.values : undefined;
  const [first, setFirst] = useState<number>();
  const returns = choice || cost || policy;
  const detailed = !mdp;
  const [chance, setChance] = useState(50);
  const panel = useRef<HTMLDivElement>(null);
  const [state, setWalk] = useState(() =>
    begin(values ? (saved?.start ?? 3) : mdp ? 21 : cost ? 2 : initialWorld.start, initialWorld),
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

  const { cells, batch, invalid, valuePanel, estimate, clearBatch, resetBatch } = usePolicyBatch(
    values,
    memory,
    state.start,
    weights,
    local,
    gamma,
  );
  const probabilities = normalizeWeights(local[position] ?? weights);
  const finished = last?.terminal || (detailed && history.length === defaults.limit);
  const outcomes =
    mdp && !finished ? arrows.map((_, a) => previewMove(state.world, position, a)) : undefined;
  useEffect(() => {
    if (policy || mdp || choice) return;
    routes.delete(kind);
    if (history.length) routes.set(kind, state);
  }, [kind, policy, mdp, choice, routes, state, history]);
  function start(next: WalkState, restarting = false) {
    play(false);
    setAction(0);
    setAttempt((n) => n + 1);
    resetBatch(restarting);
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
  function chooseFirst(action?: number) {
    setFirst(action);
    start(begin(state.start));
  }
  const canPlay = !finished && !!probabilities;
  function control(command: "toggle" | "step" | "batch" | "back") {
    play(command === "toggle" && !running && canPlay);
    if (command === "step") stepPolicy();
    if (command === "back") setWalk(rewindPolicy);
    if (command === "batch") estimate(false);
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
    start(begin(state.start, cost ? state.world : initialWorld), true);
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }
  const area = useGridKeys(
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
  const goals = choice ? compareGoals(state.start, gamma) : [];
  const preferred =
    choice && goals[0].value !== goals[1].value
      ? goals[0].value > goals[1].value
        ? goals[0]
        : goals[1]
      : undefined;
  const selected = cells[state.start];
  const result = returns ? terms.reduce((a, b) => a + b, 0) : (last?.total ?? 0);
  const gain = last?.success ? (returns ? terms[terms.length - 1] : last.reward) : 0;
  return (
    <section ref={area} data-grid-keys="" className="demo" data-demo={kind}>
      <div className="row heading">
        <div>
          <small>직접 해 보기</small>
          <h2>{title || titles[kind]}</h2>
        </div>
        <button type="button" onClick={restart} aria-keyshortcuts="Space">
          다시 시작
        </button>
      </div>
      {kind === "interaction" && (
        <p className="practice-goal">
          <b>실습 목표</b> 위험을 피해 가능한 한 높은 점수로 목표에 도착하세요. 최고 점수는
          100점입니다.
        </p>
      )}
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
            <button
              type="button"
              onClick={() => {
                play(false);
                estimate(true);
              }}
            >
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
            지도에서 고른 칸은 V와 Q를 추정할 위치입니다. 마지막 정책 비교는 항상 (5, 1)에서
            시작합니다.
          </p>
        </>
      )}
      {choice && (
        <p className="practice-goal">
          <b>실습 목표</b> γ를 0.9와 0.8로 바꿔 보세요. 두 목표 중 할인 리턴이 더 큰 곳을 찾아 직접
          이동하세요.
        </p>
      )}
      {cost && (
        <p className="practice-goal">
          <b>실습 목표</b> 목표까지 이동한 뒤 γ를 1로 놓고 이동 비용을 바꿔 보세요. 같은 경로에서
          점수가 얼마나 달라지나요?
        </p>
      )}
      {(cost || kind === "policy") && prior && (
        <div className="row">
          <button
            type="button"
            onClick={() => {
              const [, route] = prior;
              start(replay(route, state.world));
            }}
          >
            앞 절 경로 가져오기
          </button>
          <small>
            1.{walking.indexOf(prior[0]) + 1} · {point(prior[1].start)}부터{" "}
            {prior[1].history.length}걸음
            {prior[1].world.cost !== state.world.cost && " · 현재 이동 비용으로 다시 계산합니다."}
          </small>
        </div>
      )}
      <div ref={panel} tabIndex={-1} className="walk">
        <div className="scoreboard">
          <div>
            이동 횟수 <b>{last?.step ?? 0}회</b>
            {detailed && <small>한도 {defaults.limit}회</small>}
          </div>
          {kind !== "interaction" && (
            <>
              <div>
                감점 <b className="penalty">{fmt(result - gain)}점</b>
              </div>
              <div>
                득점 <b className="gain">{signed(gain)}점</b>
              </div>
            </>
          )}
          <div>
            {kind === "interaction" ? "획득 점수" : "결과"} <b className="score">{fmt(result)}점</b>
          </div>
        </div>
        <div className="demo-split">
          <div>
            <MapView
              estimates={values ? cells : undefined}
              map={choice || cost ? { ...state.world, start: state.start } : state.world}
              preferredGoal={preferred?.cell}
              position={position}
              previous={last?.from}
              feedback={last}
              select={
                mdp || returns
                  ? (i) => {
                      start(begin(i, cost ? state.world : initialWorld));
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
                {choice && (
                  <div className="goal-delay">
                    <b>{point(state.start)} 출발 · 위험을 피한 최단 경로</b>
                    {goals.map((goal) => (
                      <div className="goal-bar" key={goal.cell} data-preferred={goal === preferred}>
                        <span>
                          {goal.prize}점 · {goal.steps}걸음
                        </span>
                        <div>
                          <i style={{ width: `${goal.value}%` }} />
                        </div>
                        <b>{fmt(goal.value)}</b>
                      </div>
                    ))}
                    <output>
                      {preferred
                        ? `${preferred.prize}점 목표가 유리합니다`
                        : "두 목표의 할인 리턴이 같습니다"}
                    </output>
                  </div>
                )}
                {cost && (
                  <>
                    <Slider
                      name="이동 비용"
                      value={-state.world.cost}
                      set={(v) =>
                        setWalk(replay(state, { ...state.world, cost: v === 0 ? 0 : -v }))
                      }
                      max={5}
                      step={1}
                    />
                    <GoalDelay state={state} gamma={gamma} walk={walk} />
                  </>
                )}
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
                    ? `${tile(state.world, position)} 도착 · 종료`
                    : finished
                      ? "이동 한도 도달"
                      : last.danger
                        ? "위험 진입 · 계속 이동"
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
                {choice
                  ? "어느 목표든 도착하면 끝납니다. 위험 진입 시 받는 −10점도 할인해 더합니다."
                  : returns
                    ? "첫 보상은 그대로, 두 번째부터는 이동 비용과 위험 감점도 매 걸음 γ를 곱해 반영합니다."
                    : last?.success
                      ? result === world.prize
                        ? "최고 점수로 도착했습니다. 다른 길로 가도 같은 점수를 받을 수 있을까요?"
                        : "목표에 도착했습니다. 위험을 피해 더 높은 점수에 도전해 보세요."
                      : "위험 칸에 들어갈 때마다 10점을 잃습니다. 계속 움직여 목표까지 가 보세요."}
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
                ↓로 선택한 칸의 V와 네 방향의 Q를 각각 100회 더 평가합니다. 목표 도착 또는
                100걸음에서 끝납니다. 정책은 자동으로 바뀌지 않습니다.
              </small>
              {invalid !== undefined && (
                <p role="alert">
                  {point(invalid)}의 비중 합이 0입니다. 해당 칸을 선택해 조정하세요.
                </p>
              )}
              {selected && (
                <div ref={valuePanel}>
                  <ValueResults estimate={selected} start={state.start} first={first} />
                  {position === state.start && !finished && (
                    <p>
                      V를 기록한 뒤 아래에서 이 칸에만 별도 비중을 설정해 보세요. Q가 높은 방향의
                      비중을 늘리면 이전 집계가 지워집니다. ↓로 다시 평가하면 V가 어떻게 달라졌나요?
                    </p>
                  )}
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
      {values && (
        <PolicyComparison
          caption="바꾼 정책은 원래 출발점에서도 더 좋을까요?"
          current={{ weights, local }}
          gamma={gamma}
        />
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
                      <td>{fmt(weightFor(e.step, gamma))}</td>
                      <td>{fmt(terms[e.step - 1])}</td>
                    </>
                  )}
                  <td>
                    {point(e.next)} {e.blocked ? "충돌" : tile(state.world, e.next)}
                  </td>
                  <td>{fmt(e.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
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
  if (!timing) return <p>남은 걸음으로는 목표에 닿을 수 없습니다.</p>;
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
      {done && <small>이동 비용과 위험 감점까지 합한 값이 점수판의 결과입니다.</small>}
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
  const scale = 120 / Math.max(1, ...terms.map((step) => Math.abs(step.reward)));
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
              {reward} × {fmt(weightFor(step, gamma))}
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
