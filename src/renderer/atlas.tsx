import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { library } from "../core/content";
import { subjectLinks, subjects } from "../core/subjects";
import { dateLabel, milestones } from "../core/timeline";
import { SubjectInfo } from "./subjectInfo";
import "./atlas.css";

const colors: Record<string, string> = {
  수학: "#159c88",
  "컴퓨터 과학": "#4382cc",
  AI: "#9862c8",
  "컴퓨터 비전": "#d78530",
  네트워크: "#378eac",
  로보틱스: "#c55c73",
};
const eras = [
  { end: 1600, label: "고대 ~ 16세기" },
  { end: 1700, label: "17세기" },
  { end: 1800, label: "18세기" },
  { end: 1900, label: "19세기" },
  { end: 1949, label: "1901 – 1949" },
  { end: 1956, label: "1950 – 1956" },
  { end: 1959, label: "1957 – 1959" },
  { end: 1965, label: "1960 – 1965" },
  { end: 1969, label: "1966 – 1969" },
  { end: 1979, label: "1970년대" },
  { end: 1985, label: "1980 – 1985" },
  { end: 1989, label: "1986 – 1989" },
  { end: 1999, label: "1990년대" },
  { end: 2009, label: "2000년대" },
  { end: 2019, label: "2010년대" },
];
const sidebar = 118,
  header = 38,
  column = 166;
const width = column * eras.length;
const lanes = Object.keys(colors).map((field) => {
  const members = Object.keys(subjects).filter((name) => subjects[name].field === field);
  const cells = eras.map(({ end }, i) =>
    members
      .filter(
        (name) => milestones[name].year <= end && (!i || milestones[name].year > eras[i - 1].end),
      )
      .sort((a, b) => milestones[a].year - milestones[b].year),
  );
  return {
    field,
    cells,
    featured: members.slice(0, 3),
    height: Math.max(...cells.map((c) => c.length)) * 42 + 12,
  };
});
const height = lanes.reduce((h, lane) => h + lane.height, 0);
const timeline = lanes.flatMap(({ cells, height, featured }, row) => {
  const top = lanes.slice(0, row).reduce((h, lane) => h + lane.height, 0);
  return cells.flatMap((cell, i) =>
    cell.map((name, k) => ({
      name,
      field: lanes[row].field,
      x: (i + 0.5) * column,
      y: top + height / 2 + (k - (cell.length - 1) / 2) * 42,
      featured: featured.includes(name),
    })),
  );
});

type View = Pick<ReturnType<typeof library>, "routes" | "concepts"> & {
  inspected?: string;
  inspect: (name?: string) => void;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
};

