import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { column, type Level, layout, levels } from "../core/atlasLayout";
import type { Library } from "../core/library";
import { navigation } from "../core/navigation";
import { SubjectInfo } from "./subjectInfo";
import "./atlas.css";

const sidebar = 220,
  header = 38;
type View = Pick<Library, "routes" | "knowledge"> & {
  searchBox: ReactNode;
  inspected?: string;
  inspect: (name?: string) => void;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
};

export const Atlas = memo(function Atlas({
  searchBox,
  inspected,
  inspect,
  routes,
  select,
  knowledge,
  open,
}: View) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [level, setLevel] = useState<Level>("세부 지식");
  const { nodes: items, fields, dates, years, areas } = knowledge;
  const [area, setArea] = useState("");
  const [field, setField] = useState("");
  const [subfield, setSubfield] = useState("");
  const options = useMemo(
    () => Object.keys(fields).filter((id) => !area || fields[id].areas.includes(area)),
    [area, fields],
  );
  const scope = useMemo(
    () => (field ? new Set([field]) : area ? new Set(options) : undefined),
    [field, area, options],
  );
  const { stages, lanes, timeline, width, height, edges } = useMemo(
    () => layout(knowledge, level, scope, subfield),
    [knowledge, level, scope, subfield],
  );
  const subjects = field ? timeline.filter(({ id }) => items[id].kind === "subject") : [];
  const { chapters, choices, starts } = useMemo(
    () => navigation(knowledge, routes),
    [knowledge, routes],
  );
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
      const next = Math.min(4, Math.max(0.5, zoom * factor));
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
      if (subfield && !knowledge.subfieldsOf(inspected, field).includes(subfield)) setSubfield("");
      if (scope && !items[inspected].fields.some((f) => scope.has(f))) {
        setArea("");
        setField("");
      }
      setLevel("세부 지식");
      return;
    }

    box.scrollTo(
      point.x * zoom - (box.clientWidth - sidebar) / 2,
      point.y * zoom - (box.clientHeight - header) / 2,
    );
  }, [inspected, timeline, zoom, scope, items, knowledge, subfield, field]);
  function filterField(id: string, group = "") {
    setField(id);
    setSubfield(group);
    scale(0);
  }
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
              filterField("");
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
            onChange={(e) => filterField(e.target.value)}
          >
            <option value="">전체 분야</option>
            {options.map((id) => (
              <option key={id} value={id}>
                {fields[id].name}
                {fields[id].aliases.length > 0 ? ` · ${fields[id].aliases[0]}` : ""}
              </option>
            ))}
          </select>
          {field && Object.keys(fields[field].subfields).length > 0 && (
            <select
              aria-label="세부 분야 선택"
              value={subfield}
              onChange={(e) => filterField(field, e.target.value)}
            >
              <option value="">전체 세부 분야</option>
              {Object.entries(fields[field].subfields).map(([key, group]) => (
                <option key={key} value={key}>
                  {group.name}
                </option>
              ))}
            </select>
          )}
          {searchBox}
        </div>
        {field ? (
          <small>
            {fields[field].english} · {fields[field].summary}
          </small>
        ) : (
          area && <small>{areas[area].summary}</small>
        )}
        {field && (
          <div className="row subject-list">
            {subjects.map(({ id }) => (
              <button type="button" key={id} onClick={() => inspect(id)}>
                {items[id].name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div
        className="map-window"
        ref={viewport}
        style={{ scrollPaddingLeft: sidebar + 6 }}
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
          data-compact={zoom < 0.85}
          style={{ width: sidebar + width * zoom, height: header + height * zoom }}
        >
          <div className="flow-axis" style={{ height: header }}>
            <strong style={{ width: sidebar }}>
              <span>분야</span>
              <span>세부 분야</span>
            </strong>
            {stages.map(({ stage, span }) => (
              <span key={stage} style={{ width: span * column * zoom }}>
                <span
                  style={{ left: sidebar }}
                  title="기반에서 발전·응용·구현으로 이어지는 관계의 깊이입니다. 같은 구간 안의 위치는 학습 순서나 시기를 뜻하지 않습니다."
                >
                  흐름 {stage + 1}
                </span>
              </span>
            ))}
          </div>
          <div className="field-axis" style={{ width: sidebar }}>
            {lanes.map(({ field: id, height, first, groups }) => {
              const r = routes.find((r) => r.fieldId === id && r.subjectId);
              const info = fields[id];
              return (
                <div key={id} className="field-block" style={{ height: height * zoom }}>
                  <div
                    className="field-label"
                    style={{
                      borderLeftColor: info?.color,
                      backgroundColor: info && `${info.color}12`,
                    }}
                  >
                    <button
                      className="region-title"
                      type="button"
                      onClick={() => {
                        if (r) select(r.id);
                        else if (viewport.current)
                          viewport.current.scrollLeft =
                            (first + 0.5) * column * zoom -
                            (viewport.current.clientWidth - sidebar) / 2;
                      }}
                    >
                      {info?.name ?? "미분류"}
                    </button>
                  </div>
                  <div>
                    {groups.map(({ key, height }) => {
                      const name = info?.subfields[key]?.name ?? "미분류";
                      const active = field === id && key === subfield;
                      return (
                        <button
                          type="button"
                          key={key}
                          className="subfield-title"
                          disabled={!key}
                          aria-label={`${info?.name ?? "미분류"} · ${name} 세부 분야`}
                          aria-pressed={active && !!key}
                          style={{ height: height * zoom }}
                          onClick={() => filterField(id, active ? "" : key)}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <div
            className="flow-grid"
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
                className="field-band"
                style={{
                  height: lane.height * zoom,
                  backgroundColor: `${fields[lane.field]?.color ?? "#4382cc"}0d`,
                }}
              >
                {lane.groups.map((g) => (
                  <div key={g.key} style={{ height: g.height * zoom }} />
                ))}
              </div>
            ))}
            <svg
              viewBox={`0 0 ${width} ${height}`}
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
            >
              <title>지식 관계</title>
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
                <div className="flow-point" key={name} style={{ left: x * zoom, top: y * zoom }}>
                  <button
                    type="button"
                    className="map-subject"
                    style={{ maxWidth: column * zoom - 8 }}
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
                    {years[name] !== undefined && <small>{dates[name]}</small>}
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
                          {r.lesson.blocks.flatMap((b) =>
                            Object.entries(b.knowledge).map(
                              ([id, role]) =>
                                role === "teach" &&
                                items[id] && (
                                  <button
                                    key={`${b.id}/${id}`}
                                    type="button"
                                    aria-label={`${items[id].name} 학습 · ${b.title ?? b.id}`}
                                    onClick={() => open(r.id, b.id)}
                                  >
                                    {items[id].name}
                                  </button>
                                ),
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
          {!focus && "학문 발전 흐름 · 기반 → 발전·응용·구현"}
          {focus && (
            <>
              <strong>들어오는 관계 → </strong>
              {items[focus].name}
              <b> → 나가는 관계</b>
            </>
          )}
        </small>
        {starts.length > 0 && (
          <select aria-label="커리큘럼 선택" value="" onChange={(e) => select(e.target.value)}>
            <option value="" disabled>
              커리큘럼 선택
            </option>
            {starts.map((r) => (
              <option key={r.id} value={r.id}>
                {r.course?.title} · {r.course?.level} {r.course?.goal ?? r.goal}
              </option>
            ))}
          </select>
        )}
        {extra.map((r) => (
          <button type="button" key={r.id} onClick={() => select(r.id)}>
            {r.field} · {r.subject || r.chapter}
          </button>
        ))}
        <span className="push" />
        {levels.map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={level === mode}
            onClick={() => {
              scale(0);
              setLevel(mode);
            }}
          >
            {mode}
          </button>
        ))}
        <button type="button" aria-label="축소" onClick={() => scale(1 / 1.3)}>
          −
        </button>
        <button
          type="button"
          aria-label="지도 초기화"
          onClick={() => {
            setLevel("세부 지식");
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
