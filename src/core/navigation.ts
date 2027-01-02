import { type Role, roles } from "./content.ts";
import type { Knowledge } from "./knowledge.ts";
import type { Route } from "./library.ts";
export type Destination = { route: Route; role: Role; block?: string };

export function navigation(knowledge: Knowledge, routes: Route[]) {
  const starts = new Map<string, Route>();
  const chapters = new Map<string, Route[]>();
  const lessons = new Map<Route["lesson"], Set<string>>();
  const destinations = new Map<string, Destination[]>();
  for (const route of routes) {
    if (route.course && !route.archived && !starts.has(route.course.id))
      starts.set(route.course.id, route);
    for (const subject of route.course?.subjects ?? []) {
      const list = chapters.get(subject) ?? [];
      list.push(route);
      chapters.set(subject, list);
      const subjects = lessons.get(route.lesson) ?? new Set<string>();
      subjects.add(subject);
      lessons.set(route.lesson, subjects);
    }
    const covered = new Set<string>();
    function add(id: string, role: Role, block?: string) {
      const list = destinations.get(id) ?? [];
      list.push({ route, role, block });
      destinations.set(id, list);
      covered.add(id);
    }
    for (const block of route.lesson.blocks)
      for (const [id, role] of Object.entries(block.knowledge)) add(id, role, block.id);
    for (const id of route.lesson.concepts) if (!covered.has(id)) add(id, "teach");
    for (const id of route.lesson.prerequisites) if (!covered.has(id)) add(id, "prerequisite");
  }
  const order = Object.keys(roles);
  for (const list of destinations.values())
    list.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  function choices(id: string) {
    const subjects = knowledge.subjectsOf(id);
    const targets = destinations.get(id) ?? [];
    const paths = [
      ...new Set([
        ...subjects.flatMap((key) => chapters.get(key) ?? []),
        ...targets.filter((t) => t.route.course).map((t) => t.route),
      ]),
    ];
    const shared = new Set<string>();
    for (const path of paths)
      for (const key of lessons.get(path.lesson) ?? [])
        if (!subjects.includes(key)) shared.add(key);
    return { paths, shared, targets };
  }
  return { chapters, choices, starts: [...starts.values()] };
}
export type Choices = ReturnType<ReturnType<typeof navigation>["choices"]>;
