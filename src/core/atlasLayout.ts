import type { Knowledge } from "./knowledge.ts";

export const column = 178;
export const levels = ["전체 과목", "세부 지식"] as const;
export type Level = (typeof levels)[number];
// 분류·선수 관계와 독립적으로 전체 지식망에서 깊이를 구한다.
function developmentDepth(nodes: Knowledge["nodes"], links: Knowledge["links"]) {
  const inputs = new Map<string, Set<string>>();
  function dependsOn(id: string, target: string, seen = new Set<string>()): boolean {
    if (id === target) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    for (const source of inputs.get(id) ?? []) if (dependsOn(source, target, seen)) return true;
    return false;
  }
  for (const kinds of [["foundation"], ["development"], ["application", "implementation"]]) {
    const tier = links.filter((l) => kinds.includes(l.kind));
    for (const { from, to } of tier) {
      if (!inputs.has(from)) inputs.set(from, new Set());
      if (!inputs.has(to)) inputs.set(to, new Set());
    }
    // 같은 우선순위의 순환은 입력 순서로 방향을 정하지 않는다. 선 자체는 보존한다.
    const added = tier.filter(({ from, to }) => !inputs.get(to)?.has(from));
    for (const { from, to } of added) inputs.get(to)?.add(from);
    const feedback = added.filter(({ from, to }) => dependsOn(from, to));
    for (const { from, to } of feedback) inputs.get(to)?.delete(from);
  }
  const depths = new Map<string, number>();
  function depth(id: string): number {
    const known = depths.get(id);
    if (known !== undefined) return known;
    let value = 0;
    for (const source of inputs.get(id) ?? []) value = Math.max(value, depth(source) + 1);
    depths.set(id, value);
    return value;
  }
  for (const id of inputs.keys()) depth(id);
  // 방향 관계가 없으면 가장 가까운 상위 항목과 같은 구간에 둔다.
  for (const [id, node] of Object.entries(nodes)) {
    if (inputs.has(id)) continue;
    const ancestors = new Set(node.parents);
    for (const parent of ancestors) {
      if (inputs.has(parent)) {
        depths.set(id, depth(parent));
        break;
      }
      for (const next of nodes[parent]?.parents ?? []) ancestors.add(next);
    }
  }
  return depths;
}

export function layout(
  { fields, nodes, years, links, adjacent, subfieldsOf }: Knowledge,
  level: Level,
  scope?: Set<string>,
  subfield?: string,
) {
  const byField = new Map<string, Map<string, string[]>>();
  const depths = developmentDepth(nodes, links);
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
  }
  const columns = new Map<string, number>();
  const widths = new Map<number, number>();
  const rank = (id: string) => depths.get(id) ?? 0;
  for (const rows of byField.values())
    for (const members of rows.values()) {
      members.sort(
        (a, b) =>
          rank(a) - rank(b) ||
          (years[a] ?? Infinity) - (years[b] ?? Infinity) ||
          a.localeCompare(b),
      );
      const counts = new Map<number, number>();
      for (const id of members) {
        const stage = rank(id);
        const index = counts.get(stage) ?? 0;
        counts.set(stage, index + 1);
        const offset = Math.floor(index / 7);
        columns.set(id, offset);
        widths.set(stage, Math.max(widths.get(stage) ?? 0, offset + 1));
      }
    }
  let total = 0;
  const starts = new Map<number, number>();
  const stages = Array.from(widths.keys())
    .sort((a, b) => a - b)
    .map((stage) => {
      const span = widths.get(stage) as number;
      starts.set(stage, total);
      total += span;
      return { stage, span };
    });
  for (const [id, offset] of columns) columns.set(id, (starts.get(rank(id)) as number) + offset);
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
        first = total;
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
    stages,
    lanes,
    timeline,
    edges,
    width: total * column,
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
