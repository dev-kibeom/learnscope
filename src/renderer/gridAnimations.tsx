import { type ReactNode, useEffect, useMemo, useState } from "react";
import { arrows, tile, original as world } from "../core/grid";
import { defaults } from "../core/qLearning";
import { begin, bellmanPath, contributions, takeStep, weightFor } from "../core/walk";
import "./gridAnimations.css";

function Player({
  caption,
  end,
  children,
  duration = 1500,
}: {
  caption: string;
  end: number;
  duration?: number | ((step: number) => number);
  children: (position: number) => ReactNode;
}) {
  const [position, seek] = useState(0);
  const [playing, play] = useState(false);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    let handle: number;
    function tick(now: number) {
      const elapsed = Math.max(0, now - previous);
      previous = now;
      seek((p) =>
        Math.min(
          end,
          p +
            (elapsed * speed) / (typeof duration === "number" ? duration : duration(Math.floor(p))),
        ),
      );
      handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [playing, end, speed, duration]);
  useEffect(() => {
    if (position === end) play(false);
  }, [position, end]);
  function stopAt(step: number) {
    play(false);
    seek(step);
  }
  const step = Math.floor(position);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <figure className="value-figure lesson-film" aria-label={caption}>
      <figcaption>{caption}</figcaption>
      {children(reduced ? step : position)}
      <div className="film-track">
        <input
          type="range"
          min={0}
          max={end}
          value={step}
          aria-label="설명 재생 위치"
          onChange={(e) => stopAt(e.target.valueAsNumber)}
        />
        <span>
          {step} / {end}
        </span>
      </div>
      <div className="row">
        <button
          type="button"
          disabled={position === 0}
          onClick={() => stopAt(Math.ceil(position) - 1)}
        >
          이전 단계
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (position === end) seek(0);
            play(!playing);
          }}
        >
          {playing ? "일시정지" : "재생"}
        </button>
        <button type="button" disabled={position === end} onClick={() => stopAt(step + 1)}>
          다음 단계
        </button>
        <button type="button" onClick={() => stopAt(0)}>
          처음으로
        </button>
        <select
          aria-label="설명 재생 속도"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        >
          {[0.5, 1, 2].map((rate) => (
            <option key={rate} value={rate}>
              {rate}배속
            </option>
          ))}
        </select>
      </div>
    </figure>
  );
}

const fmt = (n: number) => Number(n.toFixed(3));
function Settings({
  gamma,
  setGamma,
  prize,
  setPrize,
}: {
  gamma: number;
  setGamma: (n: number) => void;
  prize: number;
  setPrize: (n: number) => void;
}) {
  return (
    <div className="row film-settings">
      <label>
        할인율 γ <b>{gamma}</b>
        <input
          aria-label="설명 할인율"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={gamma}
          onChange={(e) => setGamma(e.target.valueAsNumber)}
        />
      </label>
      <label>
        목표 보상 <b>{prize}</b>
        <input
          aria-label="설명 목표 보상"
          type="range"
          min={0}
          max={200}
          value={prize}
          onChange={(e) => setPrize(e.target.valueAsNumber)}
        />
      </label>
    </div>
  );
}

