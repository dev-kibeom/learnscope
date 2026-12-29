import { Fragment, type PointerEvent, useId, useRef } from "react";
import type { Activity } from "../core/content";
import { apply, column, type Point, type Run } from "../core/matrix";
import { type combinationView, type Frame, type routeView, targets } from "../core/matrixScene";

export const fmt = (n: number) => String(Number(n.toPrecision(6)));
export const pair = (p: Point) => `(${p.map(fmt).join(", ")})`;
type Selection = { selected: string; select: (name: string, index: number) => void };
type Scene = { run: Run; f: Frame };
function action(label: string, click: () => void) {
  return {
    role: "button",
    tabIndex: 0,
    "aria-label": label,
    onClick: click,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        click();
      }
    },
  };
}
export function Calculation({ run, f, select, selected }: Scene & Selection) {
  const { input, first, second, composed, middle, final } = run;
  const { pass, row, column, k, coefficient, component, before, product, sum } = f.event;
  const vector = pass !== 0;
  const [a, b] = input.sequence;
  const left = pass === 1 ? first : second;
  const right = pass === 1 ? input.p : middle;
  const start = (r: number, c: number) =>
    run.events.findIndex((e) => e.pass === pass && e.row === r && e.column === c);
  const x = (m: number, c: number) => [94, 300, 506][m] + (m && vector ? 0 : c * 68 - 34);
  const y = (r: number) => 47 + r * 39;
  function cell(m: number, r: number, c: number) {
    const current =
      m === 0
        ? r === row && c === k
        : m === 1
          ? c === column && r === k
          : r === row && c === column;
    const active = m === 0 ? r === row : m === 1 ? c === column : current;
    const target = m === 0 ? "coefficient" : m === 1 ? "component" : "sum";
    const idx = m === 0 ? start(r, column) + c : m === 1 ? start(row, c) + r : start(r, c);
    const value =
      m === 0
        ? left[r][c]
        : m === 1
          ? vector
            ? right[r]
            : first[r][c]
          : vector
            ? (pass === 1 ? middle : final)[r]
            : composed[r][c];
    const filled = m !== 2 || idx + 1 < f.index || (idx + 1 === f.index && f.write === 1);
    const label = `${m === 0 ? "왼쪽" : m === 1 ? "오른쪽" : "결과"} ${r + 1}행 ${c + 1}열`;
    return (
      <g
        key={label}
        {...action(label, () => select(label, idx))}
        className={selected === label ? "picked" : ""}
        transform={`translate(${x(m, c)} ${y(r)})`}
      >
        <rect
          stroke={current && m !== 2 ? "var(--accent)" : "none"}
          strokeWidth={1 + f.amount("highlight", target) * 2}
          x="-32"
          y="-17"
          width="64"
          height="34"
          rx="7"
          fill={
            current && (f.cue.focus.includes(target) || m === 2)
              ? "var(--accent)"
              : active
                ? "var(--tint)"
                : "transparent"
          }
        />
        <text
          y="6"
          fontSize={fmt(value).length > 5 ? 11 : 18}
          fill={
            current && (f.cue.focus.includes(target) || m === 2) ? "var(--paper)" : "currentColor"
          }
        >
          {filled ? fmt(value) : current ? "?" : "·"}
        </text>
      </g>
    );
  }
  function fly(name: string, n: number, from: number[], to: number[], u: number) {
    if (!u) return null;
    const pos = from.map((v, i) => v * (1 - u) + to[i] * u);
    return (
      <text
        key={name}
        data-flight={name}
        x={pos[0]}
        y={pos[1] + 6}
        fontSize={fmt(n).length > 6 ? 12 : 19}
        fill="var(--accent)"
        opacity={Math.min(1, u * 4)}
      >
        {fmt(n)}
      </text>
    );
  }
  return (
    <svg
      viewBox="0 0 600 184"
      className="calculation"
      textAnchor="middle"
      aria-label="행과 열의 내적"
    >
      <title>행과 열 또는 결과 칸을 선택하세요</title>
      {[
        pass === 1 ? b : a,
        vector ? (pass === 1 ? "P" : "Q") : b,
        vector ? (pass === 1 ? "Q" : "Z") : input.sequence,
      ].map((label, m) => {
        const w = m && vector ? 38 : 73;
        return (
          <g key={label}>
            <text x={x(m, 0) + w - 38} y="18" fontSize="14" fill="var(--muted)">
              {label}
            </text>
            <path
              d={`M${x(m, 0) - 26} 26h-12v81h12 M${x(m, 0) - 50 + 2 * w} 26h12v81h-12`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            {[0, 1].flatMap((r) => (m && vector ? [0] : [0, 1]).map((c) => cell(m, r, c)))}
          </g>
        );
      })}
      <g fill="currentColor" fontSize="19">
        <text x="197" y="72">
          ×
        </text>
        <text x="403" y="72">
          =
        </text>
        <text opacity={f.amount("copyToTerm", "coefficient")} x="114" y="149">
          ×
        </text>
        <text opacity={f.amount("reveal")} x="235" y="149">
          →
        </text>
        <text opacity={f.amount("reveal")} x="384" y="149">
          +
        </text>
        <text opacity={f.write} x="490" y="149">
          =
        </text>
      </g>
      <g fill="var(--muted)" fontSize="13">
        <text x="114" y="175">
          이번 항
        </text>
        <text x="323" y="175">
          곱
        </text>
        <text x="436" y="175">
          직전 합
        </text>
        <text x="548" y="175">
          새 합
        </text>
      </g>
      {fly(
        "coefficient",
        coefficient,
        [x(0, k), y(row)],
        [60, 143],
        f.amount("copyToTerm", "coefficient"),
      )}
      {fly(
        "component",
        component,
        [x(1, column), y(k)],
        [169, 143],
        f.amount("copyToTerm", "component"),
      )}
      {fly("product", product, [114, 143], [323, 143], f.amount("reveal"))}
      {fly("before", before, [436, 143], [436, 143], f.amount("reveal"))}
      {fly(
        "sum",
        sum,
        [548, 143],
        k === 1 && f.write < 1 ? [x(2, column), y(row)] : [548, 143],
        Math.min(f.write, 1),
      )}
    </svg>
  );
}

const ticks = Array.from({ length: 31 }, (_, i) => i - 15);
export function Plane({
  run,
  f,
  other,
  selectOther,
  lab,
  selected,
  select,
  move,
  camera,
  setCamera,
  vectorOnly,
  diagram,
  route,
  second,
}: Scene &
  Selection & {
    diagram?: ReturnType<typeof combinationView>;
    route?: ReturnType<typeof routeView>;
    vectorOnly?: boolean;
    second?: { from: Point; to: Point };
    other?: Scene;
    selectOther?: Selection["select"];
    lab: Activity;
    move?: (p: Point, commit: boolean) => void;
    camera: Camera;
    setCamera: (c: Camera) => void;
  }) {
  const id = useId();
  const drag = useRef<{ p: Point; start: Camera; point: boolean; original: Point } | null>(null);
  const { dx, dy } = camera;
  const zoom = route ? camera.zoom * 0.75 : camera.zoom;
  function local(e: PointerEvent<SVGSVGElement>) {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM()?.inverse(),
    );
    return [pt.x, pt.y] as Point;
  }
  function update(e: PointerEvent<SVGSVGElement>, commit = false) {
    const d = drag.current;
    if (!d) return;
    const [x, y] = local(e);
    if (d.point)
      move?.([d.original[0] + (x - d.p[0]) / zoom, d.original[1] - (y - d.p[1]) / zoom], commit);
    else setCamera({ ...camera, dx: d.start.dx + x - d.p[0], dy: d.start.dy + y - d.p[1] });
  }
  const sx = (p: Point) => p[0] * zoom + dx,
    sy = (p: Point) => dy - p[1] * zoom;
  function path(points: Point[]) {
    return `M${points.map((p) => `${sx(p)} ${sy(p)}`).join("L")}`;
  }
  function layer({ run: r, f: frame }: Scene, ghost: boolean) {
    const { point, basis } = frame;
    const pick = ghost && selectOther ? selectOther : select;
    const matrix: [Point, Point] = [
      [basis[0][0], basis[1][0]],
      [basis[0][1], basis[1][1]],
    ];
    const t = (p: Point) => apply(matrix, p);
    const color = ghost ? "var(--contrast)" : "var(--accent)";
    function arrow(p: Point, name: string, index: number, stroke: string) {
      return (
        <g {...action(name, () => pick(name, index))}>
          <path
            d={path([[0, 0], p])}
            stroke={stroke}
            strokeWidth={selected === name ? 5 : 3}
            markerEnd={`url(#${id}${ghost ? "a" : "b"})`}
          />
          {!ghost && (
            <text x={sx(p) + 6} y={sy(p) + (name.startsWith("C") ? -12 : 18)} fill={stroke}>
              {name}
            </text>
          )}
        </g>
      );
    }
    return (
      <g strokeDasharray={ghost ? "6 4" : undefined}>
        {Object.entries(lab.objects).map(([key, obj]) => {
          switch (obj.kind) {
            case "grid":
              return (
                <g key={key} stroke={color} opacity=".27">
                  {ticks.map((i) => (
                    <path
                      key={i}
                      d={path([t([i, -16]), t([i, 16])]) + path([t([-16, i]), t([16, i])])}
                    />
                  ))}
                </g>
              );
            case "polygon": {
              const pts = obj.vertices.map((v) => (v === "p" ? r.input.p : v));
              return (
                <g key={key} stroke={color}>
                  {!ghost && <path d={`${path(pts)}Z`} strokeDasharray="4 4" fill="none" />}
                  <path d={`${path(pts.map(t))}Z`} fill={color} fillOpacity=".13" strokeWidth="2" />
                </g>
              );
            }
            case "axisProjection": {
              if (frame.projectedX === undefined || ghost || frame.motion) return null;
              const x = frame.projectedX;
              const y = frame.event.row ? frame.shown : point[1];
              const guide: Point[] = [
                [x, 0],
                [x, y],
              ];
              if (frame.event.row) guide.push([0, y]);
              return (
                <path
                  key={key}
                  d={path(guide)}
                  stroke="var(--contrast)"
                  strokeWidth={frame.cue.focus.includes("projection") ? 4 : 2}
                  strokeDasharray="4 3"
                />
              );
            }
            default:
              return null;
          }
        })}
        {!ghost && frame.event.pass === 0 && (
          <g strokeDasharray="4 4">
            {arrow(
              column(r.composed, frame.event.column),
              frame.event.column ? "Ce₂" : "Ce₁",
              frame.event.column * 2,
              "var(--contrast)",
            )}
          </g>
        )}
        {arrow(basis[0], "e₁", 0, color)}
        {arrow(basis[1], "e₂", 2, color)}
        {arrow(point, ghost ? "A" : "v", frame.index, color)}
        <circle cx={sx(point)} cy={sy(point)} r="5" fill={color} />
        {Object.entries(lab.objects)
          .sort(
            ([, a], [, b]) =>
              Number(a.kind === "point" && a.bind === "p") -
              Number(b.kind === "point" && b.bind === "p"),
          )
          .map(([key, obj]) => {
            if (obj.kind !== "point") return null;
            const initial = obj.bind === "p";
            const p = initial ? r.input.p : r[obj.bind as "middle" | "final"];
            const idx = targets(r)[obj.bind];
            const offset = initial ? -14 : obj.bind === "middle" ? 28 : -28;
            return (
              <g
                key={key}
                {...action(obj.label, () => pick(obj.label, idx))}
                transform={`translate(${sx(p)} ${sy(p)})`}
                fill={color}
              >
                <text x={ghost ? -24 : 10} y={offset}>
                  {ghost ? "A·" : ""}
                  {obj.label}
                </text>
                <circle
                  data-start={initial && !ghost && move ? "true" : undefined}
                  r={initial ? 9 : 6}
                  fill={initial ? "var(--paper)" : "transparent"}
                  stroke={color}
                  strokeWidth={selected === obj.label ? 5 : 2}
                />
              </g>
            );
          })}
      </g>
    );
  }
  return (
    <svg
      className="plane"
      viewBox="-320 -165 640 330"
      aria-label={
        route
          ? `출발 A ${pair(route.from)} 도착 P ${pair(run.input.p)} 변위 ${pair(route.displacement)}`
          : diagram
            ? `합 ${pair(diagram.sum)}${diagram.nonlinear ? `, 비선형 ${pair(diagram.nonlinear)}` : ""}`
            : vectorOnly
              ? `벡터 P ${pair(run.input.p)}`
              : `출발 ${pair(run.input.p)} 중간 ${pair(run.middle)} 도착 ${pair(run.final)}`
      }
      onPointerDown={(e) => {
        const point = (e.target as SVGElement).dataset.start === "true";
        if (!point && (e.target as Element).closest("[role=button]")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { point, p: local(e), start: camera, original: run.input.p };
      }}
      onPointerMove={(e) => {
        if (e.buttons) update(e);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (d?.point && local(e).every((v, i) => v === d.p[i])) select("P", targets(run).p);
        else update(e, true);
        drag.current = null;
      }}
      onPointerCancel={() => {
        if (drag.current?.point) move?.(drag.current.original, true);
        drag.current = null;
      }}
    >
      <title>{diagram ? "a, b로 결과 변경" : "P를 끌어 입력 변경"} · 빈 곳을 끌어 시점 이동</title>
      <defs>
        {["a", "b"].map((key) => (
          <marker
            key={key}
            id={id + key}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="4"
            markerHeight="4"
            orient="auto-start-reverse"
          >
            <path d="M0 0L10 5L0 10Z" fill={key === "a" ? "var(--contrast)" : "var(--accent)"} />
          </marker>
        ))}
      </defs>
      <g stroke="var(--line)" fill="none">
        {ticks.map((i) => (
          <path key={i} d={`M${dx + i * zoom} -165v330 M-320 ${dy + i * zoom}h640`} />
        ))}
      </g>
      <path d={`M-320 ${dy}h640M${dx} 165v-330`} stroke="var(--muted)" />
      <g fill="var(--muted)">
        {ticks
          .filter((i) => i % Math.max(1, Math.ceil(26 / zoom)) === 0)
          .map((i) => (
            <Fragment key={i}>
              <text x={dx + i * zoom - 6} y={dy + 17}>
                {i}
              </text>
              {i !== 0 && (
                <text x={dx - 22} y={dy - i * zoom + 5}>
                  {i}
                </text>
              )}
            </Fragment>
          ))}
        <text x="303" y={dy - 8}>
          x
        </text>
        <text x={dx + 6} y="-148">
          y
        </text>
      </g>
      {other && layer(other, true)}
      {diagram ? (
        <g fill="none" strokeWidth={3}>
          <path d={path([[0, 0], diagram.sum])} stroke="var(--accent)" markerEnd={`url(#${id}b)`} />
          <path
            d={path(
              diagram.nonlinear
                ? [[0, 0], diagram.nonlinear]
                : [[0, 0], diagram.first, diagram.sum],
            )}
            stroke="var(--contrast)"
            strokeDasharray="6 5"
            markerMid={`url(#${id}a)`}
            markerEnd={diagram.nonlinear ? `url(#${id}a)` : undefined}
          />
          {!diagram.nonlinear && (
            <circle cx={sx(diagram.first)} cy={sy(diagram.first)} r={4} fill="var(--contrast)" />
          )}
          <circle cx={sx(diagram.sum)} cy={sy(diagram.sum)} r={4} fill="var(--accent)" />
        </g>
      ) : vectorOnly ? (
        <g stroke="var(--accent)" fill="var(--accent)">
          {second && (
            <>
              <text x={dx - 18} y={dy - 10}>
                A
              </text>
              <g stroke="var(--contrast)" fill="var(--contrast)">
                <circle cx={sx(second.from)} cy={sy(second.from)} r={4} />
                <text x={sx(second.from) - 16} y={sy(second.from) - 10}>
                  B
                </text>
                <path
                  d={path([second.from, second.to])}
                  fill="none"
                  strokeWidth={3}
                  markerEnd={`url(#${id}a)`}
                />
              </g>
            </>
          )}
          <path
            d={path([route?.from ?? [0, 0], run.input.p])}
            strokeWidth={3}
            markerEnd={`url(#${id}b)`}
          />
          {route && (
            <g stroke="var(--contrast)" fill="var(--contrast)">
              <path
                d={path([route.from, route.corner, run.input.p])}
                fill="none"
                strokeDasharray="6 5"
                strokeWidth={2.5}
              />
              <circle cx={sx(route.from)} cy={sy(route.from)} r={4} />
              <text x={sx(route.from) + 8} y={sy(route.from) + 16}>
                A
              </text>
            </g>
          )}
          <g transform={`translate(${sx(run.input.p)},${sy(run.input.p)})`}>
            <circle data-start="true" r={10} fill="transparent" />
            <text x={12} y={-10}>
              P
            </text>
          </g>
        </g>
      ) : (
        layer({ run, f }, false)
      )}
    </svg>
  );
}
export type Camera = { zoom: number; dx: number; dy: number };
export const homeCamera = { zoom: 44, dx: 0, dy: 0 };
