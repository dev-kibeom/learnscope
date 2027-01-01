import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { library } from "../core/content";
import type { Book } from "../core/records";
import { subjectLinks, subjects } from "../core/subjects";
import { SubjectInfo } from "./subjectInfo";
import "./atlas.css";

// 좌표는 1000 × 480 지도 안의 분야 중심이다.
const regions = [
  {
    field: "수학",
    x: 466,
    y: 110,
    color: "#14ac92",
    shore:
      "M307 115Q292 69 358 57T451 19Q517 2 561 43T641 80Q672 127 607 157T512 198Q466 210 401 188T307 115Z",
    sketch: (
      <>
        <path d="M-38 13H37M-17 22V-21M-17 13L14 -18 30 13Z M-17 13L-33 -4 14 -18" />
        <circle cx="14" cy="-18" r="3" fill="currentColor" />
      </>
    ),
  },
  {
    field: "AI",
    x: 494,
    y: 338,
    color: "#ae79e4",
    shore:
      "M332 320C330 259 401 265 447 240S563 213 598 255 668 269 666 329 598 378 574 425 470 465 438 434 324 401 332 320Z",
    sketch: (
      <>
        {[-16, 0, 16].map((y) => (
          <g key={y}>
            <path d={`M-30 ${y}L0 -12 30 ${y} 0 12Z`} />
            <circle cx="-30" cy={y} r="3" />
            <circle cx="30" cy={y} r="3" />
          </g>
        ))}
        <circle cy="-12" r="4" fill="currentColor" />
        <circle cy="12" r="4" fill="currentColor" />
      </>
    ),
  },
  {
    field: "컴퓨터 비전",
    x: 822,
    y: 137,
    color: "#ed9950",
    shore:
      "M690 116Q658 65 736 45T862 36Q928 30 928 79T976 150Q982 203 913 212T815 241Q733 247 718 199T690 116Z",
    sketch: (
      <>
        <path d="M-35 -9V-19H-24 M24 -19H35V-9 M35 9V19H24 M-24 19H-35V9 M-26 0Q0 -27 26 0Q0 27 -26 0Z" />
        <circle r="9" />
        <circle r="3" fill="currentColor" />
      </>
    ),
  },
  {
    field: "컴퓨터 과학",
    x: 157,
    y: 139,
    color: "#4489d2",
    shore: "M26 134Q4 70 73 67T158 28Q223 15 239 79T290 151Q302 212 230 213T124 244Q62 251 55 202Z",
    sketch: (
      <>
        <rect x="-19" y="-19" width="38" height="38" rx="4" />
        <path d="M-9 -9H9V9H-9Z M-29 -10H-19M-29 0H-19M-29 10H-19M19 -10H29M19 0H29M19 10H29M-10 -27V-19M0 -27V-19M10 -27V-19M-10 19V27M0 19V27M10 19V27" />
      </>
    ),
  },
  {
    field: "네트워크",
    x: 178,
    y: 365,
    color: "#48a6b9",
    shore:
      "M45 349Q58 294 131 292T217 257Q297 253 288 328T312 417Q298 461 222 443T105 453Q30 456 45 349Z",
    sketch: (
      <>
        <path d="M-31 -12L0 0 30 -16M-23 17L0 0 26 16M0 0V-18" />
        {[
          [-31, -12],
          [30, -16],
          [-23, 17],
          [26, 16],
          [0, -18],
          [0, 0],
        ].map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="4" fill="currentColor" />
        ))}
      </>
    ),
  },
  {
    field: "로보틱스",
    x: 834,
    y: 362,
    color: "#d66c76",
    shore:
      "M691 362Q682 301 744 287T848 269C886 248 965 272 952 329S993 407 936 435 840 444 787 451 715 420 691 362Z",
    sketch: (
      <>
        <path d="M-36 21H7L1 13H-28ZM-24 13L-31 -8 -6 -23 19 -12 15 -4 -6 -13 -20 -4 -12 13M17 -8L26 -3M36 -7L26 -3 22 8" />
        <circle cx="-26" cy="-6" r="5" />
      </>
    ),
  },
];

type View = Pick<ReturnType<typeof library>, "routes" | "concepts"> & {
  inspected?: string;
  inspect: (name?: string) => void;
  book: Book;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
};

