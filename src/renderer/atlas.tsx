import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { column, type Level, layout } from "../core/atlasLayout";
import { dateLabel } from "../core/knowledge";
import type { Library } from "../core/library";
import { navigation } from "../core/navigation";
import { SubjectInfo } from "./subjectInfo";
import "./atlas.css";

const sidebar = 118,
  header = 38;
type View = Pick<Library, "routes" | "knowledge"> & {
  inspected?: string;
  inspect: (name?: string) => void;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
};

export const Atlas = memo(function Atlas({
  inspected,
  inspect,
  routes,
  select,
  knowledge,
  open,
}: View) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [level, setLevel] = useState<Level>("세부 포함");
  const { nodes: items, fields, years, areas, history } = knowledge;
  const [area, setArea] = useState("");
  const [field, setField] = useState("");
  const options = useMemo(
    () => Object.keys(fields).filter((id) => !area || fields[id].areas.includes(area)),
    [area, fields],
  );
  const scope = useMemo(
    () => (field ? new Set([field]) : area ? new Set(options) : undefined),
    [field, area, options],
  );
  const subjects = useMemo(
    () =>
      Object.entries(items).filter(
        ([, item]) => item.kind === "subject" && (!scope || item.fields.some((f) => scope.has(f))),
      ),
    [items, scope],
  );
  const { eras, lanes, timeline, width, height, edges } = useMemo(
    () => layout(knowledge, level, scope),
    [knowledge, level, scope],
  );
  const { chapters, choices } = useMemo(() => navigation(knowledge, routes), [knowledge, routes]);
  const [full, setFull] = useState(false);
  const [hover, highlight] = useState<string>();
  const drag = useRef<{ x: number; y: number; left: number; top: number }>(null);
  const extra = routes.filter((r) => !r.subjectId);
  const scale = useCallback(
    (factor: number, x?: number, y?: number) => {
      const box = viewport.current;
      if (!box) return;
      if (!factor) {
        setZoom(1);
        box.scrollTo(0, 0);
        return;
      }
      const px = Math.max(0, x === undefined ? (box.clientWidth - sidebar) / 2 : x - sidebar);
      const py = Math.max(0, y === undefined ? (box.clientHeight - header) / 2 : y - header);
      const next = Math.min(4, Math.max(1, zoom * factor));
      const left = box.scrollLeft + px,
        top = box.scrollTop + py;
      flushSync(() => setZoom(next));
      const ratio = next / zoom;
      box.scrollTo(left * ratio - px, top * ratio - py);
    },
    [zoom],
  );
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
  useLayoutEffect(() => {
    if (!inspected) return;
    const box = viewport.current;
    const point = timeline.find((n) => n.id === inspected);
    if (!box) return;
    if (!point) {
      if (scope && !items[inspected].fields.some((f) => scope.has(f))) {
        setArea("");
        setField("");
      }
      setLevel("세부 포함");
      return;
    }

    box.scrollTo(
      point.x * zoom - (box.clientWidth - sidebar) / 2,
      point.y * zoom - (box.clientHeight - header) / 2,
    );
  }, [inspected, timeline, zoom, scope, items]);
  const focus = inspected ?? hover;
  const neighbors = new Map<string, string>();
  if (focus) {
    for (const { from, to } of edges) {
      if (from === focus) neighbors.set(to, "after");
      if (to === focus) neighbors.set(from, "before");
    }
  }
  return (
    <section className="atlas" aria-label="전체 지식 지도">
      <div className="scope">
        <div className="row">
          <select
            aria-label="학문 영역"
            value={area}
            onChange={(e) => {
              setArea(e.target.value);
              setField("");
              scale(0);
            }}
          >
            <option value="">전체 학문 영역</option>
            {Object.entries(areas).map(([id, a]) => (
              <option value={id} key={id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            aria-label="분야 선택"
            value={field}
            onChange={(e) => {
              setField(e.target.value);
              scale(0);
            }}
          >
            <option value="">전체 분야</option>
            {options.map((id) => (
              <option key={id} value={id}>
                {fields[id].name}
                {fields[id].aliases.length > 0 ? ` · ${fields[id].aliases[0]}` : ""}
              </option>
            ))}
          </select>
          <small>
            {field
              ? [fields[field].english, fields[field].summary].join(" · ")
              : (areas[area]?.summary ??
                "분야를 선택하면 다른 분야와 공유하는 과목도 함께 볼 수 있습니다.")}
          </small>
        </div>
        {field && (
          <div className="row subject-list">
            {subjects.map(([id, n]) => (
              <button type="button" key={id} onClick={() => inspect(id)}>
                {n.name}
              </button>
            ))}
          </div>
        )}
      </div>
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
              <span key={era.id} style={{ width: column * zoom }}>
                {era.label}
              </span>
            ))}
          </div>
          <div className="field-axis" style={{ width: sidebar }}>
            {lanes.map(({ field, height, first }) => {
              const r = routes.find((r) => r.fieldId === field && r.subjectId);
              return (
                <button
                  key={field}
                  className="region-title"
                  type="button"
                  style={{ height: height * zoom, borderLeftColor: fields[field]?.color }}
                  onClick={() => {
                    if (r) select(r.id);
                    else {
                      const i = first;
                      const box = viewport.current;
                      if (box)
                        box.scrollLeft =
                          (i + 0.5) * column * zoom - (box.clientWidth - sidebar) / 2;
                    }
                  }}
                >
                  {fields[field]?.name ?? "미분류"}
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
                style={{
                  height: lane.height * zoom,
                  backgroundColor: `${fields[lane.field]?.color ?? "#4382cc"}0d`,
                }}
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
              {edges.map(({ from, to, path }) => {
                const direct = focus === from || focus === to;
                const forward = from === focus;

                return (
                  <path
                    key={`${from}/${to}`}
                    data-from={items[from].name}
                    data-to={items[to].name}
                    d={path}
                    opacity={direct ? 1 : focus ? 0.06 : 0.32}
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
            {timeline.map(({ id: name, x, y }) => {
              const paths = zoom >= 2 ? chapters.get(name) : undefined;
              const item = items[name];
              return (
                <div className="time-point" key={name} style={{ left: x * zoom, top: y * zoom }}>
                  <button
                    type="button"
                    className="map-subject"
                    aria-label={item.kind === "concept" ? `${item.name} 소개` : item.name}
                    title={[item.name, item.english].filter(Boolean).join(" · ")}
                    data-detail={item.kind !== "subject"}
                    data-relation={focus === name ? "current" : neighbors.get(name)}
                    onMouseEnter={() => highlight(name)}
                    onMouseLeave={() =>
                      highlight((current) => (current === name ? undefined : current))
                    }
                    onFocus={() => highlight(name)}
                    onBlur={() => highlight(undefined)}
                    onClick={() => inspect(name)}
                  >
                    <small>
                      {dateLabel(
                        years[name],
                        item.since === undefined ? history[name][0]?.endYear : undefined,
                      )}
                    </small>
                    {item.name}
                  </button>
                  {paths && (
                    <div className="map-concepts">
                      {paths.map((r) => (
                        <div key={r.id}>
                          <button
                            type="button"
                            className="chapter-link"
                            onClick={() => select(r.id)}
                          >
                            {r.chapter}
                            {paths.length > 1 && ` · ${r.goal}`}
                          </button>
                          {r.lesson.blocks.map(
                            (b) =>
                              b.concept &&
                              items[b.concept] && (
                                <button key={b.id} type="button" onClick={() => open(r.id, b.id)}>
                                  {items[b.concept].name}
                                </button>
                              ),
                          )}
                        </div>
                      ))}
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
          key={inspected}
          name={inspected}
          inspect={inspect}
          knowledge={knowledge}
          choices={choices(inspected)}
          select={(id) => {
            inspect();
            select(id);
          }}
          open={open}
        />
      )}
      <div className="row map-tools">
        <small className="map-key">
          {focus && (
            <>
              <strong>들어오는 관계 → </strong>
              {items[focus].name}
              <b> → 나가는 관계</b>
            </>
          )}
        </small>
        {extra.map((r) => (
          <button type="button" key={r.id} onClick={() => select(r.id)}>
            {r.field} · {r.subject || r.chapter}
          </button>
        ))}
        <span className="push" />
        {(["대표 과목", "과목", "세부 포함"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={level === mode}
            onClick={() => {
              scale(0);
              setLevel(mode);
            }}
          >
            {mode === "과목" ? `${subjects.length}개 과목` : mode}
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
});
