import { useEffect, useRef, useState } from "react";
import { arrows } from "../core/grid";
import { defaults } from "../core/qLearning";
import { type evaluatePolicy, tryWall, type WalkStep } from "../core/walk";
import { point, RowEdit } from "./demoControls";
import { fmt } from "./gridView";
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
