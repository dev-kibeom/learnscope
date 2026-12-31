import { useMemo, useState } from "react";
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
    note: "A는 목표, B는 위험에 한 걸음 만에 도착합니다.",
  },
  {
    label: "항상 위쪽",
    weights: [1, 0, 0, 0],
    note: "A는 경계, B는 벽에 막혀 100걸음 내내 제자리에 머뭅니다.",
  },
];

export function StartComparison({ caption }: { caption: string }) {
  const [policy, choose] = useState(policies[0]);
  const { cells } = useMemo(
    () => sampleValues({}, starts, policy.weights, {}, 0.9, defaults.seed),
    [policy],
  );
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <div className="start-comparison">
        <div
          className="start-grid"
          role="img"
          aria-label="5행 5열 지도. A 오른쪽은 목표, B 오른쪽은 위험입니다."
        >
          {squares.map((i) => {
            const label = i === world.start ? "" : tile(world, i);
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
                onClick={() => choose(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <small>각 칸에서 100회 출발 · 평균 할인 리턴(근삿값) · γ = 0.9</small>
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
                        left: `${50 + Math.min(0, mean) * 5}%`,
                        width: `${Math.abs(mean) * 5}%`,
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
      <figcaption>{caption}</figcaption>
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
