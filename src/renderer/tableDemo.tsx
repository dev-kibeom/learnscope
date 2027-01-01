import { useState } from "react";
import { arrows, tile, original as world } from "../core/grid";
import { create, defaults } from "../core/qLearning";
import { type Estimates, origins, sampleValues } from "../core/valueExperiment";
import { MapView, maxActions, point, Slider, type ValueSession } from "./demoControls";
import { type Focus, fmt, QTable } from "./gridView";
export function TableDemo({ session }: { session?: ValueSession }) {
  const {
    start = 3,
    cells = {},
    weights = [1, 1, 1, 1],
    local = {},
    gamma = 1,
    rng = defaults.seed,
  } = session ?? {};
  const [focus, pick] = useState<Focus>({
    i: cells[start] ? start : (origins.find((i) => cells[i]) ?? start),
  });
  const [samples, setSamples] = useState<Estimates>(cells);
  const [edits, edit] = useState<Partial<Record<number, number[]>>>({});
  const [invalid, warn] = useState<number>();
  const run = create();
  const sources = run.q.map((_, i) => {
    const sample = samples[i];
    if (!sample) return undefined;
    run.q[i] = edits[i] ?? sample.actions.map((t) => t.sum / sample.n);
    return edits[i] ? "수정" : cells[i] ? "1.4.1" : "2.2";
  });
  const { i } = focus;
  const row = run.q[i];
  const sample = samples[i];
  function evaluate() {
    const next = sampleValues(samples, [i], weights, local, gamma, rng);
    warn(next.invalid);
    if (next.cells) setSamples(next.cells);
  }
  const select = (f: Focus) => {
    pick(f);
    warn(undefined);
  };
  return (
    <>
      <p>
        1.4.1절에서 평가한 칸은 각 방향의 평균 리턴을 가져옵니다. —는 값이 없는 자리입니다. 지도
        화살표는 현재 행에서 가장 큰 Q를 가진 방향입니다.
      </p>
      <div className="demo-split">
        <MapView
          position={i}
          policy={run.q.map((r, j) => (sources[j] ? maxActions(r) : ""))}
          select={(i) => select({ i })}
        />
        <div className="demo-table">
          <QTable r={run} focus={focus} pick={select} sources={sources} />
        </div>
      </div>
      {!origins.includes(i) ? (
        <output>
          {point(i)} · {tile(world, i)} 칸에서는 행동을 고르지 않습니다. 다른 칸을 선택하세요.
        </output>
      ) : !sample ? (
        <>
          <p>
            {point(i)} · 아직 평가하지 않았습니다. {session ? "1.4.1절의 정책" : "균등 정책"}과
            할인율 {gamma}로 첫 방향별 평균 리턴을 구해 보세요.
          </p>
          <button type="button" onClick={evaluate}>
            이 칸 100회 평가
          </button>
          {invalid !== undefined && (
            <p role="alert">1.4.1절에서 {point(invalid)}의 비중 합을 0보다 크게 설정하세요.</p>
          )}
        </>
      ) : (
        <>
          <p>
            {point(i)} · {cells[i] ? "1.4.1" : "2.2"}절에서 방향별 {sample.n}회 평가 · γ = {gamma}{" "}
            {edits[i] && "· 직접 수정한 값으로 비교 중"}
          </p>
          <div className="knobs">
            {row.map((v, a) => (
              <div key={arrows[a]}>
                <Slider
                  name={`${arrows[a]} Q`}
                  value={v}
                  min={defaults.limit * Math.min(world.loss, world.cost)}
                  max={world.prize}
                  step="any"
                  set={(n) => edit({ ...edits, [i]: row.with(a, n) })}
                />
                <small>
                  π {fmt(sample.probabilities[a] * 100)}% · 추정{" "}
                  {fmt(sample.actions[a].sum / sample.n)}
                </small>
              </div>
            ))}
          </div>
          <output className="row">
            <b>
              정책 가중평균 ≈ {fmt(row.reduce((sum, q, a) => sum + sample.probabilities[a] * q, 0))}
            </b>
            <b>최댓값 {fmt(Math.max(...row))}</b>
            <b>최대 행동 {maxActions(row)}</b>
          </output>
          <button
            type="button"
            onClick={() => edit({ ...edits, [i]: row.map(() => Math.max(...row)) })}
          >
            네 방향 동률 만들기
          </button>{" "}
          {edits[i] && (
            <button type="button" onClick={() => edit({ ...edits, [i]: undefined })}>
              추정값 복원
            </button>
          )}
        </>
      )}
    </>
  );
}
