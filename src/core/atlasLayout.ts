import type { Knowledge } from "./knowledge.ts";
import { dateLabel } from "./knowledge.ts";

export const column = 178;
export const levels = ["전체 과목", "세부 지식"] as const;
export type Level = (typeof levels)[number];
export function layout(
  { fields, nodes, years, links, adjacent, subfieldsOf }: Knowledge,
  level: Level,
  scope?: Set<string>,
  subfield?: string,
) {
  const byField = new Map<string, Map<string, string[]>>();
  const dated: { id: string; lane: string[] }[] = [];
  for (const id of Object.keys(nodes)) {
    const node = nodes[id];
    if (level === "전체 과목" && node.kind !== "subject") continue;
    const field = node.fields.find((f) => fields[f] && (!scope || scope.has(f)));
    if (!field && scope) continue;
    const owner = field ?? "";
    const groups = subfieldsOf(id, owner);
    if (subfield && !groups.includes(subfield)) continue;
    const key = subfield || groups[0] || "";
    const rows = byField.get(owner) ?? new Map<string, string[]>();
    byField.set(owner, rows);
    const lane = rows.get(key) ?? [];
    lane.push(id);
    rows.set(key, lane);
    if (years[id] !== undefined) dated.push({ id, lane });
  }
  const columns = new Map<string, number>();
  const eras: { id: string; start?: number; end?: number }[] = [];
  // 같은 시대의 여러 분야를 묶되 한 세부 분야에 카드가 몰리면 다음 열로 넘긴다.
  const depth = new Map<string[], number>();
  const capacity = 12;
  let used = 0;
  dated.sort((a, b) => Number(years[a.id]) - Number(years[b.id]));
  for (const { id, lane } of dated) {
    const year = years[id];
    let era = eras.at(-1);
    if (!era || used === capacity || depth.get(lane) === 3) {
      era = { id, start: year };
      eras.push(era);
      depth.clear();
      used = 0;
    }
    era.end = year;
    used++;
    depth.set(lane, (depth.get(lane) ?? 0) + 1);
    columns.set(id, eras.length - 1);
  }
  // 미상 항목은 세부 분야별로 마지막 열들을 공유한다.
  const undated = eras.length;
  for (const rows of byField.values())
    for (const members of rows.values()) {
      let index = 0;
      for (const id of members) {
        if (years[id] !== undefined) continue;
        const col = undated + Math.floor(index++ / 3);
        eras[col] ??= { id };
        columns.set(id, col);
      }
    }
  const timeline: { id: string; x: number; y: number }[] = [];
  type Row = { key: string; height: number; first: number };
  const lanes: { field: string; height: number; first: number; groups: Row[] }[] = [];
  let height = 0;
  const pairs = new Map<string, { from: string; to: string }>();
  for (const { from, to, kind } of links) {
    if (kind === "parents" || kind === "related" || !columns.has(from) || !columns.has(to))
      continue;
    pairs.set(`${from}/${to}`, { from, to });
  }
  const positions = new Map<string, Point>();
  for (const field of [...Object.keys(fields), ""]) {
    const parts = byField.get(field);
    if (!parts) continue;
    const groups: Row[] = [];
    const start = height;
    for (const key of [...Object.keys(fields[field]?.subfields ?? {}), ""]) {
      const members = parts.get(key);
      if (!members) continue;
      const rows = new Map<string, number>();
      const occupied = new Map<number, Set<number>>();
      let count = 0,
        first = eras.length;
      for (const id of members) {
        const col = columns.get(id) as number;
        const used = occupied.get(col) ?? new Set<number>();
        const aligned = adjacent[id]
          .filter((l) => l.kind !== "parents" && l.kind !== "related")
          .map((l) => rows.get(l.from === id ? l.to : l.from))
          .find((r) => r !== undefined && !used.has(r));
        let row = aligned ?? 0;
        while (used.has(row)) row++;
        rows.set(id, row);
        used.add(row);
        occupied.set(col, used);
        count = Math.max(count, row + 1);
        first = Math.min(first, col);
        timeline.push({ id, x: (col + 0.5) * column, y: height + 31 + row * 50 });
      }
      const laneHeight = count * 50 + 12;
      groups.push({ key, height: laneHeight, first });
      height += laneHeight;
    }
    lanes.push({
      field,
      groups,
      height: height - start,
      first: Math.min(...groups.map((g) => g.first)),
    });
  }
  const obstacles = new Map<number, Point[]>();
  for (const node of timeline) {
    positions.set(node.id, node);
    const list = obstacles.get(node.x) ?? [];
    list.push(node);
    obstacles.set(node.x, list);
  }
  const edges = Array.from(pairs.values(), ({ from, to }) => {
    const a = positions.get(from) as Point,
      b = positions.get(to) as Point;
    return { from, to, path: connection(a, b, obstacles) };
  });
  return {
    eras: eras.map(({ id, start, end }) => ({
      id,
      label: start === end ? dateLabel(start) : `${dateLabel(start)} – ${dateLabel(end)}`,
    })),
    lanes,
    timeline,
    edges,
    width: eras.length * column,
    height,
  };
}
type Point = { x: number; y: number };

function connection(a: Point, b: Point, nodes: Map<number, Point[]>) {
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
    const obstacle = nodes.get(x)?.find((n) => Math.abs(n.y - y) < 25 && n !== b);
    if (obstacle) y = obstacle.y + (y < obstacle.y ? -25 : 25);
    path += ` C${x - dx * 0.15} ${prev} ${x - dx * 0.85} ${y} ${x} ${y}`;
    prev = y;
  }
  return path;
}
