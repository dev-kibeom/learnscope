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
});
const catalog = z.strictObject({
  format: z.literal(2),
  courses: z.record(
    identifier,
    z.strictObject({
      subject: identifier,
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
  const chapterCounts = new Map<string, number>();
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
        if (subject?.kind !== "subject") {
          errors.push(`${file} · 과목 없음 ${c.subject}`);
          continue;
        }
        const fieldId = subject.fields[0] ?? "";
        for (const [pid, path] of Object.entries(c.paths)) {
          const index = (chapterCounts.get(c.subject) ?? 0) + 1;
          chapterCounts.set(c.subject, index);
          const chapter = `${String(index).padStart(2, "0")}. ${path.goal}`;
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
            assigned.add(lesson);
            routes.push({
              ...item,
              id,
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
    for (const id of new Set([
      ...lesson.prerequisites,
      ...lesson.concepts,
      ...lesson.blocks.flatMap((b) => (b.concept ? [b.concept] : [])),
    ])) {
      if (!nodes[id]) lesson.errors.push(`개념 없음 ${id}`);
    }
    if (!assigned.has(lesson))
      routes.push({
        id: lesson.key,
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
