import { useEffect, useRef, useState } from "react";
import { arrows, move, original } from "../core/grid";
import { defaults } from "../core/qLearning";
import { type evaluatePolicy, tryWall, type WalkStep } from "../core/walk";
import { directions, MapView, point, RowEdit, signed } from "./demoControls";
import { fmt } from "./gridView";
import { PolicyComparison } from "./policyComparison";

export function StateAction({ caption }: { caption: string }) {
  const [position, select] = useState(3);
  const result = move({ ...original, cost: 0 }, position, 1);
  return (
    <figure className="value-figure state-action">
      <figcaption>{caption}</figcaption>
      <div className="start-comparison">
        <MapView position={position} select={select} landing={result.next} />
        <div>
          <p>
            지도에서 (3, 2)와 (1, 1)을 차례로 눌러 보세요. 로봇이 그곳에서 오른쪽으로 가면 어떻게
            될까요?
          </p>
          <b>현재 상태 {point(position)} · 행동 →</b>
          <div>
            <output>
              다음 상태 {point(result.next)} · 보상 {signed(result.reward)}점
            </output>
          </div>
          <small>
            {result.blocked
              ? "벽이나 경계에 막혀 제자리에 머뭅니다."
              : result.success
                ? "목표에 도착해 배달을 마칩니다."
                : result.danger
                  ? "위험에 들어갑니다. 다음 행동을 고를 수 있습니다."
                  : "오른쪽으로 한 칸 이동합니다."}
          </small>
        </div>
      </div>
    </figure>
  );
}

// 목표와 벽에는 행동이 없다.
const guide = ["→→→→ ", "↑  ↑↑", "↑←←↑↑", "↑ ↓→↑", "↑←←→↑"].join("").split("");
export function StatePolicy({ caption, compare = false }: { caption: string; compare?: boolean }) {
  const [position, select] = useState(compare ? original.start : 11);
  const [policy, change] = useState(guide);
  const action = arrows.indexOf(policy[position]);
  const result = move(original, position, action);
  return (
    <figure className="value-figure state-policy">
      <figcaption>{caption}</figcaption>
      <div className="start-comparison">
        <MapView policy={policy} position={position} select={select} />
        <div>
          <p>
            {compare
              ? "출발 칸부터 화살표를 따라가 보세요. 바꾸려는 칸을 누르고 방향을 선택하세요."
              : "화살표 전체가 하나의 정책입니다. (3, 2)의 화살표를 →로 바꿔 보세요. (1, 4)의 화살표도 바뀌나요?"}
          </p>
          <b>{point(position)}에서 선택할 행동</b>
          <div className="row">
            {arrows.map((arrow, i) => (
              <button
                type="button"
                key={arrow}
                aria-label={directions[i]}
                aria-pressed={action === i}
                onClick={() => change(policy.with(position, arrow))}
              >
                {arrow}
              </button>
            ))}
          </div>
          <output>
            {directions[action]} 이동하면 {result.blocked ? "제자리" : point(result.next)} ·{" "}
            {signed(result.reward)}점
          </output>
          <p>
            <small>지도에서 다른 칸을 눌러 그곳의 행동도 바꿔 보세요.</small>
          </p>
          <button type="button" onClick={() => change(guide)}>
            처음 화살표로 복원
          </button>
        </div>
      </div>
      {compare && (
        <PolicyComparison
          caption="내가 설계한 정책 평가"
          current={{
            weights: [1, 1, 1, 1],
            local: Object.fromEntries(
              policy.flatMap((a, i) =>
                a === " " ? [] : [[i, arrows.map((dir) => Number(dir === a))]],
              ),
            ),
          }}
        />
      )}
    </figure>
  );
}

export function PolicyControls({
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

export function rate(successes: number, n: number) {
  return n ? `${fmt((successes / n) * 100)}%` : "—";
}

export function WallTrials({ chance }: { chance: number }) {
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

export function PolicyResults({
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
        현재 경로와 별도로 실행합니다. 매회 같은 정책으로 목표 도착 또는 {defaults.limit}
        걸음까지 이동합니다. 위험 진입은 한 번이라도 위험을 거친 회차의 비율입니다.
      </small>
      <div className="row">
        <b>목표 도달 {rate(goals, episodes)}</b>
        <b>위험 진입 {rate(risks, episodes)}</b>
        <b>한도 도달 {rate(episodes - goals, episodes)}</b>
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
