import { parse } from "yaml";
import { identifier, z } from "./schema.ts";

const text = z.string().trim().min(1);
const refs = z.array(identifier).default([]);
const field = z.strictObject({
  name: text,
  color: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .default("#4382cc"),
});
const node = z.strictObject({
  name: text,
  kind: z.enum(["subject", "topic", "concept"]),
  fields: refs,
  summary: text.optional(),
  aliases: z.array(text).default([]),
  since: z.int().optional(),
  parents: refs,
  prerequisite: refs,
  application: refs,
  related: refs,
  foundation: refs,
  development: refs,
});
const event = z.strictObject({
  year: z.int(),
  text,
  knowledge: z.array(identifier).min(1),
  sources: z.array(z.httpUrl()).min(1),
});
const fragment = z.strictObject({
  fields: z.record(identifier, field).optional(),
  nodes: z.record(identifier, node).optional(),
  events: z.record(identifier, event).optional(),
});
export const labels = {
  prerequisite: ["후속 과목", "선수 지식"],
  application: ["응용 분야", "활용하는 지식"],
  foundation: ["이 항목에서 이어지는 지식", "이 항목에서 활용하는 지식"],
  development: ["파생·발전", "발전의 바탕"],
  related: ["관련 과목", "관련 과목"],
  parents: ["상위 분류", "하위 분류"],
} as const;
type Kind = keyof typeof labels;
export type Link = { from: string; to: string; kind: Kind };
export type Knowledge = ReturnType<typeof readKnowledge>;
type Event = z.infer<typeof event> & { id: string };

export function dateLabel(year?: number) {
  if (year === undefined) return "연대 미상";
  return year < 0 ? `기원전 ${-year}년경` : `${year}년`;
}

export function readKnowledge(files: Record<string, string>, errors: string[]) {
  const fields: Record<string, z.infer<typeof field>> = Object.create(null);
  const nodes: Record<string, z.infer<typeof node>> = Object.create(null);
  const events: Record<string, z.infer<typeof event>> = Object.create(null);
  function add<T>(file: string, target: Record<string, T>, items?: Record<string, T>) {
    if (items)
      for (const [id, item] of Object.entries(items)) {
        if (id in target) errors.push(`${file} · 중복 ID ${id}`);
        else target[id] = item;
      }
  }
  for (const file of Object.keys(files).sort()) {
    if (!file.startsWith("knowledge/") || !file.endsWith(".yaml")) continue;
    try {
      const part = fragment.parse(parse(files[file]));
      add(file, fields, part.fields);
      add(file, nodes, part.nodes);
      add(file, events, part.events);
    } catch (e) {
      errors.push(`${file} · ${String(e)}`);
    }
  }
  const links: Link[] = [];
  const seen = new Set<string>();
  const history: Record<string, Event[]> = Object.create(null);
  const adjacent: Record<string, Link[]> = Object.create(null);
  const children: Record<string, string[]> = Object.create(null);
  for (const id of Object.keys(nodes)) {
    history[id] = [];
    adjacent[id] = [];
    children[id] = [];
  }
  for (const [from, item] of Object.entries(nodes)) {
    if (new Set(item.fields).size !== item.fields.length) errors.push(`${from} · 중복 분야`);
    for (const id of item.fields) if (!fields[id]) errors.push(`${from} · 분야 없음 ${id}`);
    for (const kind of Object.keys(labels) as Kind[])
      for (const to of item[kind]) {
        const pair = [from, to];
        if (kind === "related") pair.sort();
        const key = [kind, ...pair].join("/");
        if (!nodes[to]) errors.push(`${from} · ${kind} 지식 없음 ${to}`);
        else if (from === to) errors.push(`${from} · 자기 관계 ${kind}`);
        else if (seen.has(key)) errors.push(`중복 관계 ${key}`);
        else {
          seen.add(key);
          const link = { from, to, kind };
          links.push(link);
          adjacent[from].push(link);
          adjacent[to].push(link);
          if (kind === "parents") children[to].push(from);
        }
      }
  }
  for (const kind of ["parents", "prerequisite", "development"] as const) {
    const active = new Set<string>(),
      done = new Set<string>();
    function visit(id: string) {
      if (done.has(id) || !nodes[id]) return;
      if (active.has(id)) {
        errors.push(`${id} · ${kind} 순환`);
        return;
      }
      active.add(id);
      for (const next of nodes[id][kind]) visit(next);
      active.delete(id);
      done.add(id);
    }
    for (const id of Object.keys(nodes)) visit(id);
  }
  for (const [id, e] of Object.entries(events)) {
    const targets = new Set(e.knowledge);
    if (targets.size !== e.knowledge.length || new Set(e.sources).size !== e.sources.length)
      errors.push(`${id} · 사건 참조 중복`);
    for (const target of targets) {
      if (!nodes[target]) errors.push(`${id} · 사건 지식 없음 ${target}`);
      else history[target].push({ id, ...e });
    }
  }
  const years: Record<string, number | undefined> = Object.create(null);
  for (const [id, item] of Object.entries(nodes)) {
    history[id].sort((a, b) => a.year - b.year);
    years[id] = item.since ?? history[id][0]?.year;
  }
  function subjectsOf(id: string) {
    const result = new Set<string>(),
      pending = new Set([id]);
    for (const key of pending) {
      const item = nodes[key];
      if (item?.kind === "subject") result.add(key);
      else if (item) for (const parent of item.parents) pending.add(parent);
    }
    return [...result];
  }
  return { nodes, fields, links, adjacent, children, history, years, subjectsOf };
}
