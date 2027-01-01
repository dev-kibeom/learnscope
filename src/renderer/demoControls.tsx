import type { Block } from "../core/content";
import { arrows, goalReward, tile, original as world } from "../core/grid";
import { best } from "../core/qLearning";
import type { Estimates } from "../core/valueExperiment";
import type { WalkState, WalkStep } from "../core/walk";
import { coord, fmt, heat } from "./gridView";
export type Kind = NonNullable<Block["gridDemo"]>;
export const titles: Record<Kind, string> = {
  interaction: "에이전트와 환경이 주고받는 것",
  markov: "같은 행동, 두 가지 결과",
  return: "50점과 100점 중 어디로 갈까요?",
  cost: "한 걸음의 비용을 바꿔 보세요",
  policy: "행동 확률과 실제 선택 횟수",
  values: "어느 칸에서 어떤 행동을 바꿀까요?",
  table: "지도의 한 칸과 표의 한 행",
  bellman: "목표에서 출발점까지 가치 계산하기",
  td: "예측에서 목표까지",
  exploration: "탐험과 활용으로 나뉘는 확률",
  update: "한 번의 경험으로 바뀌는 항",
  convergence: "같은 목표를 반복해서 학습하면",
};
export const directions = ["위로", "오른쪽으로", "아래로", "왼쪽으로"];
export const point = (i: number) => coord({ w: world }, i);
export const sumText = (values: number[]) =>
  values.map((v, i) => (i === 0 ? fmt(v) : v < 0 ? ` − ${fmt(-v)}` : ` + ${fmt(v)}`)).join("");
export const maxActions = (row: number[]) =>
  best(row)
    .map((a) => arrows[a])
    .join("");
export const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));

export type ValueSession = {
  start: number;
  cells: Estimates;
  weights: number[];
  local: Record<number, number[]>;
  gamma: number;
  rng: number;
};
export type GridMemory = { routes: Map<Kind, WalkState>; values?: ValueSession };
export const walking: Kind[] = ["interaction", "return", "cost", "markov", "policy", "values"];
export function MapView({
  estimates,
  map = world,
  position,
  previous,
  select,
  preferredGoal,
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
  preferredGoal?: number;
  landing?: number;
  policy?: string[];
}) {
  return (
    <div className="q-grid demo-map">
      {Array.from({ length: world.size ** 2 }, (_, i) => {
        const tag = tile(map, i);
        const cell = estimates?.[i];
        const value = cell && cell.policy.sum / cell.n;
        const closed = tag === "목표" || tag === "벽";
        const label = (
          <>
            <span>
              {tag}
              {tag === "목표" ? ` +${goalReward(map, i)}` : tag === "위험" ? ` ${map.loss}` : ""}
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
          style: value === undefined ? undefined : { background: heat(value, map.prize) },
          title: cell && value !== undefined ? `V ≈ ${fmt(value)} · ${cell.n}회` : undefined,
          "data-kind": tag,
          "data-preferred": preferredGoal === i,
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
          {feedback && feedback.reward !== 0 && (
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
export function Slider({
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
export function RowEdit({
  row,
  set,
  name,
}: {
  row: number[];
  set: (r: number[]) => void;
  name: string;
}) {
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