function Robot() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34">
      <title>배달 로봇</title>
      <path d="M17 9V4M7 26v5m20-5v5" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      <rect x="2" y="7" width="30" height="21" rx="7" fill="var(--accent)" />
      <rect x="6" y="11" width="22" height="12" rx="5" fill="var(--paper)" />
      <path d="M12 16v2m10-2v2" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function RouteFilm({ caption, reverse = false }: { caption: string; reverse?: boolean }) {
  const [gamma, setGamma] = useState(reverse ? 0.9 : 1);
  const [prize, setPrize] = useState(world.prize);
  const { rewards, values } = bellmanPath(prize, gamma);
  return (
    <Player caption={caption} end={reverse ? 6 : 5}>
      {(position) => {
        const step = Math.floor(position);
        const back = Math.max(0, step - 3);
        const count = reverse ? 4 : 6;
        const current = reverse ? Math.min(step, 6 - step) : step;
        return (
          <>
            <Settings {...{ gamma, setGamma, prize, setPrize }} />
            <div className="film-road" style={{ gridTemplateColumns: `repeat(${count},1fr)` }}>
              <div
                className="film-robot"
                aria-hidden="true"
                style={{
                  left: `${(100 * ((reverse ? Math.min(position, 3) : position) + 0.5)) / count}%`,
                }}
              >
                <Robot />
              </div>
              {reverse
                ? ["A", "B", "C", "목표"].map((name, i) => (
                    <div key={name} data-lit={current === i}>
                      <b>{name}</b>
                      <strong>{step >= 6 - i ? fmt(values[3 - i]) : "?"}</strong>
                      <small>{i < 3 ? `→ ${rewards[2 - i]}점` : "종료"}</small>
                    </div>
                  ))
                : [1, 2, 3, 4, 5, 6].map((k) => {
                    const value = prize * weightFor(k, gamma);
                    return (
                      <div key={k} data-lit={k === step + 1}>
                        <small>{k}걸음</small>
                        <div className="film-column">
                          <i
                            style={{
                              height: `${value / 2}%`,
                              opacity: Math.max(0, Math.min(1, position + 2 - k)),
                            }}
                          />
                        </div>
                        <b>{k <= step + 1 ? fmt(value) : "·"}</b>
                      </div>
                    );
                  })}
              {reverse && position >= 3 && (
                <span className="film-token" style={{ left: `${(6.5 - position) * 25}%` }}>
                  ← {fmt(values[back])}
                </span>
              )}
            </div>
            <output>
              {!reverse ? (
                <>
                  {step + 1}걸음에 도착 · {prize} × {gamma}
                  <sup>{step}</sup> ≈ <b>{fmt(prize * weightFor(step + 1, gamma))}점</b>
                </>
              ) : step < 3 ? (
                <>
                  이동 → {["A", "B", "C"][step]}에서 오른쪽으로 가면 {rewards[2 - step]}점을
                  받습니다.
                </>
              ) : step === 3 ? (
                "목표에 들어오며 보상을 받았습니다. 남은 가치 V(목표) = 0"
              ) : (
                <>
                  V({"CBA"[back - 1]}) = {rewards[back - 1]} + {gamma} ×{" "}
                  <b>{fmt(values[back - 1])}</b> ≈ {fmt(values[back])}
                </>
              )}
            </output>
            <small>
              {reverse
                ? "로봇은 오른쪽으로 이동합니다. 계산은 목표에서 출발점으로 한 칸씩 돌아옵니다."
                : "막대는 그 걸음에 배달을 마쳤을 때 목표 보상이 출발 시점에 기여하는 값입니다."}
            </small>
          </>
        );
      }}
    </Player>
  );
}

const origin = 3;
const uniform = [0.25, 0.25, 0.25, 0.25];
const squares = Array.from({ length: world.size ** 2 }, (_, i) => i);
const x = (s: number) => (s % world.size) * 40 + 20;
const y = (s: number) => Math.floor(s / world.size) * 40 + 20;

