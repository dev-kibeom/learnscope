import { parse } from "yaml";
import { identifier, z } from "./schema.ts";

const text = z.string().trim().min(1);
const refs = z.array(identifier).default([]);
const area = z.strictObject({ name: text, english: text, summary: text });
export const natures = {
  domain: "학문·기술 영역",
  theory: "이론·개념",
  principle: "수학 원리·정리",
  algorithm: "알고리즘",
  method: "방법론·기법",
  paradigm: "설계 원칙·패러다임",
  protocol: "표준·프로토콜",
  language: "언어",
  library: "라이브러리",
  framework: "프레임워크",
  platform: "플랫폼·도구",
  hardware: "하드웨어·장비",
  problem: "응용 문제",
} as const;
const field = z.strictObject({
  name: text,
  areas: refs,
  featured: refs,
  subfields: z
    .record(identifier, z.strictObject({ name: text, members: z.array(identifier).min(1) }))
    .default({}),
  english: text.optional(),
  aliases: z.array(text).default([]),
  summary: text.optional(),
  color: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .default("#4382cc"),
});
const node = z.strictObject({
  name: text,
  english: text.optional(),
  nature: z.enum(Object.keys(natures) as (keyof typeof natures)[]).optional(),
  detail: text.optional(),
  kind: z.enum(["subject", "topic", "concept"]),
  fields: refs,
  summary: text.optional(),
  aliases: z.array(text).default([]),
  keywords: z.array(text).default([]),
  representative: identifier.optional(),
  since: z.int().optional(),
  parents: refs,
  prerequisite: refs,
  application: refs,
  related: refs,
  foundation: refs,
  development: refs,
  implementation: refs,
});
const reference = z.strictObject({
  text,
  knowledge: z.array(identifier).min(1),
  sources: z.array(z.httpUrl()).min(1),
});
export const stages = {
  origin: "등장·형성",
  establishment: "정립",
  development: "발전",
  application: "실제 응용",
  publication: "출판·교육",
} as const;
const event = reference.extend({
  stage: z.enum(Object.keys(stages) as (keyof typeof stages)[]).optional(),
  year: z.int().optional(),
  endYear: z.int().optional(),
  approximate: z.boolean().optional(),
});
const fragment = z.strictObject({
  areas: z.record(identifier, area).optional(),
  fields: z.record(identifier, field).optional(),
  nodes: z.record(identifier, node).optional(),
  references: z.record(identifier, reference).optional(),
  events: z.record(identifier, event).optional(),
});
export const labels = {
  prerequisite: ["후속 과목", "선수 지식"],
  application: ["응용 분야", "활용하는 지식"],
  foundation: ["이 지식에 기반한 항목", "이론·기술 기반"],
  implementation: ["구현체·도구", "구현 대상"],
  development: ["파생·발전", "발전의 바탕"],
  related: ["관련 과목", "관련 과목"],
  parents: ["상위 분류", "하위 분류"],
} as const;
type Kind = keyof typeof labels;
export type Link = { from: string; to: string; kind: Kind };
export type Knowledge = ReturnType<typeof readKnowledge>;
type Event = z.infer<typeof event> & { id: string };

export function normalize(value: string) {
  return value.toLowerCase().replace(/[ \t]+/g, "");
}

export function dateLabel(year?: number, endYear?: number, approximate = false): string {
  if (year === undefined) return "연대 미상";
  const start = year < 0 ? `기원전 ${-year}년` : `${year}년`;
  return (
    (endYear === undefined ? start : `${start} – ${dateLabel(endYear)}`) + (approximate ? "경" : "")
  );
}

