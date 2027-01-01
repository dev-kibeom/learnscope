import { useState } from "react";
import { arrows, original as world } from "../core/grid";
import { advanceGrid, best, choose, create, defaults } from "../core/qLearning";
import { bellmanPath } from "../core/walk";
import {
  type GridMemory,
  type Kind,
  maxActions,
  point,
  RowEdit,
  Slider,
  titles,
  walking,
} from "./demoControls";
import { type Focus, Formula, fmt, focusOf, QTable } from "./gridView";
import { TableDemo } from "./tableDemo";
import { Walk } from "./walkDemo";

export type { GridMemory } from "./demoControls";

import "./gridDemo.css";

export function GridDemo({
  kind,
  memory: shared,
  title,
}: {
  kind: Kind;
  memory?: GridMemory;
  title?: string;
}) {
  const [memory] = useState<GridMemory>(() => shared ?? { routes: new Map() });
  const [version, reset] = useState(0);
  if (walking.includes(kind)) return <Walk kind={kind} memory={memory} title={title} />;
  return (
    <section className="demo" data-demo={kind}>
      <div className="row heading">
        <div>
          <small>직접 해 보기</small>
          <h2>{title || titles[kind]}</h2>
        </div>
        <button type="button" onClick={() => reset(version + 1)}>
          다시 시작
        </button>
      </div>
      <div key={version}>
        {kind === "table" ? (
          <TableDemo session={memory.values} />
        ) : kind === "update" ? (
          <UpdateDemo />
        ) : kind === "td" ? (
          <Difference />
        ) : kind === "convergence" ? (
          <Convergence />
        ) : (
          <>
            {kind === "bellman" && <BellmanPath />}
            <Actions kind={kind} />
          </>
        )}
      </div>
    </section>
  );
}

function BellmanPath() {
  const [gamma, setGamma] = useState(0.9);
  const [prize, setPrize] = useState(world.prize);
  const [count, setCount] = useState(0);
  const { rewards, values } = bellmanPath(prize, gamma);
  return (
    <>
      <p>
        항상 오른쪽으로 움직입니다. 목표에 들어갈 때 보상을 받으므로 도착 후 남은 가치는 0입니다.
      </p>
      <div className="row">
        <Slider name="경로 할인율 γ" value={gamma} set={setGamma} />
        <Slider name="목표 보상" min={0} max={200} step={1} value={prize} set={setPrize} />
      </div>
      <div className="value-path">
        {["A", "B", "C", "목표"].map((name, i) => (
          <div key={name} data-current={3 - i === count}>
            {name}
            <strong>{3 - i <= count ? fmt(values[3 - i]) : "?"}</strong>
            {i < 3 && <small>→ {rewards[2 - i]}점</small>}
          </div>
        ))}
      </div>
      <div className="row">
        <button type="button" onClick={() => setCount((count + 1) % 4)}>
          {count === 3 ? "계산 다시 보기" : "한 칸씩 계산"}
        </button>
        <span>← 목표부터 왼쪽으로 계산합니다.</span>
      </div>
      {count > 0 && (
        <output>
          V({"CBA"[count - 1]}) = {rewards[count - 1]} + {gamma} × {fmt(values[count - 1])} ≈{" "}
          {fmt(values[count])}
        </output>
      )}
      {count === 3 && (
        <p>
          출발점에서 직접 합해도 −1 − 1 × {gamma} + {prize} × {gamma}² ≈ {fmt(values[3])}입니다.
        </p>
      )}
      <h3>다음 행동을 어떻게 고를까요?</h3>
      <p>별도 예시입니다. 다음 칸에서 한 번만 선택 방법을 바꾸고 그 뒤에는 같은 정책을 따릅니다.</p>
    </>
  );
}

