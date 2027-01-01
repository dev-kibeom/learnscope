import type { Knowledge } from "./knowledge.ts";
import type { Route } from "./library.ts";
export type Destination = { route: Route; block?: string };

export function navigation(knowledge: Knowledge, routes: Route[]) {
  const chapters = new Map<string, Route[]>();
  const lessons = new Map<Route["lesson"], Set<string>>();
  const destinations = new Map<string, Destination[]>();
  for (const route of routes) {
    if (route.subjectId) {
      const list = chapters.get(route.subjectId) ?? [];
      list.push(route);
      chapters.set(route.subjectId, list);
      const subjects = lessons.get(route.lesson) ?? new Set<string>();
      subjects.add(route.subjectId);
      lessons.set(route.lesson, subjects);
    }
    const covered = new Set<string>();
    function add(id: string, block?: string) {
      const list = destinations.get(id) ?? [];
      list.push({ route, block });
      destinations.set(id, list);
      covered.add(id);
    }
    for (const block of route.lesson.blocks) if (block.concept) add(block.concept, block.id);
    for (const id of route.lesson.concepts) if (!covered.has(id)) add(id);
  }
  function choices(id: string) {
    const subjects = knowledge.subjectsOf(id);
    const paths = subjects.flatMap((key) => chapters.get(key) ?? []);
    const shared = new Set<string>();
    for (const path of paths)
      for (const key of lessons.get(path.lesson) ?? [])
        if (!subjects.includes(key)) shared.add(key);
    return { paths, shared, targets: destinations.get(id) ?? [] };
  }
  return { chapters, choices };
}
export type Choices = ReturnType<ReturnType<typeof navigation>["choices"]>;
