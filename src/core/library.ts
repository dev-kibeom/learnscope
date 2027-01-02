import { parse } from "yaml";
import { type Lesson, readUnit } from "./content.ts";
import { readKnowledge } from "./knowledge.ts";
import { identifier, z } from "./schema.ts";

const str = z.string().trim().min(1);
const entry = z.strictObject({
  archived: z.boolean().optional(),
  id: identifier,
  goal: str,
  unit: str,
  start: str.optional(),
  record: str.optional(),
});
const catalog = z.strictObject({
  format: z.literal(2),
  courses: z.record(
    identifier,
    z.strictObject({
      subject: identifier,
      also: z.array(identifier).default([]),
      title: str.optional(),
      audience: str.optional(),
      level: str.optional(),
      goal: str.optional(),
      prerequisites: z.array(identifier).default([]),
      paths: z.record(identifier, z.strictObject({ goal: str, entries: z.array(entry).min(1) })),
    }),
  ),
});
export function library(files: Record<string, string>) {
  const errors: string[] = [];
  const lessons = new Map<string, Lesson>();
  for (const file of Object.keys(files).filter((k) => k.endsWith("/unit.yaml"))) {
    try {
      const lesson = readUnit(files, file);
      if (lessons.has(lesson.key)) throw Error(`${lesson.key} 중복 단원`);
      lessons.set(lesson.key, lesson);
    } catch (e) {
      errors.push(`${file} · ${String(e)}`);
    }
  }
  const knowledge = readKnowledge(files, errors);
  const { nodes } = knowledge;
  const routes = [];
  const courses = new Set<string>();
  const assigned = new Set<Lesson>();
  const records = new Set<string>();
  for (const file of Object.keys(files)
    .sort()
    .filter((f) => f === "catalog.yaml" || /^courses\/.+\.yaml$/.test(f))) {
    try {
      const data = catalog.parse(parse(files[file]));
      for (const [cid, c] of Object.entries(data.courses)) {
        if (courses.has(cid)) {
          errors.push(`${file} · 중복 과정 ${cid}`);
          continue;
        }
        courses.add(cid);
        const subject = nodes[c.subject];
        const subjects = [c.subject, ...c.also];
        const missing = subjects.find((id) => nodes[id]?.kind !== "subject");
        if (missing) {
          errors.push(`${file} · 과목 없음 ${missing}`);
          continue;
        }
        for (const refs of [subjects, c.prerequisites]) {
          if (new Set(refs).size !== refs.length) errors.push(`${cid} · 중복 지식 참조`);
        }
        for (const id of c.prerequisites)
          if (!nodes[id]) errors.push(`${cid} · 선수 지식 없음 ${id}`);
        const course = {
          id: cid,
          subjects,
          title: c.title ?? subject.name,
          goal: c.goal,
          audience: c.audience,
          level: c.level,
          prerequisites: c.prerequisites,
        };
        let index = 0;
        const fieldId = subject.fields[0] ?? "";
        for (const [pid, path] of Object.entries(c.paths)) {
          const archived = path.entries.every((e) => e.archived);
          if (!archived) index++;
          const chapter = archived ? path.goal : `${String(index).padStart(2, "0")}. ${path.goal}`;
          const items = new Set<string>(),
            current = new Set<string>();
          for (const item of path.entries) {
            const id = [cid, pid, item.id, item.unit].join("/");
            if (items.has(id) || (!item.archived && current.has(item.id))) {
              errors.push(`${file} · 중복 경로 항목 ${id}`);
              continue;
            }
            items.add(id);
            if (!item.archived) current.add(item.id);
            const lesson = lessons.get(item.unit);
            if (!lesson) {
              errors.push(`${id} · 단원 없음 ${item.unit}`);
              continue;
            }
            if (item.start && !lesson.blocks.some((b) => b.id === item.start)) {
              errors.push(`${id} · 시작 위치 없음 ${item.start}`);
              continue;
            }
            const key = item.record ?? id;
            if (key.replace(/^(?:[^\s/@]+\/){3}/, "") !== lesson.key) {
              errors.push(`${id} · 기록 키와 단원 불일치 ${key}`);
              continue;
            }
            if (records.has(key)) {
              errors.push(`${id} · 중복 기록 키 ${key}`);
              continue;
            }
            records.add(key);
            assigned.add(lesson);
            routes.push({
              ...item,
              id: key,
              course,
              fieldId,
              field: knowledge.fields[fieldId]?.name ?? "미분류",
              subjectId: c.subject,
              subject: subject.name,
              chapter,
              lesson,
            });
          }
        }
      }
    } catch (e) {
      errors.push(`${file} · ${String(e)}`);
    }
  }
  for (const lesson of lessons.values()) {
    for (const id of lesson.knowledgeIds) {
      if (!nodes[id]) lesson.errors.push(`개념 없음 ${id}`);
    }
    if (!assigned.has(lesson))
      routes.push({
        id: lesson.key,
        course: undefined,
        lesson,
        fieldId: "",
        subjectId: "",
        field: "단원",
        subject: "",
        chapter: lesson.title,
        goal: lesson.goal,
        archived: false,
        start: undefined,
      });
  }
  return { routes, errors, knowledge };
}

export type Library = ReturnType<typeof library>;
export type Route = Library["routes"][number];
