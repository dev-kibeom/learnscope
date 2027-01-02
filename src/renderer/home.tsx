import { useMemo, useRef, useState } from "react";
import { knowledgeSearch } from "../core/knowledgeSearch";
import type { Library, Route } from "../core/library";
import { navigation } from "../core/navigation";
import type { Book } from "../core/records";
import { Atlas } from "./atlas";
import { SubjectInfo } from "./subjectInfo";

const openedDate = new Intl.DateTimeFormat("ko-KR", { dateStyle: "long" });

function Cover({ route }: { route: Route }) {
  return (
    <svg
      className="cover"
      viewBox="0 0 300 100"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <title>과목 그림</title>
      {route.lesson.grid ? (
        <>
          {Array.from({ length: 25 }, (_, i) => i).map((i) => (
            <rect
              key={i}
              x={105 + (i % 5) * 18}
              y={5 + Math.floor(i / 5) * 18}
              width="16"
              height="16"
              rx="2"
              stroke="none"
              fill="currentColor"
              opacity={[7, 12, 17].includes(i) ? 0.55 : 0.12}
            />
          ))}
          <path d="M113 85V49H131V13H185" strokeDasharray="5 3" strokeWidth="3" />
          <circle cx="113" cy="85" r="6" fill="currentColor" />
          <rect x="179" y="7" width="12" height="12" fill="var(--contrast)" stroke="none" />
        </>
      ) : (
        <>
          <path d="M49 75H251M116 7V93" opacity=".35" />
          <path d="M116 75H208L180 20Z" fill="currentColor" fillOpacity=".14" />
          <path d={route.start ? "M116 75H252L211 7Z" : "M116 75V9L72 30Z"} strokeDasharray="5 3" />
          <circle cx="180" cy="20" r="5" fill="var(--contrast)" stroke="none" />
        </>
      )}
    </svg>
  );
}

function KnowledgeSearch({
  knowledge,
  onSelect,
}: {
  knowledge: Library["knowledge"];
  onSelect: (id: string) => void;
}) {
  const [query, search] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const find = useMemo(() => knowledgeSearch(knowledge), [knowledge]);
  const matches = find(query);
  return (
    <search
      className="knowledge-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) search("");
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && query) {
          e.preventDefault();
          search("");
          input.current?.focus();
        }
      }}
    >
      <input
        ref={input}
        type="search"
        aria-label="지식 검색"
        placeholder="지식 검색"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {query.trim() && (
        <section className="results" aria-label="지식 검색 결과">
          {matches.map(([id, item]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                search("");
                onSelect(id);
              }}
            >
              <small>
                {item.fields.map((f) => knowledge.fields[f]?.name).join(" · ")} ·{" "}
                {item.kind === "subject"
                  ? "과목 소개"
                  : item.parents.map((p) => knowledge.nodes[p]?.name).join(" · ")}
              </small>
              {item.name}
            </button>
          ))}
          {!matches.length && <p>검색 결과가 없습니다.</p>}
        </section>
      )}
    </search>
  );
}

