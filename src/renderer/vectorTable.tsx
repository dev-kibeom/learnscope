import { useId, useState } from "react";
import type { Point } from "../core/matrix";

const axes = ["x", "y"] as const;

export function VectorTable({ vectors }: { vectors: Record<string, Point> }) {
  const columns = Object.entries(vectors);
  const [selected, select] = useState<{ row: number } | { column: string }>({ row: 0 });
  const row = "row" in selected ? selected.row : undefined;
  const column = "column" in selected ? selected.column : undefined;
  const id = useId();
  const points = Object.values(vectors);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const left = Math.min(0, ...xs),
    right = Math.max(0, ...xs);
  const bottom = Math.min(0, ...ys),
    top = Math.max(0, ...ys);
  const scale = Math.min(244 / (right - left || 1), 196 / (top - bottom || 1));
  const ox = 160 - ((left + right) * scale) / 2,
    oy = 134 + ((top + bottom) * scale) / 2;
  const caption =
    column !== undefined
      ? `벡터 ${column} = (${vectors[column].join(", ")})`
      : `${row === 0 ? "가로 · x" : "세로 · y"}성분 = (${(row === 0 ? xs : ys).join(", ")})`;
  return (
    <section className="vector-table">
      <div>
        <table aria-label="벡터의 행과 열">
          <thead>
            <tr>
              <th scope="col">성분</th>
              {columns.map(([name], i) => (
                <th key={name} scope="col">
                  <button
                    type="button"
                    aria-pressed={column === name}
                    onClick={() => select({ column: name })}
                  >
                    {i + 1}열 · {name}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {axes.map((axis, i) => (
              <tr key={axis}>
                <th scope="row">
                  <button type="button" aria-pressed={row === i} onClick={() => select({ row: i })}>
                    {i + 1}행 · {axis}
                  </button>
                </th>
                {columns.map(([name, p]) => (
                  <td key={name} className={row === i || column === name ? "highlight" : undefined}>
                    {p[i]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p aria-live="polite">{caption}</p>
      </div>
      <svg role="img" aria-label={caption} viewBox="0 0 320 270">
        <defs>
          <marker id={id} markerWidth="5" markerHeight="5" refX="5" refY="2.5" orient="auto">
            <path d="M0 0L5 2.5L0 5Z" fill="context-stroke" />
          </marker>
        </defs>
        <path d={`M10 ${oy}H310 M${ox} 12V258`} stroke="var(--muted)" />
        <g fill="var(--muted)">
          <text x={ox - 14} y={oy + 16}>
            0
          </text>
          <text x={304} y={oy - 7}>
            x
          </text>
          <text x={ox + 8} y={16}>
            y
          </text>
        </g>
        {columns.map(([name, [x, y]]) => {
          const px = ox + x * scale,
            py = oy - y * scale;
          const active = column === name;
          return (
            <g key={name}>
              <path
                d={`M${ox} ${oy}L${px} ${py}`}
                stroke={active ? "var(--accent)" : "var(--muted)"}
                opacity={active ? 1 : 0.45}
                strokeWidth={active ? 4 : 2}
                markerEnd={`url(#${id})`}
              />
              {active && (
                <path
                  d={`M${ox} ${py}H${px}V${oy}`}
                  fill="none"
                  stroke="var(--accent)"
                  strokeDasharray="4 3"
                />
              )}
              {row !== undefined && (
                <line
                  x1={row === 0 ? ox : px}
                  y1={row === 0 ? py : oy}
                  x2={px}
                  y2={py}
                  stroke="var(--accent)"
                  strokeWidth="3"
                  markerEnd={`url(#${id})`}
                />
              )}
              <text
                x={px + (x < 0 ? -14 : 8)}
                y={py - 6}
                fill={active ? "var(--accent)" : "var(--ink)"}
                fontWeight="bold"
              >
                {name}
              </text>
              {(row === 0 || active) && (
                <text x={(ox + px) / 2} y={py - 8} textAnchor="middle" fill="var(--accent)">
                  {x}
                </text>
              )}
              {(row === 1 || active) && (
                <text x={px + 8} y={(oy + py) / 2 + 5} fill="var(--accent)">
                  {y}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </section>
  );
}
