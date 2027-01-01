import { useState } from "react";
import { original } from "../core/grid";
import { evaluatePolicy } from "../core/walk";
import { point } from "./demoControls";

type Policy = { weights: number[]; local: Record<number, number[]> };
const uniform = { weights: [1, 1, 1, 1], local: {} };
const preferred = { weights: [4, 4, 1, 1], local: {} };

export function PolicyComparison({
  caption,
  current,
  gamma = 0.9,
}: {
  caption: string;
  current?: Policy;
  gamma?: number;
}) {
  const [saved, save] = useState<Policy>();
  const baseline = saved ?? uniform;
  const candidate = current ?? preferred;
  return (
    <figure className="value-figure">
      <figcaption>
        <small>직접 해 보기</small>
        {caption}
      </figcaption>
      {current && (
        <div className="row">
          <button type="button" onClick={() => save(current)}>
            현재 정책을 기준으로 지정
          </button>
          {saved && (
            <button type="button" onClick={() => save(undefined)}>
              균등 정책으로 기준 복원
            </button>
          )}
          <small>
            기준 · {saved ? "지정한 정책" : "균등 무작위"}　현재 · 칸별 설정{" "}
            {Object.keys(current.local).length}곳
          </small>
        </div>
      )}
      <ComparisonRuns
        key={JSON.stringify([baseline, candidate, gamma])}
        policies={[baseline, candidate]}
        names={
          current
            ? [saved ? "지정한 정책" : "균등 무작위", "현재 정책"]
            : ["균등 무작위", "위·오른쪽 선호"]
        }
        gamma={gamma}
        review={!!current}
      />
    </figure>
  );
}

function ComparisonRuns({
  policies,
  names,
  gamma,
  review,
}: {
  policies: Policy[];
  names: string[];
  gamma: number;
  review: boolean;
}) {
  const [runs, setRuns] = useState<ReturnType<typeof evaluatePolicy>[]>([]);
  function compare() {
    const seed = runs[0]?.rng;
    setRuns(
      policies.map(({ weights, local }) =>
        evaluatePolicy(original.start, weights, local, gamma, seed),
      ),
    );
  }
  const invalid = runs.find((r) => r.invalid !== undefined)?.invalid;
  const means = runs.map((r) => (r.score === undefined ? undefined : r.score / r.episodes));
  const delta =
    means[0] !== undefined && means[1] !== undefined
      ? Number((means[1] - means[0]).toFixed(2))
      : undefined;
  return (
    <>
      <div className="row">
        <button type="button" className="primary" onClick={compare}>
          {review ? "출발점에서 100회씩 비교" : "두 정책 100회씩 비교"}
        </button>
        <small>
          {point(original.start)} 출발 · γ = {gamma} · 최근 100회
        </small>
      </div>
      {invalid !== undefined ? (
        <p role="alert">
          {point(invalid)}의 행동 비중 합이 0입니다. 비중을 조정하거나 비교 기준을 바꿔 주세요.
        </p>
      ) : (
        delta !== undefined && (
          <>
            <table className="article-table">
              <thead>
                <tr>
                  <th>정책</th>
                  <th>목표 도달</th>
                  <th>위험 진입</th>
                  <th>평균 리턴</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r, i) => (
                  <tr key={names[i]}>
                    <th>{names[i]}</th>
                    <td>{r.goals}%</td>
                    <td>{r.risks}%</td>
                    <td>{means[i]?.toFixed(2)}점</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <output>
              {delta === 0
                ? "두 정책의 평균 리턴이 같습니다."
                : `이번 100회에서 ${names[1]}의 평균 리턴이 ${Math.abs(delta).toFixed(2)}점 더 ${delta > 0 ? "높습니다" : "낮습니다"}.`}
            </output>
          </>
        )
      )}
    </>
  );
}