function RouteMap({
  route,
  progress,
  description,
  highlight,
}: {
  route: number[];
  progress: number;
  description: string;
  highlight?: string;
}) {
  const i = Math.floor(progress);
  const interpolate = (f: (s: number) => number) =>
    f(route[i]) + (progress - i) * (f(route[i + 1] ?? route[i]) - f(route[i]));
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={description}>
      {squares.map((s) => {
        const kind = tile(world, s);
        const active = !!highlight && highlight === kind;
        const label = s === world.start ? "" : kind;
        return (
          <g key={s} transform={`translate(${x(s)} ${y(s)})`}>
            <rect
              x="-18"
              y="-18"
              width="36"
              height="36"
              rx="5"
              strokeWidth={active ? 3 : 1}
              stroke={
                active
                  ? kind === "위험"
                    ? "var(--contrast)"
                    : "var(--accent)"
                  : !highlight && s === route[0]
                    ? "var(--accent)"
                    : "var(--line)"
              }
              fill={
                label === "벽" ? "var(--line)" : label === "목표" ? "var(--tint)" : "var(--paper)"
              }
            />
            <text
              textAnchor="middle"
              y={
                label === "벽"
                  ? 4
                  : s === world.start && route[0] === s && progress >= 0.5
                    ? 13
                    : -6
              }
              fontSize="10"
              fill={label === "위험" ? "var(--contrast)" : "var(--ink)"}
            >
              {s === route[0] ? (s === world.start ? "출발" : "평가") : label}
            </text>
          </g>
        );
      })}
      <polyline
        points={`${route
          .slice(0, i + 1)
          .map((s) => `${x(s)},${y(s)}`)
          .join(" ")} ${interpolate(x)},${interpolate(y)}`}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinejoin="round"
        opacity="0.7"
      />
      <g transform={`translate(${interpolate(x) - 10} ${interpolate(y) - 6}) scale(0.59)`}>
        <Robot />
      </g>
    </svg>
  );
}

const landmarks = [
  ["출발", "(5, 1)에서 배달 로봇이 출발합니다."],
  ["목표", "(1, 5)에 도착하면 100점을 받고 배달을 마칩니다."],
  ["위험", "(3, 3)과 (4, 4)에 들어갈 때마다 10점을 잃습니다. 배달은 계속됩니다."],
  ["벽", "벽이나 지도 밖으로는 갈 수 없습니다. 제자리에 머물러도 한 스텝을 씁니다."],
];

