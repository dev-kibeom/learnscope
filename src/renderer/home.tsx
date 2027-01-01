import { useMemo, useState } from "react";
import { natures } from "../core/knowledge";
import type { Library, Route } from "../core/library";
import type { Book } from "../core/records";
import { Atlas } from "./atlas";

function normalize(value: string) {
  return value.toLowerCase().replace(/[ \t]+/g, "");
}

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

export function Home({
  knowledge,
  routes,
  errors,
  book,
  open,
}: Library & { book: Book; open: (id: string, target?: string) => void }) {
  const concepts = knowledge.nodes;
  const [selection, select] = useState<string>();
  const [expanded, expand] = useState(false);
  const [inspected, inspect] = useState<string>();
  const [query, search] = useState("");
  const available = useMemo(
    () => routes.filter((r) => !r.archived || book.sessions[r.id]),
    [routes, book.sessions],
  );
  const recent = available
    .filter((r) => book.sessions[r.id])
    .sort(
      (a, b) =>
        Number(b.id === book.last) - Number(a.id === book.last) ||
        (book.sessions[b.id].openedAt ?? 0) - (book.sessions[a.id].openedAt ?? 0),
    );
  const route = available.find((r) => r.id === selection) ?? recent[0] ?? available[0];

  const courses = available.filter(
    (r) => r.fieldId === route?.fieldId && Boolean(r.subjectId) === Boolean(route?.subjectId),
  );
  const subjects = [...new Set(courses.map((r) => r.subjectId))];
  const chapters = courses.filter((r) => r.subjectId === route?.subjectId);
  const session = route && book.sessions[route.id];
  const blocks = route?.lesson.blocks ?? [];
  const groups: (typeof blocks)[] = [];
  for (const block of blocks) {
    if (block.part || !groups.length) groups.push([]);
    groups[groups.length - 1].push(block);
  }
  const searchIndex = useMemo(
    () =>
      new Map(
        Object.entries(concepts).map(([id, item]) => [
          id,
          normalize(
            [
              item.name,
              item.english,
              item.nature && natures[item.nature],
              ...item.aliases,
              ...item.fields.flatMap((f) => {
                const field = knowledge.fields[f];
                return field
                  ? [
                      field.name,
                      field.english,
                      ...field.aliases,
                      ...field.areas.flatMap((a) => [
                        knowledge.areas[a]?.name,
                        knowledge.areas[a]?.english,
                      ]),
                    ]
                  : [];
              }),
              ...item.parents.map((p) => concepts[p]?.name),
              ...knowledge.history[id].map((e) => e.text),
            ].join("\n"),
          ),
        ]),
      ),
    [concepts, knowledge],
  );
  const matches = normalize(query.trim());
  function score(item: (typeof concepts)[string]) {
    return [item.name, item.english, ...item.aliases].some((s) => s && normalize(s) === matches)
      ? 2
      : item.kind === "subject"
        ? 1
        : 0;
  }
  return (
    <main className="home">
      <div className="row">
        <h1>지식 로드맵</h1>
        <span className="push" />
        {!selection && recent[0] && (
          <button type="button" onClick={() => open(recent[0].id)}>
            최근 학습 이어보기 →
          </button>
        )}
        <input
          type="search"
          aria-label="전체 학습 검색"
          placeholder="과목, 개념, 절 검색"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      {errors.map((s) => (
        <pre key={s}>{s}</pre>
      ))}
      {matches && (
        <section className="results">
          {Object.entries(concepts)
            .filter(([id]) => searchIndex.get(id)?.includes(matches))
            .sort(([, a], [, b]) => score(b) - score(a))
            .map(([id, item]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  search("");
                  select(undefined);
                  inspect(id);
                }}
              >
                <small>
                  {item.fields.map((f) => knowledge.fields[f]?.name).join(" · ")} ·{" "}
                  {item.kind === "subject"
                    ? "과목 소개"
                    : item.parents.map((p) => concepts[p]?.name).join(" · ")}
                </small>
                {item.name}
              </button>
            ))}
          {available.flatMap((r) =>
            r.lesson.blocks
              .filter((b) =>
                normalize(
                  [
                    r.field,
                    r.subject,
                    r.chapter,
                    b.title,
                    b.part,
                    b.concept && concepts[b.concept]?.name,
                  ].join("\n"),
                ).includes(matches),
              )
              .map((b) => (
                <button type="button" key={`${r.id}/${b.id}`} onClick={() => open(r.id, b.id)}>
                  <small>
                    {r.field} / {r.subject} · {r.chapter}
                  </small>
                  {b.number} {b.title}
                </button>
              )),
          )}
          <p>검색 결과가 없습니다.</p>
        </section>
      )}
      {!selection && (
        <Atlas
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
          </div>
          {subjects.length > 1 && (
            <div className="row">
              {subjects.map((subject) => (
                <button
                  key={subject}
                  type="button"
                  aria-pressed={subject === route.subjectId}
                  onClick={() => select(courses.find((r) => r.subjectId === subject)?.id)}
                >
                  {concepts[subject]?.name}
                </button>
              ))}
            </div>
          )}
          <div className="row">
            <h2>{route.subject || route.chapter}</h2>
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
              {!session
                ? "학습 시작 →"
                : route.id === book.last
                  ? "최근 학습 이어보기 →"
                  : "이어보기 →"}
            </button>
          </div>
          <p>{route.goal}</p>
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
                    .filter((b) => expanded || b.concept || b === current || b === start)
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
            .filter(
              (r) => r.lesson === route.lesson && r.subjectId !== route.subjectId && !r.archived,
            )
            .map((r) => (
              <button type="button" key={r.id} onClick={() => select(r.id)}>
                연결 과목 · {r.field} / {r.subject} →
              </button>
            ))}
        </section>
      )}
      {recent.length > 0 && (
        <>
          <h2>최근 열람한 학습</h2>
          <div className="gallery">
            {recent.map((r) => {
              const s = book.sessions[r.id];
              const block = r.lesson.blocks.find((b) => b.id === s.block);
              return (
                <button type="button" key={r.id} onClick={() => open(r.id)}>
                  <Cover route={r} />
                  <small>
                    {r.field}
                    {r.archived && ` · 이전 판본 v${r.lesson.edition}`}
                  </small>
                  <strong>{r.subject || r.chapter}</strong>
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
          </div>
        </>
      )}
    </main>
  );
}
