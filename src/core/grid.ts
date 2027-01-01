export const arrows = ["↑", "→", "↓", "←"];
export type World = {
  size: number;
  start: number;
  goal: number;
  walls: number[];
  risks: number[];
  prize: number;
  loss: number;
  cost: number;
};
export const original: World = {
  size: 5,
  start: 20,
  goal: 4,
  walls: [6, 7, 16],
  risks: [12, 18],
  prize: 100,
  loss: -10,
  cost: -1,
};
export function tile(w: World, s: number) {
  if (s === w.goal) return "목표";
  if (s === w.start) return "출발";
  if (w.walls.includes(s)) return "벽";
  if (w.risks.includes(s)) return "위험";
  return "";
}
export function place(w: World, s: number, brush: string) {
  if (s === w.start || s === w.goal || tile(w, s) === (brush === "지우기" ? "" : brush)) return w;
  const walls = w.walls.filter((i) => i !== s),
    risks = w.risks.filter((i) => i !== s);
  if (brush === "벽") walls.push(s);
  if (brush === "위험") risks.push(s);
  return {
    ...w,
    walls,
    risks,
    start: brush === "출발" ? s : w.start,
    goal: brush === "목표" ? s : w.goal,
  };
}
export function move(w: World, s: number, a: number) {
  const n = w.size;
  const row = Math.floor(s / n) + [-1, 0, 1, 0][a],
    col = (s % n) + [0, 1, 0, -1][a];
  const blocked = row < 0 || row >= n || col < 0 || col >= n || w.walls.includes(row * n + col);
  const next = blocked ? s : row * n + col;
  const success = next === w.goal,
    danger = !blocked && w.risks.includes(next);
  return {
    next,
    blocked,
    success,
    danger,
    terminal: success,
    reward: success ? w.prize : danger ? w.loss : w.cost,
  };
}