export function readKnowledge(files: Record<string, string>, errors: string[]) {
  const areas: Record<string, z.infer<typeof area>> = Object.create(null);
  const fields: Record<string, z.infer<typeof field>> = Object.create(null);
  const nodes: Record<string, z.infer<typeof node>> = Object.create(null);
  const references: Record<string, z.infer<typeof reference>> = Object.create(null);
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
      add(file, areas, part.areas);
      add(file, fields, part.fields);
      add(file, nodes, part.nodes);
      add(file, references, part.references);
      add(file, events, part.events);
    } catch (e) {
      errors.push(`${file} · ${String(e)}`);
    }
  }
  function checkNames(id: string, item: z.infer<typeof field> | z.infer<typeof node>) {
    const names = [
      item.name,
      ...(item.english ? [item.english] : []),
      ...item.aliases,
      ...("keywords" in item ? item.keywords : []),
    ].map(normalize);
    if (new Set(names).size !== names.length) errors.push(`${id} · 명칭·별칭·검색어 중복`);
  }
  for (const [id, f] of Object.entries(fields)) {
    checkNames(id, f);
    for (const a of f.areas) if (!areas[a]) errors.push(`${id} · 학문 영역 없음 ${a}`);
    for (const key of f.featured)
      if (nodes[key]?.kind !== "subject" || !nodes[key].fields.includes(id))
        errors.push(`${id} · 소속 대표 과목 오류 ${key}`);
    for (const list of [f.areas, f.featured])
      if (new Set(list).size !== list.length) errors.push(`${id} · 중복 분류 참조`);
  }
  const links: Link[] = [];
  const seen = new Set<string>();
  const reading: Record<string, (z.infer<typeof reference> & { id: string })[]> =
    Object.create(null);
  const history: Record<string, Event[]> = Object.create(null);
  const adjacent: Record<string, Link[]> = Object.create(null);
  const children: Record<string, string[]> = Object.create(null);
  for (const id of Object.keys(nodes)) {
    history[id] = [];
    reading[id] = [];
    adjacent[id] = [];
    children[id] = [];
  }
  for (const [from, item] of Object.entries(nodes)) {
    checkNames(from, item);
    if (new Set(item.fields).size !== item.fields.length) errors.push(`${from} · 중복 분야`);
    for (const id of item.fields) if (!fields[id]) errors.push(`${from} · 분야 없음 ${id}`);
    for (const kind of Object.keys(labels) as Kind[])
      for (const to of item[kind]) {
        const pair = [from, to];
        if (kind === "related") pair.sort();
        const key = [kind, ...pair].join("/");
        if (!nodes[to]) errors.push(`${from} · ${kind} 지식 없음 ${to}`);
        else if (from === to) errors.push(`${from} · 자기 관계 ${kind}`);
        else if (
          kind === "implementation" &&
          !["library", "framework", "platform", "hardware"].includes(nodes[to].nature ?? "")
        )
          errors.push(`${from} · 구현체 성격 오류 ${to}`);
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
  for (const kind of [
    "parents",
    "prerequisite",
    "development",
    "foundation",
    "implementation",
  ] as const) {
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
  // 세부 분야는 같은 분야에 소속된 하위 지식에만 전파한다.
  const memberships = new Map<string, Map<string, string[]>>();
  for (const [fieldId, field] of Object.entries(fields)) {
    const byNode = new Map<string, string[]>();
    memberships.set(fieldId, byNode);
    const names = new Set<string>();
    for (const [key, group] of Object.entries(field.subfields)) {
      const name = normalize(group.name);
      if (names.has(name)) errors.push(`${fieldId} · 세부 분야 이름 중복 ${group.name}`);
      names.add(name);
      const members = new Set(group.members);
      if (members.size !== group.members.length)
        errors.push(`${fieldId}/${key} · 세부 분야 소속 중복`);
      for (const id of members) {
        if (!nodes[id]?.fields.includes(fieldId)) {
          errors.push(`${fieldId}/${key} · 세부 분야 소속 오류 ${id}`);
          continue;
        }
        const groups = byNode.get(id) ?? [];
        groups.push(key);
        byNode.set(id, groups);
        for (const child of children[id]) {
          if (nodes[child].kind !== "subject" && nodes[child].fields.includes(fieldId))
            members.add(child);
        }
      }
    }
  }
  function subfieldsOf(id: string, field: string): readonly string[] {
    return memberships.get(field)?.get(id) ?? [];
  }
  function index<T extends z.infer<typeof reference>>(
    entries: Record<string, T>,
    target: Record<string, (T & { id: string })[]>,
    label: string,
  ) {
    for (const [id, entry] of Object.entries(entries)) {
      const targets = new Set(entry.knowledge);
      if (
        targets.size !== entry.knowledge.length ||
        new Set(entry.sources).size !== entry.sources.length
      )
        errors.push(`${id} · ${label} 참조 중복`);
      const record = { id, ...entry };
      for (const key of targets) {
        if (!nodes[key]) errors.push(`${id} · ${label} 지식 없음 ${key}`);
        else target[key].push(record);
      }
    }
  }
  index(references, reading, "참고 자료");
  index(events, history, "사건");
  for (const [id, e] of Object.entries(events)) {
    if (references[id]) errors.push(`${id} · 사건과 참고 자료 ID 중복`);
    if (
      (e.endYear !== undefined && (e.year === undefined || e.year >= e.endYear)) ||
      (e.approximate && e.year === undefined) ||
      e.year === 0 ||
      e.endYear === 0
    )
      errors.push(`${id} · 사건 기간 오류`);
  }
  const years: Record<string, number | undefined> = Object.create(null);
  const dates: Record<string, string> = Object.create(null);
  for (const [id, item] of Object.entries(nodes)) {
    history[id].sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));
    const chosen = history[id].find((e) => e.id === item.representative);
    if (item.representative && !chosen)
      errors.push(`${id} · 연결되지 않은 대표 사건 ${item.representative}`);
    if (item.since === 0) errors.push(`${id} · 등장 연도 오류`);
    years[id] = item.since ?? chosen?.year;
    dates[id] =
      item.since !== undefined
        ? dateLabel(item.since)
        : dateLabel(chosen?.year, chosen?.endYear, chosen?.approximate);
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
  return {
    areas,
    nodes,
    fields,
    links,
    adjacent,
    children,
    history,
    reading,
    dates,
    years,
    subjectsOf,
    subfieldsOf,
  };
}
