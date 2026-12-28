export type Point = readonly [number, number];
export type Order = "RS" | "SR";

const stretch = ([x, y]: Point): Point => [2 * x, y];
const rotate = ([x, y]: Point): Point => [-y, x];

export function transform(point: Point, order: Order) {
  const [first, second] = order === "RS" ? [stretch, rotate] : [rotate, stretch];
  const middle = first(point);
  return { middle, end: second(middle) };
}
