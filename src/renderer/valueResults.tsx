import { arrows, original } from "../core/grid";
import type { Estimate } from "../core/valueExperiment";
import { signed } from "./demoControls";
import { coord, fmt } from "./gridView";

export function ValueResults({
  estimate,
  start,
  first,
}: {
  estimate: Estimate;
  start: number;
  first?: number;
}) {
  const { n, actions, policy, probabilities, trend } = estimate;
  const totals = first === undefined ? policy : actions[first];
  const { direct, weighted } = trend[trend.length - 1];
  const values = trend.flatMap((t) => [t.direct, t.weighted]);
  const lo = Math.min(...values, 0),
    hi = Math.max(...values, 0) || (lo === 0 ? 1 : 0);
  const y = (v: number) => 16 + (110 * (hi - v)) / (hi - lo);
  const line = (key: "direct" | "weighted") =>
    trend.map((t, i) => `${54 + (426 * i) / (trend.length - 1)},${y(t[key])}`).join(" ");
  return (
    <div className="value-results" aria-live="polite">
      <h3>
        {coord({ w: original }, start)} 출발 ·{" "}
        {first === undefined ? "상태 가치 V" : `행동 가치 Q · 첫 행동 ${arrows[first]}`} · {n}회
      </h3>
      <div className="row">
        <b>평균 리턴 {fmt(totals.sum / n)}점</b>
        <span>목표 도달 {fmt((totals.goals / n) * 100)}%</span>
        <span>위험 진입 {fmt((totals.risks / n) * 100)}%</span>
        <span>평균 이동 {fmt(totals.steps / n)}회</span>
      </div>
      <p>
        정책에 첫 행동을 맡기면 V ≈ {fmt(direct)}점입니다. Q − V가 양수인 방향은 첫 행동을 그쪽으로
        정했을 때 평균 리턴이 더 높았습니다.
      </p>
      <div className="demo-split">
        <div>
          <table className="article-table">
            <caption>첫 행동별 {n}회 · 이후에는 같은 정책</caption>
            <thead>
              <tr>
                <th>행동</th>
                <th>확률 π</th>
                <th>추정 Q</th>
                <th>π × Q</th>
                <th>Q − V</th>
              </tr>
            </thead>
            <tbody>
              {actions.map((t, a) => (
                <tr key={arrows[a]} data-selected={first === a}>
                  <td>{arrows[a]}</td>
                  <td>{fmt(probabilities[a])}</td>
                  <td>{fmt(t.sum / n)}</td>
                  <td>{fmt((probabilities[a] * t.sum) / n)}</td>
                  <td>{signed(t.sum / n - direct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <svg
            viewBox="0 0 500 158"
            className="plot"
            role="img"
            aria-label="실험 횟수에 따른 두 상태 가치 추정값의 누적 평균"
          >
            <title>최근 100회 누적 평균</title>
            <text x="46" y="20">
              {fmt(hi)}
            </text>
            <text x="46" y="130">
              {fmt(lo)}
            </text>
            <path d={`M54 16V126H480M54 ${y(0)}H480`} stroke="var(--line)" fill="none" />
            <polyline points={line("direct")} fill="none" stroke="var(--accent)" strokeWidth="3" />
            <polyline
              points={line("weighted")}
              fill="none"
              stroke="var(--contrast)"
              strokeDasharray="6 3"
              strokeWidth="3"
            />
            <text x="54" y="151">
              {n - 99}회
            </text>
            <text x="480" y="151">
              {n}회
            </text>
          </svg>
          <small>실선은 정책으로 직접 구한 V, 점선은 π × Q의 합입니다.</small>
        </div>
      </div>
      <output>
        직접 추정 V ≈ {fmt(direct)}　·　Σ π(a|s) Q(s,a) ≈ {fmt(weighted)}　·　차이 ≈{" "}
        {fmt(Math.abs(direct - weighted))}
      </output>
      <small>
        각각 다른 표본으로 구한 추정값입니다. 100회씩 더 실행하며 최근 100회의 누적 평균을
        비교하세요. 차이는 일시적으로 커질 수도 있습니다.
      </small>
    </div>
  );
}
