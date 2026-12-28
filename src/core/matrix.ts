export type Point = [number, number];
export type Matrix = [Point, Point];
export type Inputs = { p: Point; S: Matrix; R: Matrix; sequence: "RS" | "SR" };
export const identity: Matrix = [
  [1, 0],
  [0, 1],
];
export const moduleId = "plane.apply@1";

export function rotation(degrees: number): Matrix {
  const angle = ((degrees % 360) * Math.PI) / 180;
  const c = degrees % 180 === 0 ? Math.cos(angle) : degrees % 90 === 0 ? 0 : Math.cos(angle);
  const s = degrees % 180 === 0 ? 0 : Math.sin(angle);
  return [
    [c, -s],
    [s, c],
  ];
}

export function interpolate(m: Matrix, u: number): Matrix {
  if (u === 1) return m;
  const [[a, b], [c, d]] = m;
  if (a === d && b === -c && Math.abs(Math.hypot(a, c) - 1) < 1e-12) {
    const theta = Math.atan2(c || 0, a) * u;
    return [
      [Math.cos(theta), -Math.sin(theta)],
      [Math.sin(theta), Math.cos(theta)],
    ];
  }
  return [
    [1 + (a - 1) * u, b * u],
    [c * u, 1 + (d - 1) * u],
  ];
}

export type Event = {
  pass: number;
  row: number;
  column: number;
  k: number;
  coefficient: number;
  component: number;
  before: number;
  product: number;
  sum: number;
};

function dot(
  left: Point,
  right: Point,
  record?: (step: Omit<Event, "pass" | "row" | "column">) => void,
) {
  let sum = 0;
  for (let k = 0; k < 2; k++) {
    const coefficient = left[k],
      component = right[k];
    const before = sum;
    const product = coefficient * component;
    sum = before + product;
    record?.({ k, coefficient, component, before, product, sum });
  }
  return sum;
}

export function apply(m: Matrix, p: Point): Point {
  return [dot(m[0], p), dot(m[1], p)];
}
export function column(m: Matrix, i: number): Point {
  return [m[0][i], m[1][i]];
}

export function calculate(input: Inputs, id: string) {
  const { S, R, p, sequence } = input;
  const [first, second] = sequence === "RS" ? [S, R] : [R, S];
  const events: Event[] = [];
  function cell(pass: number, row: number, col: number, left: Matrix, right: Point) {
    return dot(left[row], right, (step) => {
      if (!Number.isFinite(step.sum))
        throw Error(`계산 ${events.length + 1}에서 수치 범위를 넘었습니다.`);
      events.push({ ...step, pass, row, column: col });
    });
  }
  function composeRow(row: number): Point {
    return [cell(0, row, 0, second, column(first, 0)), cell(0, row, 1, second, column(first, 1))];
  }
  const composed: Matrix = [composeRow(0), composeRow(1)];
  function move(pass: number, m: Matrix, v: Point): Point {
    return [cell(pass, 0, 0, m, v), cell(pass, 1, 0, m, v)];
  }
  const middle = move(1, first, p);
  const final = move(2, second, middle);
  return { id, module: moduleId, input, first, second, composed, middle, final, events };
}
export type Run = ReturnType<typeof calculate>;