export function EnvironmentFilm({ caption }: { caption: string }) {
  return (
    <Player caption={caption} end={landmarks.length} duration={2600}>
      {(position) => {
        const focus = landmarks[Math.floor(position) - 1]?.[0];
        return (
          <div className="start-comparison film-samples">
            <RouteMap
              route={[world.start]}
              progress={0}
              description={
                focus
                  ? `지도에서 ${focus} 강조`
                  : "왼쪽 아래에서 출발해 오른쪽 위로 배달하는 격자 지도"
              }
              highlight={focus}
            />
            <div className="map-key">
              {landmarks.map(([kind, info]) => (
                <div key={kind} aria-current={focus === kind}>
                  <b>{kind}</b>
                  <span>{info}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }}
    </Player>
  );
}

const approach = [0, 0, 1].reduce(
  (path, action) => takeStep(path, action, true),
  begin(world.start),
);
const waypoints = [world.start, ...approach.history.map((step) => step.next)];

export function JourneyFilm({ caption }: { caption: string }) {
  const end = approach.history.length;
  return (
    <Player caption={caption} end={end} duration={950}>
      {(progress) => {
        const step = Math.floor(progress);
        const cell = waypoints[step];
        const here = `(${Math.floor(cell / world.size) + 1}, ${(cell % world.size) + 1})`;
        return (
          <div className="start-comparison film-samples">
            <RouteMap
              route={waypoints}
              progress={progress}
              description="출발점 (5, 1)에서 위로 두 번, 오른쪽으로 한 번 이동해 (3, 2)에 도착하는 경로"
            />
            <div>
              <b>출발점 (5, 1) · ↑ ↑ →</b>
              <p>
                현재 위치 {here} · {step}걸음
              </p>
              <p>지금까지 받은 보상의 합 {approach.history[step - 1]?.total ?? 0}점</p>
              <output>
                {step === end
                  ? "이제 (3, 2)에서 다음 행동을 고릅니다. 이 칸의 가치는 다음 보상부터 계산합니다."
                  : "로봇이 (3, 2)에 도착하면 잠시 멈춰 볼게요."}
              </output>
            </div>
          </div>
        );
      }}
    </Player>
  );
}

function samplePaths(first: number) {
  let rng = defaults.seed;
  let total = 0;
  return Array.from({ length: 100 }, (_, episode) => {
    let path = { ...begin(origin), rng };
    while (!path.last?.terminal && path.history.length < defaults.limit) {
      path = takeStep(path, first >= 0 && !path.last ? first : uniform, true);
    }
    rng = path.rng;
    const score = contributions(path.history, 1).reduce((a, b) => a + b, 0);
    total += score;
    return {
      route: [origin, ...path.history.map((t) => t.next)],
      score,
      mean: total / (episode + 1),
    };
  });
}

export function EstimateFilm({ caption }: { caption: string }) {
  const [first, change] = useState(-1);
  const samples = useMemo(() => samplePaths(first), [first]);
  const scale = Math.ceil(Math.max(100, ...samples.map((s) => Math.abs(s.mean))) / 100) * 100;
  const symbol = first < 0 ? "V" : `Q(${arrows[first]})`;
  return (
    <Player
      key={first}
      caption={caption}
      end={samples.length}
      duration={(n) => (n < 5 ? 2400 : 240)}
    >
      {(position) => {
        const n = Math.floor(position);
        const current = samples[Math.max(0, Math.ceil(position) - 1)];
        const { route } = current;
        const t = position === 0 ? 0 : position - Math.ceil(position) + 1;
        const progress = (route.length - 1) * Math.min(t * 1.25, 1);
        const completed = samples[n - 1];
        return (
          <>
            <label>
              첫 행동{" "}
              <select
                aria-label="설명 첫 행동"
                value={first}
                onChange={(e) => change(Number(e.target.value))}
              >
                <option value={-1}>균등 정책으로 선택 · V</option>
                {arrows.map((d, i) => (
                  <option value={i} key={d}>
                    {d} 고정 · Q
                  </option>
                ))}
              </select>
            </label>
            <small>
              별도 표본 · (1, 4)부터 평가 · 두 번째부터 네 방향 균등 · γ = 1 · 6회부터 빠르게 재생
            </small>
            <div className="start-comparison film-samples">
              <RouteMap
                route={route}
                progress={progress}
                description={`(1, 4)부터 평가한 ${Math.max(1, Math.ceil(position))}번째 경로`}
              />
              <div>
                <b>누적 평균 · {n}회 완료</b>
                <svg
                  viewBox="0 0 340 134"
                  role="img"
                  aria-label="완료한 경로 수에 따른 누적 평균 리턴"
                >
                  <path d="M30 10V110H330M30 60H330" fill="none" stroke="var(--muted)" />
                  <g fontSize="11" fill="var(--muted)">
                    <text x="0" y="14">
                      +{scale}
                    </text>
                    <text x="14" y="64">
                      0
                    </text>
                    <text x="0" y="114">
                      −{scale}
                    </text>
                    <text x="30" y="128">
                      1회
                    </text>
                    <text x="300" y="128">
                      100회
                    </text>
                  </g>
                  <polyline
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    points={samples
                      .slice(0, n)
                      .map((s, j) => `${30 + (300 * j) / 99},${60 - (50 * s.mean) / scale}`)
                      .join(" ")}
                  />
                  {completed && (
                    <circle
                      cx={30 + (300 * (n - 1)) / 99}
                      cy={60 - (50 * completed.mean) / scale}
                      r="4"
                      fill="var(--contrast)"
                    />
                  )}
                </svg>
                <output>
                  {completed
                    ? `${n}번째 리턴 ${fmt(completed.score)}점 · ${symbol} ≈ ${fmt(completed.mean)}점`
                    : `경로가 끝날 때마다 리턴을 평균해 ${symbol}를 추정합니다.`}
                </output>
              </div>
            </div>
          </>
        );
      }}
    </Player>
  );
}