function Actions({ kind }: { kind: Kind }) {
  const [q, setQ] = useState(kind === "exploration" ? [0, 4, 1, 0] : [4, 2, 0, -2]);
  const [epsilon, setEpsilon] = useState(0.2);
  const max = best(q);
  const probabilities = q.map(
    (_, a) => epsilon / 4 + (max.includes(a) ? (1 - epsilon) / max.length : 0),
  );
  const mean = q.reduce((sum, v) => sum + v, 0) / q.length;
  return (
    <>
      <RowEdit row={q} set={setQ} name="Q" />
      {kind === "exploration" && (
        <>
          <Slider name="탐험 확률 ε" value={epsilon} set={setEpsilon} />
          <p>활용 후보 {maxActions(q)} · 탐험할 때는 네 방향 모두 같은 확률입니다.</p>
        </>
      )}
      {kind === "bellman" ? (
        <div className="branches">
          <b>
            즉시 보상 −1
            <br />γ = 0.9
          </b>
          <div>
            <output>
              균등 선택 · 평균 {fmt(mean)}
              <br />
              −1 + 0.9 × ({fmt(mean)}) ≈ {fmt(-1 + 0.9 * mean)}
            </output>
            <output>
              최대 선택 {maxActions(q)} · 최댓값 {Math.max(...q)}
              <br />
              −1 + 0.9 × ({Math.max(...q)}) ≈ {fmt(-1 + 0.9 * Math.max(...q))}
            </output>
          </div>
        </div>
      ) : (
        <Samples
          key={[...q, epsilon].join()}
          probabilities={probabilities}
          q={q}
          epsilon={epsilon}
        />
      )}
    </>
  );
}

function Samples({
  probabilities,
  q,
  epsilon,
}: {
  probabilities: number[];
  q: number[];
  epsilon: number;
}) {
  const [sample, set] = useState({ rng: defaults.seed, counts: [0, 0, 0, 0], last: "" });
  const n = sample.counts.reduce((a, b) => a + b, 0);
  function draw(count: number) {
    const next = { ...sample, counts: sample.counts.slice(), epsilon };
    for (let i = 0; i < count; i++) {
      const { a, draw, explore } = choose(next, q);
      next.last = `u = ${draw} ${explore ? "<" : "≥"} ${epsilon} · ${explore ? "탐험" : "활용"} ${arrows[a]}`;
      next.counts[a]++;
    }
    set(next);
  }
  return (
    <>
      <div className="row">
        <button className="primary" type="button" onClick={() => draw(1)}>
          한 번 뽑기
        </button>
        <button type="button" onClick={() => draw(100)}>
          100번 뽑기
        </button>
        <b>총 {n}회</b>
      </div>
      <small>
        초록 막대는 정책 확률, 주황 막대는 실제 비율입니다. 조건을 바꾸면 집계를 다시 시작합니다.
      </small>
      {probabilities.map((p, i) => (
        <div className="frequency" key={arrows[i]}>
          <b>
            {arrows[i]} {fmt(p * 100)}%
          </b>
          <div>
            <i style={{ width: `${p * 100}%` }} />
            <i style={{ width: n ? `${(sample.counts[i] / n) * 100}%` : 0 }} />
          </div>
          <span>
            {sample.counts[i]}회 {n ? `· ${fmt((sample.counts[i] / n) * 100)}%` : ""}
          </span>
        </div>
      ))}
      {n > 0 && <output>마지막 추첨 · {sample.last}</output>}
    </>
  );
}
function Difference() {
  const [alpha, set] = useState(0.2);
  const [target, setTarget] = useState(2.6);
  const delta = target - 2;
  const value = 2 + alpha * delta;
  return (
    <>
      <div className="row">
        <Slider name="학습률 α" value={alpha} set={set} />
        <Slider name="TD 목표 y" value={target} set={setTarget} max={4} step={0.1} />
      </div>
      <small>회색 점은 이전 예측 2, 빈 원은 목표, 초록 점은 새 예측입니다.</small>
      <svg
        className="plot"
        viewBox="0 0 500 108"
        role="img"
        aria-label={`예측 2에서 목표 ${target} 쪽으로 이동한 새 예측 ${fmt(value)}`}
      >
        <title>TD 오차의 일부 반영</title>
        <path d="M50 55H450" stroke="var(--line)" strokeWidth="3" />
        {[0, 1, 2, 3, 4].map((t) => (
          <text key={t} x={50 + t * 100} y={78}>
            {t}
          </text>
        ))}
        <path
          d={`M250 55H${50 + target * 100}`}
          stroke="var(--contrast)"
          strokeDasharray="4 3"
          strokeWidth="3"
        />
        <path d={`M250 55H${50 + value * 100}`} stroke="var(--accent)" strokeWidth="5" />
        <circle cx="250" cy="55" r="6" fill="var(--muted)" />
        <circle
          cx={50 + target * 100}
          cy="55"
          r="9"
          stroke="var(--contrast)"
          fill="none"
          strokeWidth="2"
        />
        <circle cx={50 + value * 100} cy="55" r="6" fill="var(--accent)" />
        <text x={50 + value * 100} y={30}>
          새 값 {fmt(value)}
        </text>
        <text x={50 + target * 100} y={101}>
          목표 {target}
        </text>
      </svg>
      <output>
        오차 δ ≈ {fmt(delta)}　·　새 예측 2 + {alpha} × ({fmt(delta)}) ≈ {fmt(value)}
      </output>
    </>
  );
}

