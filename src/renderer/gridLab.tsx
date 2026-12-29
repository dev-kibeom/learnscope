import { useEffect, useEffectEvent, useState } from "react";
import type { Lesson } from "../core/content";
import { original, place, type World } from "../core/grid";
import { schedule } from "../core/playback";
import { advanceGrid, create, type Params, type Run, restart } from "../core/qLearning";
import type { Experiment } from "../core/session";
import { Metrics } from "./gridMetrics";
import { Board, coord, explanation, type Focus, Formula, fmt, focusOf, QTable } from "./gridView";
import "./grid.css";

type Props = {
  movementOnly?: boolean;
  scene: NonNullable<Lesson["grid"]>;
  unit: string;
  block: string;
  mode: string;
  state: Experiment;
  update: (p: Partial<Experiment>) => void;
  playing: boolean;
  play: (on: boolean) => void;
};
const fields = {
  alpha: "학습률 α",
  gamma: "할인율 γ",
  epsilon: "초기 ε",
  decay: "감소 배율",
  floor: "최소 ε",
  limit: "최대 이동",
  seed: "난수 시드",
};
function Settings({ run, apply }: { run: Run; apply: (r: Run) => void }) {
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        const number = (k: string) => Number(data.get(k));
        const p = { ...run.p };
        for (const k of Object.keys(fields) as (keyof Params)[]) p[k] = number(k);
        if (p.floor > p.epsilon) {
          setError("최소 ε를 초기 ε 이하로 설정하세요.");
          return;
        }
        const size = number("size");
        const w =
          size === run.w.size
            ? run.w
            : { size, start: size * (size - 1), goal: size - 1, risks: [], walls: [] };
        apply(
          create({ ...w, prize: number("prize"), loss: number("loss"), cost: number("cost") }, p),
        );
        setError("");
      }}
    >
      <div className="row">
        {(Object.keys(fields) as (keyof Params)[]).map((k) => (
          <label key={k}>
            {fields[k]}
            <input
              name={k}
              type="number"
              required
              defaultValue={run.p[k]}
              min={k === "limit" ? 1 : 0}
              max={k === "limit" ? Number.MAX_SAFE_INTEGER : k === "seed" ? 4294967295 : 1}
              step={k === "limit" || k === "seed" ? 1 : "any"}
            />
          </label>
        ))}
        <label>
          한 변의 칸 수
          <input name="size" type="number" required min={2} defaultValue={run.w.size} />
        </label>
        {(["prize", "loss", "cost"] as const).map((k, i) => (
          <label key={k}>
            {["목표 보상", "위험 보상", "이동 보상"][i]}
            <input type="number" required name={k} step="any" defaultValue={run.w[k]} />
          </label>
        ))}
      </div>
      <small>
        설정 적용 시 Q와 기록을 초기화합니다. 크기를 바꾸면 빈 격자의 왼쪽 아래와 오른쪽 위에 출발과
        목표를 둡니다. ε는 매 회 종료 후 배율을 곱해 최솟값까지만 내립니다.
      </small>
      {error && <mark>{error}</mark>}
      <button type="submit">설정 적용 · 새로 시작</button>
      <button type="button" onClick={() => apply(create(original, run.p))}>
        기본 환경 복원
      </button>
      <button type="button" onClick={() => apply(create())}>
        기본값으로 초기화
      </button>
    </form>
  );
}
export function GridLab({
  movementOnly,
  scene,
  unit,
  block,
  mode,
  state,
  update,
  playing,
  play,
}: Props) {
  const [initial] = useState(() => create());
  const train = state.grid ?? initial;
  const r = state.evaluation ?? train;
  const { w, p, event: e, phase: t } = r;
  const [metricsVisible, setMetricsVisible] = useState(mode === "자유 실험");
  const [speed, setSpeed] = useState(1);
  const [unitChoice, setFine] = useState<boolean>();
  const fine = unitChoice ?? mode === "원리 관찰";
  const [layer, setLayer] = useState("경로");
  const [brush, setBrush] = useState("선택");
  const [keep, setKeep] = useState(false);
  const [batch, setBatch] = useState<{ run: Run; count: number }>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [motion, setMotion] = useState(false);
  const [selection, setSelection] = useState<Focus>();
  const focus = selection && selection.i < r.q.length ? selection : focusOf(r);
  const [copied, setCopied] = useState("");
  const line = schedule([
    scene.cues.map((c, i) => ({ ...c, id: String(i), effects: [], focus: [] })),
  ]);
  const cue = line.steps[t - 1];
  const delay = fine && cue ? cue.end - cue.start : 800;
  function show(next: Run, animate = false) {
    setMotion(animate && !r.ended && next.path.length === r.path.length + 1);
    setSelection(undefined);
    setCopied("");
    update(next.evaluating ? { evaluation: next } : { grid: next, evaluation: undefined });
  }
  function stop() {
    play(false);
    setBatch(undefined);
  }
  function replace(next: Run) {
    stop();
    setVersion((v) => v + 1);
    show(next);
  }
  function edit(world: World) {
    if (world === w) return;
    replace(create(world, p, keep ? r : undefined));
  }
  const publish = useEffectEvent((next: Run, animate = false) => {
    show(next, animate);
    if (next.ended) play(false);
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      const next = advanceGrid(r, fine ? "phase" : "action");
      publish(next, true);
    }, delay / speed);
    return () => clearTimeout(timer);
  }, [playing, r, fine, speed, delay]);
  useEffect(() => {
    if (!batch) return;
    const worker = new Worker(new URL("../worker/grid.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data.error) setError(data.error);
      else publish(data.run);
      setBatch(undefined);
    };
    worker.onerror = (ev) => {
      setError(ev.message);
      setBatch(undefined);
    };
    worker.postMessage(batch);
    return () => worker.terminate();
  }, [batch]);
  function fast(count: number) {
    play(false);
    setError("");
    setBatch({ run: r, count });
  }
  const episode = r.history.length + (r.ended ? 0 : 1);
  const context = JSON.stringify(
    {
      unit,
      block,
      mode,
      layer,
      episode,
      step: r.path.length - 1,
      phase: t,
      evaluating: r.evaluating,
      world: w,
      params: p,
      epsilon: e?.epsilon ?? r.epsilon,
      position: r.s,
      selected: focus,
      q: r.q[focus.i],
      calculation: explanation(r),
      meaning: cue?.text,
      total: r.total,
      ended: r.ended,
      action: e && {
        s: e.s,
        a: e.a,
        explore: e.explore,
        draw: e.draw,
        before: e.before,
        next: t >= 4 ? e.next : undefined,
        reward: t >= 5 ? e.reward : undefined,
        max: t >= 6 ? e.max : undefined,
        target: t >= 7 ? e.target : undefined,
        delta: t >= 8 ? e.delta : undefined,
        after: t >= 9 ? r.q[e.s] : undefined,
      },
      legend: "칸은 왼쪽 위 0부터 행 순서, 행동은 위·오른쪽·아래·왼쪽 순서",
    },
    null,
    2,
  );
  return (
    <section className="q-lab">
      <div className="row">
        <b>
          {r.evaluating ? "평가" : "학습"} · 에피소드 {episode}
        </b>{" "}
        <span>
          이동 {r.path.length - 1} / {p.limit}　누적 {fmt(r.total)}　ε{" "}
          {fmt(e?.epsilon ?? r.epsilon)}
        </span>
        <span className="push" />
        {r.ended && (
          <b>
            {e?.success ? "목표 도착" : e?.terminal ? "위험 진입" : "이동 한도"} · 다음 ε{" "}
            {fmt(r.epsilon)}
          </b>
        )}
        <button type="button" onClick={() => replace(r.evaluating ? train : create(w, p, r, true))}>
          {r.evaluating ? "학습 복귀" : "정책 평가"}
        </button>
      </div>
      {r.evaluating && (
        <small>
          평가 · 탐험과 갱신 없이 동률에서 균등 추첨합니다. 학습 복귀 시 평가 기록을 닫습니다.
        </small>
      )}
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (playing || batch) stop();
            else play(true);
          }}
        >
          {batch ? "고속 실행 취소" : playing ? "일시정지" : "재생"}
        </button>
        <select
          aria-label="재생 단위"
          value={fine ? "phase" : "action"}
          onChange={(ev) => setFine(ev.target.value === "phase")}
        >
          <option value="phase">계산별</option>
          <option value="action">행동별</option>
        </select>
        <select
          aria-label="배속"
          value={speed}
          onChange={(ev) => setSpeed(Number(ev.target.value))}
        >
          {[0.25, 0.5, 1, 2, 4, 8].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            stop();
            show(advanceGrid(r, "phase"), true);
          }}
        >
          계산 단계
        </button>
        <button
          type="button"
          onClick={() => {
            stop();
            show(advanceGrid(r, "action"), true);
          }}
        >
          한 행동
        </button>
        <button type="button" onClick={() => fast(1)}>
          한 에피소드
        </button>
        <form
          className="row"
          onSubmit={(ev) => {
            ev.preventDefault();
            fast(Number(new FormData(ev.currentTarget).get("count")));
          }}
        >
          <input
            aria-label="실행 횟수"
            name="count"
            type="number"
            min={1}
            max={Number.MAX_SAFE_INTEGER}
            required
            defaultValue={300}
          />
          <button type="submit">{r.evaluating ? "고속 평가" : "고속 학습"}</button>
        </form>
      </div>
      {error && <mark>{error}</mark>}
      {batch && (
        <small>완료할 에피소드 {batch.count}개 계산 중 · 취소하면 실행 전 상태를 유지합니다.</small>
      )}
      <details open={mode === "자유 실험" && !r.evaluating}>
        <summary>설정 · 환경과 학습 파라미터</summary>
        {r.evaluating ? (
          <small>학습으로 복귀해 설정을 변경하세요.</small>
        ) : (
          <Settings key={version} run={r} apply={replace} />
        )}
      </details>
      <div className="q-panels">
        <div>
          <div className="row">
            {["경로", "행동 가치", "정책", "가치", "방문"].map((v) => (
              <button type="button" key={v} aria-pressed={layer === v} onClick={() => setLayer(v)}>
                {v}
              </button>
            ))}
          </div>
          <Board
            r={r}
            focus={focus}
            pick={(f) =>
              brush === "선택" || r.evaluating ? setSelection(f) : edit(place(w, f.i, brush))
            }
            layer={layer}
            speed={motion ? speed : 0}
          />
          <small>
            ● {coord(r, r.s)}　{e ? (e.explore ? "갈색 · 탐험" : "청록 · 활용") : "대기"}
            {"　"}
            {layer === "경로"
              ? "점선은 이번 경로"
              : layer === "정책"
                ? "동률은 모두 표시"
                : layer === "방문"
                  ? "진할수록 자주 방문"
                  : "청록은 양수 · 갈색은 음수 · 진할수록 큰 절댓값"}
          </small>
          {!r.evaluating && (
            <div className="row">
              <label>
                격자 편집{" "}
                <select value={brush} onChange={(ev) => setBrush(ev.target.value)}>
                  {["선택", "출발", "목표", "벽", "위험", "지우기"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={keep}
                  onChange={(ev) => setKeep(ev.target.checked)}
                />{" "}
                Q 유지 편집
              </label>
            </div>
          )}
          {brush !== "선택" && !r.evaluating && (
            <small>
              출발과 목표는 다른 칸으로 옮기세요. 편집하면{" "}
              {keep ? "벽과 종료 칸 외의 Q만 유지하고" : "Q를 지우고"} 기록과 난수를 초기화합니다.
            </small>
          )}
        </div>
        <div>
          {movementOnly && (!t || t === 10) ? (
            <>
              <h3>한 걸음의 기록</h3>
              <p>
                {e ? (
                  <>
                    {coord(r, e.s)}에서 {["위", "오른쪽", "아래", "왼쪽"][e.a]} 선택 →{" "}
                    {coord(r, r.s)} {e.blocked && "· 충돌"} · 보상 {e.reward}
                  </>
                ) : (
                  "출발 칸에서 한 행동을 눌러 보세요."
                )}
              </p>
              <p>
                목표 {w.prize} · 위험 {w.loss} · 그 밖의 이동 {w.cost}
              </p>
              <details>
                <summary>Q 값과 계산 근거</summary>
                <Formula r={r} focus={focus} pick={setSelection} hint={cue?.text} />
              </details>
            </>
          ) : (
            <Formula r={r} focus={focus} pick={setSelection} hint={cue?.text} />
          )}
          <details open={mode === "원리 관찰"}>
            <summary>Q-Table · 전체 상태</summary>
            <QTable r={r} focus={focus} pick={setSelection} />
          </details>
        </div>
      </div>
      <div className="row">
        <button
          type="button"
          onClick={() => {
            stop();
            show(restart(r));
          }}
        >
          에피소드 재시작
        </button>
        {!r.evaluating && (
          <button type="button" onClick={() => replace(create(w, p))}>
            전체 학습 초기화
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            stop();
            update({ baseline: r });
          }}
        >
          {state.baseline ? "A 교체" : "A로 저장"}
        </button>
        {state.baseline && <small>A · {state.baseline.history.length}회 저장됨</small>}
      </div>
      <details
        open={mode === "자유 실험"}
        onToggle={(ev) => setMetricsVisible(ev.currentTarget.open)}
      >
        <summary>학습 지표 · A와 비교</summary>
        {metricsVisible && (
          <Metrics
            r={r}
            baseline={state.baseline}
            restore={() => {
              if (state.baseline) replace(state.baseline);
            }}
          />
        )}
      </details>
      <details>
        <summary>이동과 기록 규칙</summary>
        <p>
          좌표는 위에서부터 행, 왼쪽부터 열입니다. 벽과 경계는 제자리에서 이동 보상 {w.cost}을
          받습니다. 목표 {w.prize}와 위험 {w.loss}은 즉시 종료합니다. 한도만 닿으면 다음 최대값을
          포함합니다. 재생은 에피소드 끝에서 멈추며 실행 횟수에는 진행 중인 회차가 포함됩니다.
        </p>
        <p>
          방문은 출발과 충돌을 포함합니다. 재시작은 지금까지 반영한 Q와 방문, 난수를 유지하고 새
          경로를 시작합니다. 전체 초기화는 현재 설정과 A를 남깁니다. A는 현재 실행 한 개를
          저장합니다.
        </p>
      </details>
      <details>
        <summary>외부 AI에 질문할 학습 맥락</summary>
        <textarea aria-label="공유 미리보기" readOnly value={context} />
        <button
          type="button"
          onClick={async () => {
            stop();
            try {
              await navigator.clipboard.writeText(context);
              setCopied("복사됨");
            } catch {
              setCopied("미리보기를 직접 복사하세요");
            }
          }}
        >
          맥락 복사
        </button>{" "}
        {copied}
      </details>
    </section>
  );
}
