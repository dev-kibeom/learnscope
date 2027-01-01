import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { library } from "../core/content";
import type { Book } from "../core/records";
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
  book: Book;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
};

export function Atlas({ routes, book, select, concepts, open }: View) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [full, setFull] = useState(false);
  const [hover, highlight] = useState<string>();
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const extra = routes.filter((r) => !regions.some((region) => region.field === r.field));
  const scale = useCallback((factor: number, x?: number, y?: number) => {
    const box = viewport.current;
    if (!box) return;
    const px = x ?? box.clientWidth / 2,
      py = y ?? box.clientHeight / 2;
    const before = box.scrollWidth;
    const left = box.scrollLeft + px,
      top = box.scrollTop + py;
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
  const linked = routes.filter((r) => r.field === hover).map((r) => r.lesson);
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
        <div className="map-sheet" style={{ width: `${zoom * 100}%` }}>
          <svg viewBox="0 0 1000 480" aria-hidden="true" fill="none" stroke="currentColor">
            <title>분야별 지식 지도</title>
            <g strokeDasharray="4 5" strokeWidth="1.6" opacity=".55">
              <path d="M242 114Q276 88 345 108M158 208L172 324M231 187L387 303M267 371L409 350M491 165L494 271M600 315L748 207M839 212L837 305M601 362L745 369" />
            </g>
            <path
              d="M570 107Q646 75 748 135"
              stroke="var(--accent)"
              strokeWidth={hover === "수학" || hover === "컴퓨터 비전" ? 4 : 2}
            />
            {regions.map(({ field, x, y, color, shore, sketch }) => {
              const active = routes.filter((r) => r.field === field);
              const visited = active.some((r) => book.sessions[r.id]);
              const emphasis = hover === field || active.some((r) => linked.includes(r.lesson));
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
                    visibility={zoom >= 2 && active.length ? "hidden" : undefined}
                    transform={`translate(${x} ${y - 48})`}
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
          </svg>
          {regions.map(({ field, x, y }) => {
            const choices = routes.filter((r) => r.field === field);
            const r = choices.find((r) => r.id === book.last) ?? choices[0];
            const s = r && book.sessions[r.id];
            const count = s?.done.length ?? 0;
            return (
              <div
                className="territory"
                key={field}
                style={{ left: `${x / 10}%`, top: `${y / 4.8}%` }}
              >
                {r ? (
                  <button
                    type="button"
                    aria-label={field}
                    onClick={() => select(r.id)}
                    onMouseEnter={() => highlight(field)}
                    onMouseLeave={() => highlight(undefined)}
                    onFocus={() => highlight(field)}
                    onBlur={() => highlight(undefined)}
                  >
                    <strong>{field}</strong>
                    <span>{r.subject || r.chapter} →</span>
                    {zoom >= 1.45 && <small>{r.chapter}</small>}
                    <small>
                      {book.last === r.id && "◆ 최근 · "}
                      {!s
                        ? "미학습"
                        : count === r.lesson.blocks.length
                          ? "✓ 완료"
                          : `학습 중 ${count}/${r.lesson.blocks.length}`}
                    </small>
                  </button>
                ) : (
                  <>
                    <strong>{field}</strong>
                    <small>확장 예정</small>
                  </>
                )}
                {r && zoom >= 2 && (
                  <div className="map-concepts">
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
        </div>
      </div>
      <div className="row map-tools">
        <small>휠로 확대 · 드래그로 이동 · 200%부터 개념 선택</small>
        <small className="map-key">━ 공통 단원　┄ 관련 분야</small>
        {extra.map((r) => (
          <button type="button" key={r.id} onClick={() => select(r.id)}>
            {r.field} · {r.subject || r.chapter}
          </button>
        ))}
        <span className="push" />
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
