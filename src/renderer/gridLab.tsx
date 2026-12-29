import { useEffect, useEffectEvent, useState } from "react";
import type { Lesson } from "../core/content";
import { arrows, original, place, type World } from "../core/grid";
import { schedule } from "../core/playback";
import {
  acceptingAction,
  advanceGrid,
  best,
  capacity,
  create,
  type Params,
  type Run,
  restart,
  validateCount,
} from "../core/qLearning";
import type { Experiment } from "../core/session";
import { Metrics } from "./gridMetrics";
import {
  actionEpsilon,
  Board,
  coord,
  explanation,
  type Focus,
  Formula,
  fmt,
  focusOf,
  highlighted,
  QTable,
} from "./gridView";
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
function Settings({ run, apply, stop }: { run: Run; apply: (r: Run) => void; stop: () => void }) {
  const [error, setError] = useState("");
  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        stop();
        const data = new FormData(ev.currentTarget);
        const number = (k: string) => (data.get(k) ? Number(data.get(k)) : NaN);
        const p = { ...run.p };
        for (const k of Object.keys(fields) as (keyof Params)[]) p[k] = number(k);
        const size = number("size");
        const w =
          size === run.w.size
            ? run.w
            : { size, start: size * (size - 1), goal: size - 1, risks: [], walls: [] };
        try {
          const next = create(
            { ...w, prize: number("prize"), loss: number("loss"), cost: number("cost") },
            p,
          );
          apply({ ...next, manual: run.manual });
          setError("");
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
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
              max={k === "limit" ? capacity.limit : k === "seed" ? 4294967295 : 1}
              step={k === "limit" || k === "seed" ? 1 : "any"}
            />
          </label>
        ))}
        <label>
          한 변의 칸 수
          <input
            name="size"
            type="number"
            required
            min={2}
            max={capacity.size}
            defaultValue={run.w.size}
          />
        </label>
        {(["prize", "loss", "cost"] as const).map((k, i) => (
          <label key={k}>
            {["목표 보상", "위험 보상", "이동 보상"][i]}
            <input type="number" required name={k} step="any" defaultValue={run.w[k]} />
          </label>
        ))}
      </div>
      <small>
        한 변 2~{capacity.size}칸 · 최대 이동 {capacity.limit}걸음까지. 설정 적용 시 Q와 기록을
        초기화합니다. 크기를 바꾸면 빈 격자의 왼쪽 아래와 오른쪽 위에 출발과 목표를 둡니다. 자동
        선택을 포함한 학습 회차마다 ε에 배율을 곱해 최솟값까지만 내립니다.
      </small>
      {error && <mark>{error}</mark>}
      <button type="submit">설정 적용 · 새로 시작</button>
      <button
        type="button"
        onClick={() => apply({ ...create(original, run.p), manual: run.manual })}
      >
        기본 환경 복원
      </button>
      <button type="button" onClick={() => apply({ ...create(), manual: run.manual })}>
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
  const operation = focusOf(r);
  const focus = selection && selection.i < r.q.length ? selection : operation;
  const [copied, setCopied] = useState("");
  const line = schedule([
    scene.cues.map((c, i) => ({ ...c, id: String(i), effects: [], focus: [] })),
  ]);
  const cue = line.steps[t - 1];
  const hint =
    t === 3 && e?.manual
      ? "직접 고른 행동입니다. 난수와 ε를 사용하지 않습니다."
      : t === 3 && r.evaluating
        ? "최대 행동 중 하나를 균등 추첨합니다."
        : t === 9 && r.evaluating
          ? "평가에서는 오차만 관찰하고 표를 유지합니다."
          : cue?.text;
  const waiting = acceptingAction(r);
  const atChoice = waiting && t === 2;
  const reason = e?.manual ? "수동" : r.evaluating ? "평가" : e?.explore ? "탐험" : "활용";
  const delay = fine && cue ? cue.end - cue.start : 800;
  function show(next: Run, animate = false) {
    setError("");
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
    replace({ ...create(world, p, keep ? r : undefined), manual: r.manual });
  }
  function step(kind: "action" | "phase", action?: number) {
    try {
      const next = advanceGrid(r, kind, 1, action);
      show(next, true);
      if (next.ended || (next.manual && next.phase === 2)) play(false);
    } catch (err) {
      stop();
      setError(String(err));
    }
  }
  function input(a: number) {
    if (!waiting || batch) return;
    stop();
    step(fine ? "phase" : "action", a);
  }
  const keyInput = useEffectEvent(input);
  useEffect(() => {
    if (!r.manual || batch) return;
    function keydown(ev: KeyboardEvent) {
      if (
        ev.defaultPrevented ||
        ev.altKey ||
        ev.metaKey ||
        ev.ctrlKey ||
        ev.shiftKey ||
        ev.isComposing
      )
        return;
      if (
        ev.target instanceof HTMLElement &&
        (ev.target.isContentEditable || ev.target.closest("input, textarea, select"))
      )
        return;
      const a = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(ev.key);
      if (a < 0) return;
      ev.preventDefault();
      if (!ev.repeat) keyInput(a);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [r.manual, batch]);
  const tick = useEffectEvent((from: Run, byPhase: boolean) => {
    if (playing && r === from) step(byPhase ? "phase" : "action");
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => tick(r, fine), delay / speed);
    return () => clearTimeout(timer);
  }, [playing, delay, speed, r, fine]);
  const finish = useEffectEvent((request: typeof batch, result: { run: Run; error?: string }) => {
    if (!request || batch !== request) return;
    if (result.error) setError(result.error);
    else show({ ...result.run, history: request.run.history.concat(result.run.history) });
    setBatch(undefined);
  });
  useEffect(() => {
    if (!batch) return;
    const worker = new Worker(new URL("../worker/grid.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => finish(batch, data);
    worker.onerror = (ev) => finish(batch, { error: ev.message, run: batch.run });
    // 완료된 통계는 다음 전이에 쓰이지 않으므로 새 회차만 왕복한다.
    worker.postMessage({ ...batch, run: { ...batch.run, history: [] } });
    return () => worker.terminate();
  }, [batch]);
  function fast(count: number) {
    stop();
    try {
      validateCount(r.history.length, count);
      setError("");
      setBatch({ run: r, count });
    } catch (err) {
      setError(String(err));
    }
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
      control: r.evaluating ? "평가" : r.manual ? "수동" : "자동",
      manualSteps: r.manualSteps ?? 0,
      world: w,
      params: p,
      epsilon: actionEpsilon(r),
      nextEpsilon: r.ended ? r.epsilon : undefined,
      position: r.s,
      selected: focus,
      q: t >= 2 ? r.q[focus.i] : undefined,
      calculation: explanation(r),
      meaning: hint,
      total: r.total,
      ended: r.ended,
      operationFocus: {
        i: operation.i,
        actions: [0, 1, 2, 3].filter((a) => highlighted(r, operation.i, a)),
      },
      action: e && {
        source: reason,
        s: e.s,
        a: e.a,
        explore: r.evaluating ? undefined : e.explore,
        draw: r.evaluating ? undefined : e.draw,
        before: e.before,
        next: t >= 4 ? e.next : undefined,
        blocked: t >= 4 ? e.blocked : undefined,
        reward: t >= 5 ? e.reward : undefined,
        future: t >= 6 && !e.terminal ? e.future : undefined,
        terminal: t >= 5 ? e.terminal : undefined,
        max: t >= 6 ? e.max : undefined,
        target: t >= 7 ? e.target : undefined,
        delta: t >= 8 ? e.delta : undefined,
        after: t >= 9 ? r.q[e.s] : undefined,
        updateApplied: t >= 9 ? !r.evaluating : undefined,
        change: t >= 9 ? r.q[e.s][e.a] - e.before[e.a] : undefined,
        policy: t === 10 ? { before: best(e.before), after: best(r.q[e.s]) } : undefined,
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
          {actionEpsilon(r) ?? "미사용"}
        </span>
        <span className="push" />
        {!r.evaluating &&
          [false, true].map((manual) => (
            <button
              key={String(manual)}
              type="button"
              aria-pressed={!!r.manual === manual}
              onClick={() => {
                stop();
                show({ ...r, manual });
              }}
            >
              {manual ? "수동 학습" : "자동 학습"}
            </button>
          ))}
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
      {r.manual && (
        <div className="row q-input">
          {arrows.map((arrow, a) => (
            <button
              type="button"
              aria-label={["위로", "오른쪽으로", "아래로", "왼쪽으로"][a]}
              disabled={!waiting || !!batch}
              key={arrow}
              onClick={() => input(a)}
            >
              {arrow}
            </button>
          ))}
          <small>
            {waiting
              ? `방향 버튼 또는 방향키로 선택 · ${fine ? "계산 3에서 정지" : "한 행동 완료"}`
              : "이미 선택한 행동입니다. 계산 단계나 한 행동으로 마친 뒤 다시 선택하세요."}{" "}
            고속 실행은 자동 학습에서 사용합니다.
          </small>
        </div>
      )}
      {r.evaluating && (
        <small>
          평가 · 탐험과 갱신 없이 동률에서 균등 추첨합니다. 학습 복귀 시 평가 기록을 닫습니다.
        </small>
      )}
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={atChoice}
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
          disabled={atChoice}
          onClick={() => {
            stop();
            step("phase");
          }}
        >
          계산 단계
        </button>
        <button
          type="button"
          disabled={atChoice}
          onClick={() => {
            stop();
            step("action");
          }}
        >
          한 행동
        </button>
        {!r.manual && (
          <>
            <button type="button" onClick={() => fast(1)}>
              한 에피소드
            </button>
            <form
              noValidate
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
                max={capacity.episodes - r.history.length}
                required
                defaultValue={300}
              />
              <button type="submit">{r.evaluating ? "고속 평가" : "고속 학습"}</button>
            </form>
          </>
        )}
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
          <Settings key={version} run={r} apply={replace} stop={stop} />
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
            ● {coord(r, r.s)}　{e ? reason : "대기"}
            {"　"}
            {layer === "경로"
              ? "점선은 이번 경로"
              : layer === "정책"
                ? t === 9
                  ? "갱신 전 정책 · 계산 10에서 변경 확인"
                  : "동률은 모두 표시"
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
                <Formula r={r} focus={focus} pick={setSelection} hint={hint} />
              </details>
            </>
          ) : (
            <Formula r={r} focus={focus} pick={setSelection} hint={hint} />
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
          <button type="button" onClick={() => replace({ ...create(w, p), manual: r.manual })}>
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
          완료 통계는 실행별 {capacity.episodes}회까지 남깁니다. 방문은 출발과 충돌을 포함합니다.
          재시작은 지금까지 반영한 Q와 방문, 난수를 유지하고 새 경로를 시작합니다. 전체 초기화는
          현재 설정과 A를 남깁니다. A는 현재 실행 한 개를 저장합니다.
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
