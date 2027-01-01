import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { library } from "../core/content";
import { extensions, paths } from "../core/developments";
import { links, subjectLinks, subjects } from "../core/subjects";
import { dateLabel, events } from "../core/timeline";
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
  1600, 1660, 1675, 1700, 1750, 1800, 1824, 1849, 1870, 1900, 1929, 1946, 1949, 1956, 1958, 1959,
  1963, 1967, 1969, 1973, 1979, 1981, 1986, 1989, 1998, 1999, 2006, 2009, 2013, 2014, 2015, 2016,
  2017, 2019, 2022, 2023,
];
const courseEdges = links.filter((link) => link.kind === "선수 지식" || link.kind === "응용 분야");
const allEdges = [...courseEdges, ...extensions];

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
    // 가장 붐비는 시대에 필요한 줄 수 안에서 같은 흐름을 나란히 놓는다.
    const columns = Object.fromEntries(cells.flatMap((cell, i) => cell.map((name) => [name, i])));
    const rows: Record<string, number> = {};
    const count = Math.max(...cells.map((cell) => cell.length));
    const occupied = Array.from({ length: count }, () => new Set<number>());
    const reserved = occupied.map(() => new Set<number>());
    function place(path: string[]) {
      const pending = path.filter((name) => name in columns && !(name in rows));
      if (!pending.length) return;
      const indices = pending.map((name) => columns[name]);
      const start = Math.min(...indices),
        end = Math.max(...indices);
      let row = reserved.findIndex((used) => ![...used].some((i) => i >= start && i <= end));
      if (row < 0) row = occupied.findIndex((used) => indices.every((i) => !used.has(i)));
      for (const name of pending) {
        const col = columns[name];
        if (row < 0 || occupied[row].has(col)) row = occupied.findIndex((used) => !used.has(col));
        rows[name] = row;
        occupied[row].add(col);
        reserved[row].add(col);
      }
      if (rows[pending[0]] === row) for (let i = start; i <= end; i++) reserved[row].add(i);
    }
    if (detail) for (const path of paths) place(path);
    for (const { from, to } of courseEdges) place([from, to]);
    for (const name of members) place([name]);
    return { field, cells, rows, height: count * 50 + 12 };
  });
  const timeline = lanes.flatMap(({ cells, rows, field }, row) => {
    const top = lanes.slice(0, row).reduce((h, lane) => h + lane.height, 0);
    const featured = Object.keys(subjects)
      .filter((name) => subjects[name].field === field)
      .slice(0, 3);
    return cells.flatMap((cell, i) =>
      cell.map((name) => ({
        name,
        x: (i + 0.5) * column,
        y: top + 31 + rows[name] * 50,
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

type Point = { x: number; y: number };

function connection(a: Point, b: Point, nodes: Point[]) {
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2;
  if (a.x === b.x) return `M${a.x} ${a.y} Q${mx + 82} ${a.y} ${mx + 82} ${my} T${b.x} ${b.y}`;
  // 긴 선은 중간 열의 카드 위아래로 통과시킨다.
  const steps = Math.abs(b.x - a.x) / column;
  const dx = (b.x - a.x) / steps;
  if (steps === 1) return `M${a.x} ${a.y} Q${mx} ${a.y} ${mx} ${my} T${b.x} ${b.y}`;
  let path = `M${a.x} ${a.y}`;
  let prev = a.y;
  for (let i = 1; i <= steps; i++) {
    const x = a.x + dx * i;
    let y = a.y + ((b.y - a.y) * i) / steps;
    const obstacle = nodes.find((n) => n.x === x && Math.abs(n.y - y) < 25 && n !== b);
    if (obstacle) y = obstacle.y + (y < obstacle.y ? -25 : 25);
    path += ` C${x - dx * 0.15} ${prev} ${x - dx * 0.85} ${y} ${x} ${y}`;
    prev = y;
  }
  return path;
}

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
      if (!e.ctrlKey || !e.deltaY || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const bounds = box?.getBoundingClientRect();
      if (!bounds) return;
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
  const edges = detail ? allEdges : courseEdges;
  const owner = inspected && events[inspected].subject;
  const neighbors = new Map<string, string>();
  if (focus) {
    for (const { from, to } of edges) {
      if (!positions.has(from) || !positions.has(to)) continue;
      if (from === focus) neighbors.set(to, "after");
      if (to === focus) neighbors.set(from, "before");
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
              {edges.map(({ from, to }) => {
                const a = positions.get(from),
                  b = positions.get(to);
                if (!a || !b) return null;
                const direct = focus === from || focus === to;
                const forward = from === focus;
                const path = connection(a, b, nodes);
                return (
                  <path
                    key={from + to}
                    data-from={from}
                    data-to={to}
                    d={path}
                    opacity={direct ? 1 : focus ? 0.11 : 0.55}
                    stroke={
                      direct ? (forward ? "var(--contrast)" : "var(--prior)") : "var(--muted)"
                    }
                    strokeWidth="1.6"
                    vectorEffect="non-scaling-stroke"
                    markerMid={direct ? (forward ? "url(#application)" : "url(#prior)") : undefined}
                  />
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
                    data-relation={focus === name ? "current" : neighbors.get(name)}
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
          links={subjectLinks(routes)}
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
          {focus && (
            <>
              <strong>기반 지식 → </strong>
              {focus}
              <b> → 이어지는 지식</b>
            </>
          )}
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
