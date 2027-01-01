import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { library } from "../core/content";
import { applications } from "../core/developments";
import { subjectLinks, subjects } from "../core/subjects";
import { dateLabel, events, historyEdges } from "../core/timeline";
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
const sidebar = 118,
  header = 38,
  column = 178;
const subjectPeriods = [
  1600, 1700, 1800, 1900, 1949, 1956, 1959, 1965, 1969, 1979, 1985, 1989, 1999, 2009, 2019,
];
// 사건이 몰린 구간은 더 잘게 나눠 같은 칸의 항목이 지나치게 길어지지 않게 한다.
const detailPeriods = [
  1600, 1660, 1700, 1750, 1800, 1824, 1849, 1870, 1900, 1929, 1946, 1949, 1956, 1958, 1959, 1963,
  1967, 1969, 1973, 1979, 1981, 1986, 1989, 1998, 1999, 2006, 2009, 2013, 2014, 2015, 2016, 2017,
  2019, 2022, 2023,
];
function layout(detail: boolean) {
  const periods = detail ? detailPeriods : subjectPeriods;
  const eras = periods.map((end, i) => {
    const start = periods[i - 1] + 1;
    const label =
      i === 0
        ? "고대 ~ 16세기"
        : start === end
          ? `${end}년`
          : end - start === 99
            ? `${end / 100}세기`
            : `${start} – ${end}`;
    return { end, label };
  });
  const lanes = Object.keys(colors).map((field) => {
    const members = Object.keys(events).filter((name) => {
      const parent = events[name].subject;
      return (detail || parent === name) && subjects[parent].field === field;
    });
    const cells = periods.map((end, i) =>
      members
        .filter((name) => events[name].year <= end && (!i || events[name].year > periods[i - 1]))
        .sort((a, b) => events[a].year - events[b].year),
    );
    return { field, cells, height: Math.max(...cells.map((c) => c.length)) * 44 + 12 };
  });
  const timeline = lanes.flatMap(({ cells, height, field }, row) => {
    const top = lanes.slice(0, row).reduce((h, lane) => h + lane.height, 0);
    const featured = Object.keys(subjects)
      .filter((name) => subjects[name].field === field)
      .slice(0, 3);
    return cells.flatMap((cell, i) =>
      cell.map((name, k) => ({
        name,
        x: (i + 0.5) * column,
        y: top + height / 2 + (k - (cell.length - 1) / 2) * 44,
        featured: featured.includes(name),
      })),
    );
  });
  return {
    eras,
    lanes,
    timeline,
    width: column * periods.length,
    height: lanes.reduce((h, l) => h + l.height, 0),
  };
}
const fullMap = layout(true);
const courseMap = layout(false);

type View = Pick<ReturnType<typeof library>, "routes" | "concepts"> & {
  inspected?: string;
  inspect: (name?: string) => void;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
};

export function Atlas({ inspected, inspect, routes, select, concepts, open }: View) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [level, setLevel] = useState("세부 포함");
  const detail = level === "세부 포함";
  const { eras, lanes, timeline, width, height } = detail ? fullMap : courseMap;
  const [full, setFull] = useState(false);
  const [hover, highlight] = useState<string>();
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const extra = routes.filter((r) => !subjects[r.subject] || subjects[r.subject].field !== r.field);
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
  }, [scale, width]);
  const nodes = timeline.filter((n) => level !== "대표 과목" || n.featured);
  const positions = new Map(nodes.map((n) => [n.name, n]));
  useLayoutEffect(() => {
    if (!inspected) return;
    const box = viewport.current;
    const point = timeline.find((n) => n.name === inspected);
    if (!box) return;
    if (!point) {
      setLevel("세부 포함");
      return;
    }
    if (level === "대표 과목" && !point.featured) setLevel("과목");
    box.scrollTo(
      point.x * zoom - (box.clientWidth - sidebar) / 2,
      point.y * zoom - (box.clientHeight - header) / 2,
    );
  }, [inspected, level, timeline, zoom]);
  const focus = inspected ?? hover;
  const edges = subjectLinks(routes);
  if (detail) edges.push(...applications);
  const owner = inspected && events[inspected].subject;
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
    (r) => r.subject === owner && r.field === subjects[r.subject]?.field,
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
            <strong style={{ width: sidebar }}>분야</strong>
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
              {detail &&
                historyEdges.map(({ from, to }) => {
                  const a = positions.get(from),
                    b = positions.get(to);
                  if (!a || !b) return null;
                  const active = focus && events[focus].subject === events[from].subject;
                  const sameColumn = a.x === b.x;
                  const mx = (a.x + b.x) / 2,
                    my = (a.y + b.y) / 2;
                  const path = sameColumn
                    ? `M${a.x} ${a.y} C${a.x + 104} ${a.y},${b.x + 104} ${b.y},${b.x} ${b.y}`
                    : `M${a.x} ${a.y} Q${mx} ${my + 54} ${b.x} ${b.y}`;
                  return (
                    <path
                      key={to}
                      d={path}
                      className="history-link"
                      opacity={active ? 1 : focus ? 0.12 : 0.62}
                      strokeWidth={active ? 3 : 1.6}
                    />
                  );
                })}
              {edges.map(({ from, to, kind }) => {
                const a = positions.get(from),
                  b = positions.get(to);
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
                    data-detail={events[name].subject !== name}
                    data-relation={
                      focus === name
                        ? "current"
                        : (neighbors.get(name) ??
                          (focus && events[focus].subject === events[name].subject
                            ? "history"
                            : undefined))
                    }
                    onMouseMove={() => highlight(name)}
                    onMouseLeave={() =>
                      highlight((current) => (current === name ? undefined : current))
                    }
                    onFocus={() => highlight(name)}
                    onBlur={() => highlight(undefined)}
                    onClick={() => inspect(name)}
                  >
                    <small>{dateLabel(events[name].year)}</small>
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
          　┄ 관련　═ 공통 자료{detail && <span className="history-key">　┅ 발전 과정</span>}
        </small>
        {extra.map((r) => (
          <button type="button" key={r.id} onClick={() => select(r.id)}>
            {r.field} · {r.subject || r.chapter}
          </button>
        ))}
        <span className="push" />
        {["대표 과목", "과목", "세부 포함"].map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={level === mode}
            onClick={() => {
              scale(0);
              setLevel(mode);
            }}
          >
            {mode === "과목" ? `${courseMap.timeline.length}개 과목` : mode}
          </button>
        ))}
        <button type="button" aria-label="축소" onClick={() => scale(1 / 1.3)}>
          −
        </button>
        <button
          type="button"
          aria-label="지도 초기화"
          onClick={() => {
            setLevel("세부 포함");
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