function UpdateDemo() {
  const scenarios = [
    { name: "목표", s: 3, a: 1 },
    { name: "위험", s: 17, a: 0 },
    { name: "일반 이동", s: 20, a: 1 },
  ];
  const [scenario, select] = useState(scenarios[0]);
  function begin(s: number) {
    const r = create({ ...world, start: s });
    r.manual = true;
    r.q[21] = [4, 2, 0, -2];
    return r;
  }
  const [run, set] = useState(() => begin(scenario.s));
  const [selection, pick] = useState<Focus>();
  const focus = selection ?? focusOf(run);
  const step = (unit: "phase" | "action") => {
    pick(undefined);
    set(
      advanceGrid(
        run,
        unit,
        1,
        run.phase === 2 || (unit === "action" && run.phase < 2) ? scenario.a : undefined,
      ),
    );
  };
  return (
    <>
      <div className="row">
        {scenarios.map((v) => (
          <button
            type="button"
            key={v.name}
            aria-pressed={v.name === scenario.name}
            onClick={() => {
              select(v);
              pick(undefined);
              set(begin(v.s));
            }}
          >
            {v.name} {arrows[v.a]}
          </button>
        ))}
      </div>
      <p>
        {point(scenario.s)}에서 {arrows[scenario.a]}를 선택하는 예입니다.{" "}
        {scenario.s === 20
          ? "다음 칸의 행동 가치는 [4, 2, 0, −2]로 가정합니다."
          : scenario.s === 17
            ? "위험 칸의 네 행동 가치는 아직 모두 0입니다. 다음 행동을 고를 수 있습니다."
            : "목표에 도착하면 종료합니다."}
      </p>
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={run.phase === 10}
          onClick={() => step("phase")}
        >
          다음 계산
        </button>
        <button type="button" disabled={run.phase === 10} onClick={() => step("action")}>
          끝까지 계산
        </button>
      </div>
      <div className="demo-split" data-phase={run.phase}>
        <Formula r={run} focus={focus} pick={pick} />
        <div className="demo-table">
          <QTable r={run} focus={focus} pick={pick} />
        </div>
      </div>
    </>
  );
}
function Convergence() {
  const [alpha, set] = useState(0.3);
  const [n, steps] = useState(5);
  function series(rate: number) {
    let value = 0;
    return Array.from({ length: n + 1 }, (_, i) => {
      if (i) value += rate * (world.prize - value);
      return value;
    });
  }
  const selected = series(alpha),
    reference = series(0.1);
  const points = (values: number[]) =>
    values.map((v, i) => `${40 + (420 * i) / n},${160 - (130 * v) / world.prize}`).join(" ");
  return (
    <>
      <div className="row">
        <Slider name="학습률 α" value={alpha} set={set} />
        <Slider name="갱신 횟수" value={n} set={steps} min={1} max={50} step={1} />
      </div>
      <p>같은 행동으로 매번 목표에 도착해 +100을 받는 경우입니다. 시작값은 0입니다.</p>
      <svg
        className="plot"
        viewBox="0 0 500 200"
        role="img"
        aria-label="반복 횟수에 따른 행동 가치"
      >
        <title>학습률 비교</title>
        <path d="M40 30V160H460M40 95H460M40 30H460" stroke="var(--line)" fill="none" />
        <text x="4" y="35">
          100
        </text>
        <text x="12" y="100">
          50
        </text>
        <text x="20" y="165">
          0
        </text>
        <text x="40" y="182">
          0회
        </text>
        <text x="460" y="182">
          {n}회
        </text>
        <polyline fill="none" strokeWidth="3" stroke="var(--accent)" points={points(selected)} />
        <polyline
          fill="none"
          strokeWidth="2"
          strokeDasharray="6 4"
          stroke="var(--contrast)"
          points={points(reference)}
        />
      </svg>
      <output>
        {n}회 후　실선 α = {alpha} → {fmt(selected[n])}　·　점선 α = 0.1 → {fmt(reference[n])}
      </output>
      <small>
        한 행동의 고정된 목표에 대한 예입니다. 이 그래프만으로 전체 정책의 수렴을 판단할 수
        없습니다.
      </small>
    </>
  );
}