export function Atlas({ inspected, inspect, routes, select, concepts, open }: View) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [showAll, setShowAll] = useState(true);
  const [full, setFull] = useState(false);
  const [hover, highlight] = useState<string>();
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const extra = routes.filter((r) => !subjects[r.subject] || subjects[r.subject].field !== r.field);
  const indicator = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = viewport.current;
    const marker = indicator.current;
    if (!box || !marker) return;
    const sync = () => {
      marker.style.left = `${(100 * box.scrollLeft) / (width * zoom)}%`;
      marker.style.top = `${(100 * box.scrollTop) / (height * zoom)}%`;
      marker.style.width = `${Math.min(100, (100 * (box.clientWidth - sidebar)) / (width * zoom))}%`;
      marker.style.height = `${Math.min(100, (100 * (box.clientHeight - header)) / (height * zoom))}%`;
    };
    const observer = new ResizeObserver(sync);
    observer.observe(box);
    box.addEventListener("scroll", sync);
    sync();
    return () => {
      observer.disconnect();
      box.removeEventListener("scroll", sync);
    };
  }, [zoom]);
  const scale = useCallback((factor: number, x?: number, y?: number) => {
    const box = viewport.current;
    if (!box) return;
    if (!factor) {
      setZoom(1);
      box.scrollTo(0, 0);
      return;
    }
    const px = Math.max(0, x === undefined ? (box.clientWidth - sidebar) / 2 : x - sidebar);
    const py = Math.max(0, y === undefined ? (box.clientHeight - header) / 2 : y - header);
    const before = box.scrollWidth - sidebar;
    const left = box.scrollLeft + px,
      top = box.scrollTop + py;
    flushSync(() => setZoom((z) => Math.min(4, Math.max(1, z * factor))));
    const ratio = (box.scrollWidth - sidebar) / before;
    box.scrollTo(left * ratio - px, top * ratio - py);
  }, []);
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    function wheel(e: WheelEvent) {
      const bounds = box?.getBoundingClientRect();
      if (!bounds || !e.deltaY || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.deltaY > 0 && box && box.scrollWidth <= sidebar + width && !document.fullscreenElement)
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
  const nodes = timeline.filter((n) => detailed || n.featured);
  const focus = inspected ?? hover;
  const edges = subjectLinks(routes);
  const neighbors = new Map<string, string>();
  if (focus) {
    for (const { from, to, kind } of edges) {
      if (from !== focus && to !== focus) continue;
      const other = from === focus ? to : from;
      const side =
        kind === "관련 과목" || kind === "공통 학습 자료"
          ? "related"
          : from === focus
            ? "after"
            : "before";
      neighbors.set(other, side);
    }
  }
  const selected = routes.find(
    (r) => r.subject === inspected && r.field === subjects[r.subject]?.field,
  );
  return (
    <section className="atlas" aria-label="전체 지식 지도">
      <div
        className="map-window"
        ref={viewport}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest("button")) return;
          const box = e.currentTarget;
          if (e.target === box) return;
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
        <div
          className="map-sheet"
          style={{ width: sidebar + width * zoom, height: header + height * zoom }}
        >
          <div className="era-axis" style={{ height: header }}>
            <strong style={{ width: sidebar }}>대표 사건</strong>
            {eras.map((era) => (
              <span key={era.end} style={{ width: column * zoom }}>
                {era.label}
              </span>
            ))}
          </div>
          <div className="field-axis" style={{ width: sidebar }}>
            {lanes.map(({ field, height, cells }) => {
              const r = routes.find((r) => r.field === field);
              return (
                <button
                  key={field}
                  className="region-title"
                  type="button"
                  style={{ height: height * zoom, borderLeftColor: colors[field] }}
                  onClick={() => {
                    if (r) select(r.id);
                    else {
                      const i = cells.findIndex((cell) => cell.length > 0);
                      const box = viewport.current;
                      if (box)
                        box.scrollLeft =
                          (i + 0.5) * column * zoom - (box.clientWidth - sidebar) / 2;
                    }
                  }}
                >
                  {field}
                </button>
              );
            })}
          </div>
          <div
            className="history-grid"
            style={{
              left: sidebar,
              top: header,
              width: width * zoom,
              height: height * zoom,
              backgroundSize: `${column * zoom}px 100%`,
            }}
          >
            {lanes.map((lane) => (
              <div
                key={lane.field}
                className="time-band"
                style={{ height: lane.height * zoom, backgroundColor: `${colors[lane.field]}0d` }}
              />
            ))}
            <svg
              viewBox={`0 0 ${width} ${height}`}
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
            >
              <title>학습 관계</title>
              <defs>
                {["var(--prior)", "var(--contrast)"].map((color, i) => (
                  <marker
                    key={color}
                    id={i ? "application" : "prior"}
                    viewBox="0 0 8 8"
                    refX="4"
                    refY="4"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path fill={color} stroke="none" d="M0 0L8 4L0 8Z" />
                  </marker>
                ))}
              </defs>
              {edges.map(({ from, to, kind }) => {
                const a = nodes.find((n) => n.name === from),
                  b = nodes.find((n) => n.name === to);
                if (!a || !b) return null;
                const shared = kind === "공통 학습 자료",
                  related = kind === "관련 과목",
                  app = kind === "응용 분야";
                const direct = focus === from || focus === to;
                const forward = direct ? from === focus : app;
                const dx = b.x - a.x,
                  dy = b.y - a.y;
                const bend =
                  (dx === 0 ? 71 : Math.min(72, Math.hypot(dx, dy) * 0.18)) * (dx < 0 ? -1 : 1);
                const mx = (a.x + b.x) / 2 + (Math.abs(dx) < Math.abs(dy) ? bend : 0);
                const my = Math.max(
                  8,
                  Math.min(height - 8, (a.y + b.y) / 2 - (Math.abs(dx) >= Math.abs(dy) ? bend : 0)),
                );
                const path = `M${a.x} ${a.y} Q${mx - dx / 4} ${my - dy / 4} ${mx} ${my} T${b.x} ${b.y}`;
                return (
                  <g
                    key={from + to + kind}
                    data-kind={kind}
                    opacity={direct ? 1 : focus ? 0.16 : related ? 0.45 : 0.57}
                  >
                    <path
                      d={path}
                      stroke={
                        related || shared
                          ? "var(--muted)"
                          : forward
                            ? "var(--contrast)"
                            : "var(--prior)"
                      }
                      strokeWidth={shared ? 3.5 : direct ? 2.3 : 1.15}
                      strokeDasharray={related ? "4 4" : undefined}
                      markerMid={
                        shared || related
                          ? undefined
                          : forward
                            ? "url(#application)"
                            : "url(#prior)"
                      }
                    />
                    {shared && <path d={path} stroke="var(--paper)" strokeWidth="1.6" />}
                  </g>
                );
              })}
            </svg>
            {nodes.map(({ name, x, y }) => {
              const r = zoom >= 2 && routes.find((r) => r.subject === name);
              return (
                <div className="time-point" key={name} style={{ left: x * zoom, top: y * zoom }}>
                  <button
                    type="button"
                    className="map-subject"
                    aria-label={name}
                    data-relation={focus === name ? "current" : neighbors.get(name)}
                    onMouseMove={() => highlight(name)}
                    onMouseLeave={() =>
                      highlight((current) => (current === name ? undefined : current))
                    }
                    onFocus={() => highlight(name)}
                    onBlur={() => highlight(undefined)}
                    onClick={() => inspect(name)}
                  >
                    <small>{dateLabel(milestones[name].year)}</small>
                    {name}
                  </button>
                  {r && (
                    <div className="map-concepts">
                      <small>{r.chapter}</small>
                      {r.lesson.blocks.map(
                        (b) =>
                          b.concept &&
                          concepts[b.concept] && (
                            <button key={b.id} type="button" onClick={() => open(r.id, b.id)}>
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
      </div>
      <div className="overview">
        <small>
          전체 연표
          <br />
          시대별 축척 다름
        </small>
        <button
          className="minimap"
          aria-label="미니맵에서 시대로 이동"
          type="button"
          onClick={(e) => {
            const box = viewport.current;
            if (!box) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const fraction = e.detail ? (e.clientX - rect.left) / rect.width : 0.5;
            const vertical = e.detail ? (e.clientY - rect.top) / rect.height : 0.5;
            box.scrollTo(
              fraction * width * zoom - (box.clientWidth - sidebar) / 2,
              vertical * height * zoom - (box.clientHeight - header) / 2,
            );
          }}
        >
          {nodes.map((n) => (
            <i
              key={n.name}
              style={{
                left: `${(100 * n.x) / width}%`,
                top: `${(100 * n.y) / height}%`,
                backgroundColor: colors[n.field],
              }}
            />
          ))}
          <span ref={indicator} />
        </button>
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
        <small className="map-key">
          {focus ? (
            <>
              <strong>선수·기반 지식 → </strong>
              {focus}
              <b> → 후속·응용 과목</b>
            </>
          ) : (
            <>
              <strong>선수 지식 → 후속 과목</strong>　<b>→ 응용</b>
            </>
          )}
          　┄ 관련　═ 공통 자료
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
        <button
          type="button"
          aria-label="지도 초기화"
          onClick={() => {
            setShowAll(true);
            scale(0);
          }}
        >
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
