import { useState } from "react";
import type { Metric, Run } from "../core/qLearning";
import { fmt } from "./gridView";

const labels = {
  reward: "누적 보상",
  steps: "이동 횟수",
  success: "성공률",
  error: "평균 |δ|",
  epsilon: "탐험 확률",
};
const keys = Object.keys(labels) as (keyof Metric)[];
function series(r: Run, k: keyof Metric) {
  const raw = r.history.map((m) => m[k]);
  let sum = 0;
  const mean = raw.map((v, i) => {
    sum += v - (raw[i - 20] ?? 0);
    return sum / Math.min(i + 1, 20);
  });
  return { raw, mean };
}
function describe(r: Run) {
  const { w, p } = r;
  return (
    <div>
      <b>
        {r.evaluating ? "평가" : r.transferred ? "Q 이전 학습" : "학습"} · {r.history.length}회 ·
        시드 {p.seed}
      </b>
      <small>
        α {p.alpha}　γ {p.gamma}　ε {r.evaluating ? 0 : p.epsilon} × {p.decay} (최소 {p.floor}
        )　한도 {p.limit}
      </small>
      <small>
        {w.size}×{w.size} · 보상 {w.prize} / {w.loss} / {w.cost} · 출발 {w.start} → 목표 {w.goal} ·
        벽 [{w.walls.join(", ")}] · 위험 [{w.risks.join(", ")}]
      </small>
    </div>
  );
}
export function Metrics({ r, baseline, restore }: { r: Run; baseline?: Run; restore: () => void }) {
  const [key, setKey] = useState<keyof Metric>("reward");
  const [sample, setSample] = useState<number>();
  const { raw, mean } = series(r, key);
  const a = baseline ? series(baseline, key).mean : [];
  const length = Math.max(raw.length, a.length);
  const index = Math.min(sample ?? length, length) - 1;
  let min = 0,
    max = 0;
  for (const values of [raw, mean, a])
    for (const v of values) {
      min = Math.min(v, min);
      max = Math.max(v, max);
    }
  const points = (data: number[]) => {
    const stride = Math.ceil(data.length / 600);
    return data
      .flatMap((v, i) =>
        i % stride && i !== data.length - 1
          ? []
          : [
              `${10 + (580 * i) / Math.max(1, length - 1)},${154 - (140 * (v - min)) / (max - min || 1)}`,
            ],
      )
      .join(" ");
  };
  return (
    <>
      <div className="q-compare">
        <div>현재 {describe(r)}</div>
        {baseline && (
          <div>
            A {describe(baseline)}
            <button type="button" onClick={restore}>
              A 열기
            </button>
          </div>
        )}
      </div>
      <small>칸 번호는 왼쪽 위 0부터 행 순서 · 완료한 에피소드 기준 · 성공은 1, 실패는 0</small>
      <div className="row">
        {keys.map((k) => (
          <button type="button" key={k} aria-pressed={k === key} onClick={() => setKey(k)}>
            {labels[k]}
          </button>
        ))}
      </div>
      {length ? (
        <>
          <div className="row">
            <small>회색 · 회차별</small>
            <b style={{ color: "var(--accent)" }}>현재 · 최근 20회 평균</b>
            {baseline && <b style={{ color: "var(--contrast)" }}>A · 최근 20회 평균</b>}
          </div>
          <small>{fmt(max)}</small>
          <svg viewBox="0 0 600 166" width="100%" role="img">
            <title>{labels[key]} 추세</title>
            <path d="M10 10V154H590" stroke="var(--line)" fill="none" />
            <path
              d={`M${10 + (580 * index) / Math.max(1, length - 1)} 10v144`}
              stroke="var(--muted)"
              strokeDasharray="3 4"
            />
            {[raw, mean, a].map(
              (data, j) =>
                data.length > 0 && (
                  <polyline
                    key={["raw", "mean", "a"][j]}
                    fill="none"
                    stroke={["var(--muted)", "var(--accent)", "var(--contrast)"][j]}
                    opacity={j ? 1 : 0.45}
                    strokeWidth={j ? 2 : 1}
                    strokeLinecap="round"
                    points={points(data) + (data.length === 1 ? ` ${points(data)}` : "")}
                  />
                ),
            )}
          </svg>
          <small>
            {fmt(min)}　·　에피소드 1 ~ {length} {length > 600 && "· 그래프는 일부 점만 표시"}
          </small>
          <label>
            에피소드 {index + 1} · {labels[key]} {raw[index] === undefined ? "—" : fmt(raw[index])}{" "}
            · 평균 {mean[index] === undefined ? "—" : fmt(mean[index])}{" "}
            {baseline && <>· A 평균 {a[index] === undefined ? "—" : fmt(a[index])}</>}
            <input
              type="range"
              style={{ width: "100%" }}
              min={1}
              max={length}
              value={index + 1}
              onChange={(ev) => setSample(Number(ev.target.value))}
            />
          </label>
          <table className="article-table">
            <thead>
              <tr>
                <th>지표</th>
                <th>직전</th>
                <th>최근 20회</th>
                {baseline && <th>A 최근 20회</th>}
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k}>
                  <td>{labels[k]}</td>
                  <td>{raw.length ? fmt(r.history.at(-1)?.[k] ?? 0) : "—"}</td>
                  {[r, ...(baseline ? [baseline] : [])].map((run, i) => {
                    const entries = run.history.slice(-20);
                    return (
                      <td key={i ? "A" : "현재"}>
                        {entries.length
                          ? fmt(entries.reduce((s, m) => s + m[k], 0) / entries.length)
                          : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p>한 에피소드를 마치면 추세가 나타납니다.</p>
      )}
    </>
  );
}
