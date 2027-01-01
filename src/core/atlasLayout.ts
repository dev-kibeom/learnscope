import type { Knowledge } from "./knowledge.ts";
import { dateLabel } from "./knowledge.ts";

export const column = 178;
export type Level = "세부 포함" | "과목" | "대표 과목";
export function layout({ fields, nodes, years, links, adjacent }: Knowledge, level: Level) {
  const byField = new Map<string, string[]>();
  const buckets = new Map<number | undefined, string[]>();
  for (const id of Object.keys(nodes)) {
    const node = nodes[id];
    if (level !== "세부 포함" && node.kind !== "subject") continue;
    const field = fields[node.fields[0]] ? node.fields[0] : "";
    const members = byField.get(field) ?? [];
    if (level === "대표 과목" && members.length >= 3) continue;
    members.push(id);
    byField.set(field, members);
    const year = years[id];
    const bucket = buckets.get(year) ?? [];
    bucket.push(id);
    buckets.set(year, bucket);
  }
  const columns = new Map<string, number>();
  const eras: { id: string; start?: number; end?: number; size: number }[] = [];
  // 같은 해에 몰리거나 연대가 없어도 한 열을 무한히 늘리지 않는다.
  const capacity = 5;
  for (const year of [...buckets.keys()].sort((a, b) => Number(a) - Number(b))) {
    const ids = buckets.get(year) ?? [];
    for (let start = 0; start < ids.length; start += capacity) {
      const group = ids.slice(start, start + capacity);
      let era = eras.at(-1);
      if (!era || year === undefined || era.size + group.length > capacity) {
        era = { id: group[0], start: year, size: 0 };
        eras.push(era);
      }
      era.end = year;
      era.size += group.length;
      for (const id of group) columns.set(id, eras.length - 1);
    }
  }
  const timeline: { id: string; x: number; y: number }[] = [];
  const lanes: { field: string; height: number; first: number }[] = [];
  let height = 0;
  const pairs = new Map<string, { from: string; to: string }>();
  for (const { from, to, kind } of links) {
    if (kind === "parents" || kind === "related" || !columns.has(from) || !columns.has(to))
      continue;
    pairs.set(`${from}/${to}`, { from, to });
  }
  const positions = new Map<string, Point>();
  for (const field of [...Object.keys(fields), ""]) {
    const members = byField.get(field);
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
    lanes.push({ field, height: laneHeight, first });
    height += laneHeight;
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