export function Atlas({ inspected, inspect, routes, book, select, concepts, open }: View) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [full, setFull] = useState(false);
  const [hover, highlight] = useState<string>();
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const extra = routes.filter((r) => !subjects[r.subject] || subjects[r.subject].field !== r.field);
  const scale = useCallback((factor: number, x?: number, y?: number) => {
    const box = viewport.current;
    if (!box) return;
    const px = x ?? box.clientWidth / 2,
      py = y ?? box.clientHeight / 2;
    const before = box.scrollWidth;
    const left = box.scrollLeft + px,
      top = box.scrollTop + py;
    if (!factor) setShowAll(false);
    flushSync(() => setZoom((z) => Math.min(4, Math.max(1, z * factor))));
    const ratio = box.scrollWidth / before;
    box.scrollTo(left * ratio - px, top * ratio - py);
  }, []);
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    function wheel(e: WheelEvent) {
      const bounds = box?.getBoundingClientRect();
      if (!bounds || !e.deltaY) return;
      if (e.deltaY > 0 && box && box.scrollWidth === box.clientWidth && !document.fullscreenElement)
        return;
      e.preventDefault();
      scale(Math.exp(-e.deltaY / 600), e.clientX - bounds.left, e.clientY - bounds.top);
    }
    function fullscreen() {
      setFull(Boolean(document.fullscreenElement));
    }
    box.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      box.removeEventListener("wheel", wheel);
      document.removeEventListener("fullscreenchange", fullscreen);
    };
  }, [scale]);
  const detailed = showAll || zoom >= 1.4;
  const nodes = regions.flatMap(({ field, x, y }) => {
    const names = Object.keys(subjects).filter((name) => subjects[name].field === field);
    return (detailed ? names : names.slice(0, 3)).map((name, i) => ({
      name,
      field,
      x: x + (detailed ? (i % 2 ? 58 : -58) : [0, -57, 57][i]),
      y: y + (detailed ? -43 + Math.floor(i / 2) * 27 : [4, 33, 33][i]),
    }));
  });
  const focus = inspected ?? hover;
  const edges = subjectLinks(routes);
  const visible = edges.filter(({ from, to, kind }) =>
    focus
      ? from === focus || to === focus
      : kind === "공통 학습 자료" ||
        (detailed
          ? subjects[from].field === subjects[to].field
          : [
              "선형대수/강화학습",
              "자료구조/알고리즘",
              "운영체제/분산 시스템",
              "강화학습/로봇 지능",
              "3D 비전/SLAM",
              "네트워크 기초/TCP/IP",
              "머신러닝/딥러닝",
            ].includes(`${from}/${to}`)),
  );
  const selected = routes.find(
    (r) => r.subject === inspected && r.field === subjects[r.subject]?.field,
  );
  function showField(x: number, y: number) {
    const box = viewport.current;
    if (!box) return;
    flushSync(() => setZoom(2));
    box.scrollTo(
      (box.scrollWidth * x) / 1000 - box.clientWidth / 2,
      (box.scrollHeight * y) / 480 - box.clientHeight / 2,
    );
  }
  return (
    <section className="atlas" aria-label="전체 지식 지도">
      <div
        className="map-window"
        ref={viewport}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest("button")) return;
          const box = e.currentTarget;
          box.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d) e.currentTarget.scrollTo(d.left + d.x - e.clientX, d.top + d.y - e.clientY);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <div className="map-sheet" data-detailed={detailed} style={{ width: `${zoom * 100}%` }}>
          <svg viewBox="0 0 1000 480" aria-hidden="true" fill="none" stroke="currentColor">
            <title>분야별 지식 지도</title>
            {regions.map(({ field, x, y, color, shore, sketch }) => {
              const active = routes.filter((r) => r.field === field);
              const visited = active.some((r) => book.sessions[r.id]);
              const emphasis = focus && subjects[focus].field === field;
              return (
                <g key={field} style={{ color }} opacity={active.length ? 1 : 0.65}>
                  <path
                    d={shore}
                    strokeWidth={emphasis ? 3 : 1.5}
                    strokeDasharray={active.length ? undefined : "5 5"}
                    fill={color}
                    fillOpacity={emphasis ? 0.38 : visited ? 0.27 : active.length ? 0.16 : 0.09}
                  />
                  <path
                    d={shore}
                    transform={`translate(${x} ${y}) scale(.91) translate(${-x} ${-y})`}
                    opacity=".45"
                  />
                  <g
                    visibility={detailed ? "hidden" : undefined}
                    transform={`translate(${x} ${y - 64}) scale(.65)`}
                    stroke="var(--ink)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  >
                    {sketch}
                  </g>
                </g>
              );
            })}
            <defs>
              {["var(--accent)", "var(--contrast)"].map((color, i) => (
                <marker
                  key={color}
                  id={i ? "application" : "prior"}
                  viewBox="0 0 8 8"
                  refX="4"
                  refY="4"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path fill={color} stroke="none" d="M0 0L8 4L0 8Z" />
                </marker>
              ))}
            </defs>
            {visible.map(({ from, to, kind }) => {
              const a = nodes.find((n) => n.name === from),
                b = nodes.find((n) => n.name === to);
              if (!a || !b) return null;
              const shared = kind === "공통 학습 자료",
                related = kind === "관련 과목",
                app = kind === "응용 분야";
              const dx = b.x - a.x,
                dy = b.y - a.y;
              const bend = Math.min(30, Math.hypot(dx, dy) * 0.13);
              const mx = (a.x + b.x) / 2 + (Math.abs(dx) < Math.abs(dy) ? bend : 0);
              const my = (a.y + b.y) / 2 - (Math.abs(dx) >= Math.abs(dy) ? bend : 0);
              const path = `M${a.x} ${a.y} Q${mx - dx / 4} ${my - dy / 4} ${mx} ${my} T${b.x} ${b.y}`;
              return (
                <g key={from + to + kind} data-kind={kind} opacity={focus ? 1 : 0.55}>
                  <path
                    d={path}
                    stroke={app ? "var(--contrast)" : related ? "var(--muted)" : "var(--accent)"}
                    strokeWidth={shared ? 4 : app ? 2 : 1.45}
                    strokeDasharray={related ? "4 4" : undefined}
                    markerMid={
                      shared || related ? undefined : app ? "url(#application)" : "url(#prior)"
                    }
                  />
                  {shared && <path d={path} stroke="var(--paper)" strokeWidth="1.6" />}
                </g>
              );
            })}
          </svg>
          {regions.map(({ field, x, y }) => {
            const choices = routes.filter((r) => r.field === field);
            const r = choices.find((r) => r.id === book.last) ?? choices[0];
            const s = r && book.sessions[r.id];
            const total = Object.values(subjects).filter(
              (subject) => subject.field === field,
            ).length;
            return (
              <div
                className="territory"
                key={field}
                style={{ left: `${x / 10}%`, top: `${y / 4.8}%` }}
              >
                <button
                  type="button"
                  className="region-title"
                  onClick={() => (r ? select(r.id) : showField(x, y))}
                >
                  {field}
                </button>
                {!detailed && (
                  <button type="button" className="region-count" onClick={() => showField(x, y)}>
                    {s &&
                      `${book.last === r.id ? "◆ 최근 · " : ""}${s.done.length === r.lesson.blocks.length ? "완료" : `${s.done.length}/${r.lesson.blocks.length}`} · `}
                    {total}개 과목 보기
                  </button>
                )}
                {r && zoom >= 2 && (
                  <div className="map-concepts">
                    <small>{r.chapter}</small>
                    {r.lesson.blocks.map(
                      (b) =>
                        b.concept &&
                        concepts[b.concept] && (
                          <button key={b.id} type="button" onClick={() => open(r.id, b.id)}>
                            {s?.done.includes(b.id) ? "✓ " : ""}
                            {concepts[b.concept].name}
                          </button>
                        ),
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {nodes.map(({ name, field, x, y }) => {
            const ready = routes.some((r) => r.field === field && r.subject === name);
            const connected = focus && visible.some((e) => e.from === name || e.to === name);
            return (
              <button
                type="button"
                className="map-subject"
                key={name}
                style={{ left: `${x / 10}%`, top: `${y / 4.8}%` }}
                aria-description={ready ? "학습 가능" : "준비 중"}
                data-ready={ready}
                data-connected={!!connected}
                onMouseEnter={() => highlight(name)}
                onMouseLeave={() => highlight(undefined)}
                onFocus={() => highlight(name)}
                onBlur={() => highlight(undefined)}
                onClick={() => inspect(name)}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
      {inspected && (
        <SubjectInfo
          name={inspected}
          inspect={inspect}
          links={edges}
          enter={
            selected
              ? () => {
                  inspect(undefined);
                  select(selected.id);
                }
              : undefined
          }
        />
      )}
      <div className="row map-tools">
        <small>휠로 확대 · 드래그로 이동</small>
        <small className="map-key">● 학습 가능　○ 준비 중</small>
        <small className="map-key">
          → 선수　┄ 관련　<b>➜ 응용</b>　═ 공통 자료
        </small>
        {extra.map((r) => (
          <button type="button" key={r.id} onClick={() => select(r.id)}>
            {r.field} · {r.subject || r.chapter}
          </button>
        ))}
        <span className="push" />
        <button
          type="button"
          onClick={() => {
            scale(0);
            setShowAll(!detailed);
          }}
        >
          {detailed ? "대표 과목" : `${Object.keys(subjects).length}개 과목`}
        </button>
        <button type="button" aria-label="축소" onClick={() => scale(1 / 1.3)}>
          −
        </button>
        <button type="button" aria-label="지도 초기화" onClick={() => scale(0)}>
          {Math.round(zoom * 100)}%
        </button>
        <button type="button" aria-label="확대" onClick={() => scale(1.3)}>
          ＋
        </button>
        <button
          type="button"
          onClick={(e) =>
            full
              ? document.exitFullscreen()
              : e.currentTarget.closest("section")?.requestFullscreen()
          }
        >
          {full ? "전체 화면 종료" : "전체 화면"}
        </button>
      </div>
    </section>
  );
}
