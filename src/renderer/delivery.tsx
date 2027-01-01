import { useMemo, useState } from "react";
import { original as map, move, tile } from "../core/grid";
import { advanceGrid, capacity, create, defaults, type Run } from "../core/qLearning";
import { fmt } from "./gridView";

const routes = [
  [20, 15, 10, 5, 0, 1, 2, 3, 4],
  [20, 21, 22, 23, 24, 19, 14, 9, 4],
];
const colors = ["#167d77", "#b76022"];

function plan(rounds: number) {
  let v = Array<number>(25).fill(0);
  for (let k = 0; k < rounds; k++) {
    v = v.map((_, s) =>
      s === map.goal || map.walls.includes(s)
        ? 0
        : Math.max(
            ...[0, 1, 2, 3].map((a) => {
              const { reward, next } = move(map, s, a);
              return reward + v[next];
            }),
          ),
    );
  }
  return v;
}

const params = { ...defaults, gamma: 1 };
function experiment(learned: Run) {
  const evaluation = advanceGrid(create(map, params, learned, true), "episode", 100);
  const recent = learned.history.slice(-100);
  return {
    path: evaluation.path,
    last: evaluation.total,
    training: recent.length
      ? recent.reduce((sum, h) => sum + h.reward, 0) / recent.length
      : undefined,
    mean: evaluation.history.reduce((sum, h) => sum + h.reward, 0) / 100,
    optimal: evaluation.history.filter((h) => h.reward === 93).length,
  };
}

export function Delivery({
  caption,
  mode,
}: {
  caption: string;
  mode: "routes" | "learn-routes" | "verify-routes";
}) {
  const [n, set] = useState(0);
  const [selected, select] = useState(-1);
  const [learned, learn] = useState(() =>
    mode === "learn-routes" ? create(map, params) : undefined,
  );
  const evaluation = useMemo(() => learned && experiment(learned), [learned]);
  const episodes = learned?.history.length ?? 0;
  const values = mode === "verify-routes" ? plan(n) : undefined;
  const points = (path: number[]) =>
    path.map((i) => `${(i % 5) * 60 + 30},${Math.floor(i / 5) * 60 + 30}`).join(" ");
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <div className="start-comparison">
        <svg
          viewBox="0 0 300 300"
          width="100%"
          role="img"
          aria-label="왼쪽 아래 출발, 오른쪽 위 목표. 위쪽과 아래쪽 가장자리를 따르는 두 최적 경로"
        >
          {Array.from({ length: 25 }, (_, i) => i).map((i) => {
            const label = tile(map, i);
            return (
              <g
                key={`cell-${i}`}
                transform={`translate(${(i % 5) * 60},${Math.floor(i / 5) * 60})`}
              >
                <rect
                  width="58"
                  height="58"
                  rx="5"
                  fill={label === "벽" ? "#667789" : label === "위험" ? "#f5c59e" : "var(--paper)"}
                  stroke="var(--line)"
                />
                <text
                  x="29"
                  y={label === "출발" && !values ? 50 : 15}
                  fontSize="12"
                  textAnchor="middle"
                  fill={label === "벽" ? "white" : label === "위험" ? "#653000" : "var(--ink)"}
                >
                  {label}
                </text>
                {values && label !== "벽" && (
                  <text
                    x="29"
                    y="40"
                    fontSize="18"
                    textAnchor="middle"
                    fill={label === "위험" ? "#653000" : "var(--ink)"}
                  >
                    {values[i]}
                  </text>
                )}
              </g>
            );
          })}
          {!values &&
            routes.map((path, i) => (
              <polyline
                key={colors[i]}
                points={points(path)}
                fill="none"
                stroke={colors[i]}
                opacity={evaluation ? 0.25 : selected === -1 || selected === i ? 1 : 0.15}
                strokeWidth="7"
                strokeLinejoin="round"
              />
            ))}
          {evaluation && (
            <polyline
              points={points(evaluation.path)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="5"
              strokeLinejoin="round"
            />
          )}
        </svg>
        <div>
          {evaluation ? (
            <>
              <div className="row">
                {[1, 10, 100].map((k) => (
                  <button
                    type="button"
                    key={k}
                    disabled={episodes + k > capacity.episodes}
                    onClick={() => learn((prev) => prev && advanceGrid(prev, "episode", k))}
                  >
                    {k}회 학습
                  </button>
                ))}
                <button type="button" onClick={() => learn(create(map, params))}>
                  학습 초기화
                </button>
              </div>
              <p>
                총 {episodes}회 학습 · 탐험 포함{" "}
                {evaluation.training === undefined
                  ? "기록 없음"
                  : `최근 ${Math.min(episodes, 100)}회 평균 ${fmt(evaluation.training)}점`}
              </p>
              <output>
                탐험 없이 100회 평가 · 평균 {fmt(evaluation.mean)}점 · 93점 달성{" "}
                {evaluation.optimal}회
              </output>
              <p>
                마지막 평가 · {evaluation.path.length - 1}스텝 · {evaluation.last}점 ·{" "}
                {evaluation.last === 93
                  ? evaluation.path[1] === 15
                    ? "위쪽 경로"
                    : "아래쪽 경로"
                  : "최적 경로 미달"}
              </p>
              <small>
                진한 선은 마지막 평가 경로입니다. 동률인 행동은 무작위로 고릅니다. 시드{" "}
                {defaults.seed} · 학습률 {defaults.alpha} · γ = 1
              </small>
            </>
          ) : values ? (
            <>
              <div className="row">
                <button type="button" onClick={() => set(n + 1)}>
                  한 단계 계산
                </button>
                <button type="button" onClick={() => set(0)}>
                  처음으로
                </button>
              </div>
              <p>
                0에서 시작해 직전 단계의 값으로 모든 칸을 함께 갱신합니다. 목표에 들어갈 때 100점을
                받고 종료 후 가치는 0입니다.
              </p>
              <output>
                {n}단계 · 출발점 가치 {values[map.start]}점
              </output>
              <p>{n >= 8 ? "8단계부터 두 방향 모두 93점입니다." : "8단계까지 계산해 보세요."}</p>
            </>
          ) : (
            <>
              <div className="row">
                {["위쪽 경로", "아래쪽 경로", "두 경로"].map((label, i) => (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={selected === (i === 2 ? -1 : i)}
                    onClick={() => select(i === 2 ? -1 : i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {selected !== 1 && <p>위쪽　↑ ↑ ↑ ↑ → → → →</p>}
              {selected !== 0 && <p>아래쪽　→ → → → ↑ ↑ ↑ ↑</p>}
              <output>8스텝 · 7 × (−1) + 100 = 93점</output>
              <p>출발 (5, 1) · 목표 (1, 5) · γ = 1</p>
            </>
          )}
        </div>
      </div>
    </figure>
  );
}
