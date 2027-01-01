import { useState } from "react";
import { best } from "../core/qLearning";
import { discount, finish, methods, rate, rewards, train } from "../core/twoStep";
import { Slider } from "./demoControls";
import { fmt } from "./gridView";

type Props = { caption: string };

export function Planning({ caption }: Props) {
  const [p, set] = useState(0.5);
  const b = p * rewards[0] + (1 - p) * rewards[1];
  const go = discount * b;
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <Slider name="B에서 왼쪽을 고를 확률" value={p} step={0.1} set={set} />
      <p>
        B의 가치　{fmt(p)} × 6 + {fmt(1 - p)} × (−6) = <b>{fmt(b)}</b>
      </p>
      <div className="row">
        <span>A에서 바로 종료　{finish}점</span>
        <span>
          B로 이동　0.9 × {fmt(b)} = {fmt(go)}점
        </span>
      </div>
      <output>{go > finish ? "B로 이동" : "바로 종료"}하는 편이 유리합니다.</output>
    </figure>
  );
}

export function Iteration({ caption }: Props) {
  const [state, set] = useState({ round: 0, a: 0, b: 0 });
  const { round, a, b } = state;
  const next = Math.max(finish, discount * b);
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <output>
        {round}회차 · V(A) = {fmt(a)} · V(B) = {fmt(b)}
      </output>
      <p>
        다음 V(A) = max(2, 0.9 × {fmt(b)}) = {fmt(next)}　다음 V(B) = max(6, −6) = 6
      </p>
      <div className="row">
        <button
          type="button"
          onClick={() => set({ round: round + 1, a: next, b: Math.max(...rewards) })}
        >
          한 회차 계산
        </button>
        <button type="button" onClick={() => set({ round: 0, a: 0, b: 0 })}>
          가치 초기화
        </button>
        {a === next && b === Math.max(...rewards) && (
          <small>두 상태의 값이 더 이상 바뀌지 않습니다.</small>
        )}
      </div>
    </figure>
  );
}

export function Samples({ caption }: Props) {
  const [counts, set] = useState([0, 0]);
  const n = counts[0] + counts[1];
  const sum = discount * (counts[0] * rewards[0] + counts[1] * rewards[1]);
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <div className="row">
        {rewards.map((r, i) => (
          <button type="button" key={r} onClick={() => set(counts.with(i, counts[i] + 1))}>
            B에서 {i === 0 ? "왼쪽" : "오른쪽"} · {r}점
          </button>
        ))}
        <button type="button" onClick={() => set([0, 0])}>
          기록 초기화
        </button>
      </div>
      <p>
        왼쪽 {counts[0]}회 · 오른쪽 {counts[1]}회
      </p>
      <output>
        {n
          ? `A에서 B로 가는 행동 가치 ≈ ${fmt(sum)} ÷ ${n} = ${fmt(sum / n)}점`
          : "B에서 마지막 행동을 골라 경로를 완성하세요."}
      </output>
    </figure>
  );
}

export function NextAction({ caption }: Props) {
  const [choice, set] = useState(1);
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <div className="row">
        {rewards.map((r, i) => (
          <button type="button" aria-pressed={choice === i} key={r} onClick={() => set(i)}>
            B에서 {i === 0 ? "왼쪽" : "오른쪽"} 선택 · Q = {r}
          </button>
        ))}
      </div>
      <small>A에서 B로 가는 현재 값 0 · 보상 0 · 할인율 0.9 · 학습률 0.2</small>
      {[rewards[choice], Math.max(...rewards)].map((v, i) => (
        <div key={methods[i + 1]}>
          <b>{methods[i + 1]}</b>　목표 0 + 0.9 × ({v}) = {fmt(discount * v)} ·{" "}
          <output>새 값 {fmt(rate * discount * v)}</output>
        </div>
      ))}
    </figure>
  );
}

export function CompareLearning({ caption }: Props) {
  const [epsilon, set] = useState(0.3);
  const [n, run] = useState(0);
  return (
    <figure className="value-figure">
      <figcaption>{caption}</figcaption>
      <div className="row">
        <Slider
          value={epsilon}
          name="탐험 확률 ε"
          step={0.1}
          set={(v) => {
            set(v);
            run(0);
          }}
        />
        {[1, 100, 1000].map((k) => (
          <button type="button" key={k} onClick={() => run(n + k)}>
            {k}회 추가 학습
          </button>
        ))}
        <button type="button" onClick={() => run(0)}>
          처음부터
        </button>
      </div>
      <p>각 {n}회 학습 · 같은 난수 시드 · ε을 바꾸면 처음부터 시작합니다.</p>
      <table className="article-table">
        <thead>
          <tr>
            {["방법", "즉시 종료 Q", "B로 이동 Q", "B 방문", "A에서 추천"].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {methods.map((method) => {
            const { start, visits } = train(method, epsilon, n);
            const actions = best(start);
            return (
              <tr key={method}>
                <th>{method}</th>
                {start.map((v, i) => (
                  <td key={i === 0 ? "종료" : "이동"}>{v.toFixed(3)}</td>
                ))}
                <td>{visits[1]}회</td>
                <td>
                  {actions.length === 2 ? "동률" : actions[0] === 0 ? "즉시 종료" : "B로 이동"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <small>
        추천은 반올림 전 값으로 정합니다. 한 번도 선택하지 않은 행동은 초기값 0을 유지합니다.
      </small>
    </figure>
  );
}