export function Home({
  knowledge,
  routes,
  errors,
  initialSelection,
  book,
  open,
}: Library & {
  initialSelection?: string;
  book: Book;
  open: (id: string, target?: string) => void;
}) {
  const concepts = knowledge.nodes;
  const [selection, select] = useState(initialSelection);
  const [expanded, expand] = useState(false);
  const [inspected, inspect] = useState<string>();
  const available = useMemo(
    () => routes.filter((r) => !r.archived || book.sessions[r.id]),
    [routes, book.sessions],
  );
  const recent = available
    .filter((r) => book.sessions[r.id])
    .sort(
      (a, b) =>
        (book.sessions[b.id].openedAt ?? 0) - (book.sessions[a.id].openedAt ?? 0) ||
        Number(b.id === book.last) - Number(a.id === book.last),
    );
  const route = available.find((r) => r.id === selection) ?? recent[0] ?? available[0];

  const course = route?.course;
  const chapters = available.filter((r) => (course ? r.course === course : !r.course));
  const current = chapters.filter((r) => !r.archived);
  const session = route && book.sessions[route.id];
  const blocks = route?.lesson.blocks ?? [];
  const groups: (typeof blocks)[] = [];
  for (const block of blocks) {
    if (block.part || !groups.length) groups.push([]);
    groups[groups.length - 1].push(block);
  }
  const searchBox = (
    <KnowledgeSearch
      knowledge={knowledge}
      onSelect={(id) => {
        select(undefined);
        inspect(id);
      }}
    />
  );
  return (
    <main className="home" aria-label="지식 로드맵">
      {errors.map((s) => (
        <pre key={s}>{s}</pre>
      ))}
      {!selection && (
        <Atlas
          searchBox={searchBox}
          inspected={inspected}
          inspect={inspect}
          knowledge={knowledge}
          open={open}
          routes={available}
          select={select}
        />
      )}
      {selection && route && (
        <section className="roadmap">
          {inspected && (
            <SubjectInfo
              key={inspected}
              name={inspected}
              inspect={inspect}
              knowledge={knowledge}
              choices={navigation(knowledge, available).choices(inspected)}
              select={(id) => {
                inspect(undefined);
                select(id);
              }}
              open={open}
            />
          )}
          <div className="row">
            <button
              type="button"
              onClick={() => {
                select(undefined);
                expand(false);
              }}
            >
              ← 전체 지도
            </button>
            <strong>{route.field}</strong>
            <span className="push" />
            <button type="button" aria-expanded={expanded} onClick={() => expand(!expanded)}>
              {expanded ? "지도 접기" : "전체 절 보기"}
            </button>
            {searchBox}
          </div>
          {course && (
            <p>
              {[course.level, course.audience, course.goal].filter(Boolean).join(" · ")}
              {course.subjects.length > 1 && (
                <small>
                  {" "}
                  · 관련 과목 {course.subjects.map((k) => concepts[k].name).join(", ")}
                </small>
              )}
              {course.prerequisites.length > 0 && (
                <small>
                  {" "}
                  · 권장 선수 지식{" "}
                  {course.prerequisites.map(
                    (k) =>
                      concepts[k] && (
                        <button type="button" key={k} onClick={() => inspect(k)}>
                          {concepts[k].name}
                        </button>
                      ),
                  )}
                </small>
              )}
            </p>
          )}
          <div className="row">
            <h2>{course?.title ?? route.chapter}</h2>
            {chapters.length > 1 ? (
              <select aria-label="챕터" value={route.id} onChange={(e) => select(e.target.value)}>
                {chapters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.chapter} · {r.archived ? "이전 판본 " : ""}v{r.lesson.edition} · {r.goal}
                  </option>
                ))}
              </select>
            ) : (
              route.subject && <strong>{route.chapter}</strong>
            )}
            <span className="push" />
            <button type="button" className="primary" onClick={() => open(route.id)}>
              {session ? "이어보기 →" : "학습 시작 →"}
            </button>
          </div>
          <p>{route.goal}</p>
          {course && current.length > 1 && (
            <div className="row">
              <small>
                커리큘럼 ·{" "}
                {current.reduce(
                  (sum, r) =>
                    sum +
                    r.lesson.blocks.filter((b) => book.sessions[r.id]?.done.includes(b.id)).length,
                  0,
                )}{" "}
                / {current.reduce((sum, r) => sum + r.lesson.blocks.length, 0)}절 완료
              </small>
              {current.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  aria-pressed={r === route}
                  onClick={() => select(r.id)}
                >
                  {r.chapter} · {r.lesson.title}
                </button>
              ))}
            </div>
          )}
          {route.goal !== route.lesson.goal && (
            <details key={route.id}>
              <summary>학습 목표</summary>
              {route.lesson.goal}
            </details>
          )}
          <div className="nodes">
            {groups.map((group) => {
              const first = group[0];
              const current = group.find((b) => b.id === session?.block);
              const start = group.find((b) => b.id === route.start);
              const done = group.filter((b) => session?.done.includes(b.id)).length;
              const target = current ?? start ?? first;
              return (
                <div key={first.id}>
                  <button
                    type="button"
                    aria-current={current ? "step" : undefined}
                    onClick={() => open(route.id, target.id)}
                  >
                    <small>
                      {first.part ? `${first.number.split(".")[0]}부` : "목차"} ·{" "}
                      {done === group.length
                        ? "완료"
                        : current
                          ? "학습 중"
                          : start
                            ? "시작점"
                            : done
                              ? `${done}/${group.length} 완료`
                              : "미학습"}
                    </small>
                    {first.part ?? first.title}
                  </button>
                  {group
                    .filter(
                      (b) =>
                        expanded || Object.keys(b.knowledge).length || b === current || b === start,
                    )
                    .map((b) => (
                      <button
                        type="button"
                        className="topic"
                        key={b.id}
                        aria-current={current === b ? "step" : undefined}
                        onClick={() => open(route.id, b.id)}
                      >
                        {session?.done.includes(b.id) ? "✓ " : ""}
                        {b.number}{" "}
                        {expanded ? b.title : (b.concept && concepts[b.concept]?.name) || b.title}
                      </button>
                    ))}
                </div>
              );
            })}
          </div>
          {available
            .filter((r) => r.lesson === route.lesson && r.course !== course && !r.archived)
            .map((r) => (
              <button type="button" key={r.id} onClick={() => select(r.id)}>
                연결 과목 · {r.field} / {r.course?.title} →
              </button>
            ))}
        </section>
      )}
      {recent.length > 0 && (
        <section className="gallery" aria-label="최근 열람한 학습">
          {recent.map((r) => {
            const s = book.sessions[r.id];
            const opened = s.openedAt === undefined ? undefined : new Date(s.openedAt);
            const block = r.lesson.blocks.find((b) => b.id === s.block);
            return (
              <button type="button" key={r.id} onClick={() => open(r.id)}>
                <Cover route={r} />
                <small>
                  {r.field}
                  {r.archived && ` · 이전 판본 v${r.lesson.edition}`}
                  {" · "}
                  {opened ? (
                    <time dateTime={opened.toISOString()}>{openedDate.format(opened)} 열람</time>
                  ) : (
                    "열람일 미상"
                  )}
                </small>
                <strong>{r.course?.title ?? r.chapter}</strong>
                {r.subject && <span>{r.chapter}</span>}
                <span>
                  {block?.number} {block?.title}
                </span>
                <progress value={s.done.length} max={r.lesson.blocks.length} />
                <small>
                  {s.done.length} / {r.lesson.blocks.length} 절 완료　　이어보기 →
                </small>
              </button>
            );
          })}
        </section>
      )}
    </main>
  );
}
