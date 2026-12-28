import katex from "katex";
import { Fragment, useState } from "react";
import { createRoot } from "react-dom/client";
import intro from "../../content/transform.md?raw";
import { type Order, type Point, transform } from "../transform";
import "katex/dist/katex.min.css";
import "./style.css";

const start: Point = [1, 1];
const ticks = [-3, -2, -1, 0, 1, 2, 3];
const coordinates = ([x, y]: Point) => `(${x}, ${y})`;

function Plane({ middle, end }: ReturnType<typeof transform>) {
  return (
    <svg
      className="plane"
      viewBox="-320 -212 640 424"
      role="img"
      aria-label={`출발 ${coordinates(start)}, 중간 ${coordinates(middle)}, 도착 ${coordinates(end)}`}
    >
      <title>원점 기준 변환 전후의 위치</title>
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M0 40V0H40" fill="none" stroke="var(--line)" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect x="-320" y="-212" width="640" height="424" fill="url(#grid)" />
      <path
        d="M-320 0H310m-7 -4 7 4 -7 4M0 212V-202m-4 7 4 -7 4 7"
        stroke="var(--muted)"
        fill="none"
      />
      <g className="axis">
        {ticks.map((n) => (
          <Fragment key={n}>
            <text x={80 * n - 6} y="20">
              {n}
            </text>
            {n !== 0 && Math.abs(n) < 3 && (
              <text x="-23" y={-80 * n + 5}>
                {n}
              </text>
            )}
          </Fragment>
        ))}
        <text x="293" y="20">
          x
        </text>
        <text x="10" y="-190">
          y
        </text>
      </g>
      {[start, middle, end].map(([x, y], i) => (
        <g key={["P", "Q", "T"][i]} className={["start", "middle", "end"][i]}>
          <line
            x2={80 * x}
            y2={-80 * y}
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={i === 1 ? "7 5" : undefined}
          />
          <g transform={`translate(${80 * x} ${-80 * y})`} fill="currentColor">
            {i === 1 ? (
              <path d="M0 -9L9 0 0 9 -9 0Z" />
            ) : (
              <circle r={i === 2 ? 9 : 6} stroke="var(--paper)" strokeWidth="2" />
            )}
            <text textAnchor="middle" y="-19">
              {["P", "Q", "T"][i]} {coordinates([x, y])}
            </text>
          </g>
        </g>
      ))}
    </svg>
  );
}

const orders = { RS: "확대 → 회전", SR: "회전 → 확대" };
function Workspace() {
  const [order, setOrder] = useState<Order>("RS");
  const { middle, end } = transform(start, order);
  const formula = `${order}\\,p=\\begin{pmatrix}${end[0]}\\\\${end[1]}\\end{pmatrix}`;
  return (
    <>
      <header>
        <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="var(--accent)" />
          <path
            d="M7 10v12l10 4V14Zm10 4 9-7v12l-9 7"
            fill="none"
            stroke="var(--paper)"
            strokeWidth="2"
          />
        </svg>
        <strong>LearnScope</strong>
        <span>선형대수　 /　 행렬 변환</span>
      </header>
      <main>
        <h1>확대와 회전의 순서를 바꾸면?</h1>
        <p>{intro}</p>
        <section aria-label="변환 순서 실험">
          <div className="graph">
            <Plane middle={middle} end={end} />
          </div>
          <aside>
            <h2>변환 순서</h2>
            <div className="orders">
              {(["RS", "SR"] as const).map((key) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={key === order}
                  onClick={() => setOrder(key)}
                >
                  {orders[key]}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              <div
                className="formula"
                ref={(node) => {
                  if (node) katex.render(formula, node);
                }}
              />
              <dl>
                <dt>●　출발 P</dt>
                <dd>{coordinates(start)}</dd>
                <dt className="middle">◆　중간 Q</dt>
                <dd>{coordinates(middle)}</dd>
                <dt className="end">◉　도착 T</dt>
                <dd>{coordinates(end)}</dd>
              </dl>
            </div>
          </aside>
        </section>
        <footer>
          <b>오른쪽부터 읽기</b>{" "}
          {order === "RS"
            ? "S로 늘린 x가 R로 회전하면서 도착점의 y가 됩니다."
            : "R로 회전한 뒤 S로 늘리면 회전 직후의 x가 두 배가 됩니다."}
        </footer>
      </main>
    </>
  );
}
const root = document.getElementById("root");
if (root) createRoot(root).render(<Workspace />);
