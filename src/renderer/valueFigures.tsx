import { useState } from "react";
import { arrows, tile, original as world } from "../core/grid";
import { defaults } from "../core/qLearning";
import { sampleValues } from "../core/valueExperiment";
import "./valueFigures.css";

const squares = Array.from({ length: world.size ** 2 }, (_, i) => i);
const starts = [3, 11];
const policies = [
  {
    label: "네 방향 균등",
    weights: [1, 1, 1, 1],
    note: "첫 방향부터 무작위로 고릅니다. 막대 가운데가 0점입니다.",
  },
  {
    label: "항상 오른쪽",
    weights: [0, 1, 0, 0],
    note: "A는 한 걸음에 목표에 도착합니다. B는 위험을 지나 오른쪽 경계에 머뭅니다.",
  },
  {
    label: "항상 위쪽",
    weights: [1, 0, 0, 0],
    note: "A는 경계, B는 벽에 막혀 100걸음 내내 제자리에 머뭅니다.",
  },
];

export function compareStarts(policy = policies[0]) {
  const { cells } = sampleValues({}, starts, policy.weights, {}, 1, defaults.seed);
  return { policy, cells };
}
type Study = ReturnType<typeof compareStarts>;

export function StartComparison({
  caption,
  study,
  onChange,
}: {
  caption: string;
  study?: Study;
  onChange?: (study: Study) => void;
}) {
  const [local, choose] = useState(() => study ?? compareStarts());
  const { policy, cells } = study ?? local;
  const scale = Math.max(
    100,
    ...starts.map((i) => {
      const cell = cells?.[i];
      return cell ? Math.abs(cell.policy.sum / cell.n) : 0;
    }),
  );
  return (
    <figure className="value-figure">
      <figcaption>
        <small>직접 해 보기</small>
        {caption}
      </figcaption>
      <div className="start-comparison">
        <div
          className="start-grid"
          role="img"
          aria-label="5행 5열 지도. 출발은 (5, 1)입니다. A 오른쪽은 목표, B 오른쪽은 위험입니다."
        >
          {squares.map((i) => {
            const label = tile(world, i);
            return (
              <span key={i} data-tile={label} data-origin={starts.includes(i)}>
                {["A", "B"][starts.indexOf(i)] ?? label}
              </span>
            );
          })}
        </div>
        <div>
          <div className="row">
            {policies.map((p) => (
              <button
                key={p.label}
                type="button"
                aria-pressed={p === policy}
                onClick={() => {
                  (onChange ?? choose)(compareStarts(p));
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <small>각 칸에 도착한 뒤의 선택을 100회씩 모의 실행 · 평균 리턴(근삿값) · γ = 1</small>
          <div aria-live="polite">
            {starts.map((s, i) => {
              const estimate = cells?.[s];
              if (!estimate) return null;
              const mean = estimate.policy.sum / estimate.n;
              return (
                <div className="start-score" key={s}>
                  <span>{i === 0 ? "A (1, 4)" : "B (3, 2)"}</span>
                  <div aria-hidden="true">
                    <i
                      style={{
                        left: `${50 + (Math.min(0, mean) * 50) / scale}%`,
                        width: `${(Math.abs(mean) * 50) / scale}%`,
                        background: mean < 0 ? "var(--contrast)" : "var(--accent)",
                      }}
                    />
                  </div>
                  <b>{Number(mean.toFixed(2))}점</b>
                </div>
              );
            })}
          </div>
          <small>{policy.note}</small>
        </div>
      </div>
    </figure>
  );
}

export function FirstChoice({ caption }: { caption: string }) {
  const [shift, setShift] = useState(0);
  const probabilities = [25 + shift, 25, 25, 25 - shift];
  const q = [4, 2, 0, -2];
  const mean = q.reduce((sum, value, i) => sum + value * probabilities[i], 0) / 100;
  return (
    <figure className="value-figure">
      <figcaption>
        <small>직접 해 보기</small>
        {caption}
      </figcaption>
      <div className="choice-bars">
        {q.map((value, i) => (
          <div key={arrows[i]}>
            <b>
              {arrows[i]} Q = {value}
            </b>
            <div>
              <i style={{ width: `${probabilities[i]}%` }} />
            </div>
            {probabilities[i]}%
          </div>
        ))}
      </div>
      <div className="row">
        <button type="button" aria-pressed={shift === 0} onClick={() => setShift(0)}>
          네 방향 25%씩
        </button>
        <button type="button" aria-pressed={shift === 25} onClick={() => setShift(25)}>
          ←의 25%를 ↑로 옮기기
        </button>
        <output>기대 리턴 {mean}점</output>
      </div>
      <small>첫 행동의 확률만 바꿉니다. 두 번째 행동부터는 원래 정책을 따릅니다.</small>
    </figure>
  );
}

export function ActionComparison({
  caption,
  study: { policy, cells },
}: {
  caption: string;
  study: Study;
}) {
  const [start, setStart] = useState(starts[0]);
  const [first, setFirst] = useState(1);
  const cell = cells?.[start];
  if (!cell) return null;
  const v = cell.policy.sum / cell.n;
  const q = cell.actions[first].sum / cell.n;
  return (
    <figure className="value-figure">
      <figcaption>
        <small>직접 해 보기</small>
        {caption}
      </figcaption>
      <div className="row">
        <label>
          현재 칸{" "}
          <select value={start} onChange={(e) => setStart(Number(e.target.value))}>
            <option value={starts[0]}>A (1, 4)</option>
            <option value={starts[1]}>B (3, 2)</option>
          </select>
        </label>
        {arrows.map((d, a) => (
          <button type="button" key={d} aria-pressed={first === a} onClick={() => setFirst(a)}>
            첫 걸음 {d}
          </button>
        ))}
      </div>
      <small>두 번째 행동부터 적용하는 정책 · {policy.label} · 각 100회 · γ = 1</small>
      <output>
        정책에 맡기면 V ≈ {Number(v.toFixed(2))}점　·　{arrows[first]}로 시작하면 Q ≈{" "}
        {Number(q.toFixed(2))}점
      </output>
    </figure>
  );
}
