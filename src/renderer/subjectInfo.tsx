import { useLayoutEffect, useRef } from "react";
import { roles } from "../core/content";
import { dateLabel, type Knowledge, labels, natures, stages } from "../core/knowledge";
import type { Choices } from "../core/navigation";
import { Article } from "./text";

export function SubjectInfo({
  name,
  knowledge,
  choices,
  inspect,
  select,
  open,
}: {
  name: string;
  knowledge: Knowledge;
  choices: Choices;
  inspect: (id?: string) => void;
  select: (id: string) => void;
  open: (id: string, block: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  const { nodes, history, reading, dates, adjacent, fields, years, children } = knowledge;
  const item = nodes[name];
  const subjects = knowledge.subjectsOf(name);
  const owner = subjects.length === 1 ? subjects[0] : name;
  const subject = nodes[owner];
  const { paths, targets, shared } = choices;
  const groups = new Map<string, Set<string>>();
  for (const { from, to, kind } of adjacent[name]) {
    const label = labels[kind][from === name ? 0 : 1];
    const group = groups.get(label) ?? new Set<string>();
    group.add(from === name ? to : from);
    groups.set(label, group);
  }
  function group(label: string, ids = groups.get(label)) {
    if (!ids?.size) return null;
    return (
      <div className="other-links" key={label}>
        <h3>{label}</h3>
        <div className="row">
          {[...ids].map((id) => (
            <button key={id} type="button" onClick={() => inspect(id)}>
              {nodes[id].name}
            </button>
          ))}
        </div>
      </div>
    );
  }
  const cases = [owner, ...children[owner]]
    .filter((id) => years[id] !== undefined)
    .sort((a, b) => Number(years[a]) - Number(years[b]));
  return (
    <dialog
      className="subject-info"
      aria-labelledby="subject-name"
      ref={dialog}
      onClose={() => inspect()}
    >
      <div className="row">
        <small>
          {item.fields
            .map((id) => {
              const groups = knowledge
                .subfieldsOf(name, id)
                .map((key) => fields[id].subfields[key].name);
              return groups.length ? `${fields[id].name} › ${groups.join(", ")}` : fields[id]?.name;
            })
            .join(" · ")}{" "}
          / {item.name}
        </small>
        <span className="push" />
        <button type="button" onClick={() => dialog.current?.close()}>
          닫기
        </button>
      </div>
      <div className="learning-flow" data-kind={item.kind}>
        <div>
          <h3>선수와 활용 지식</h3>
          {group("선수 지식")}
          {group("활용하는 지식")}
          {!groups.has("선수 지식") && !groups.has("활용하는 지식") && (
            <small>등록된 선수 과목이 없습니다.</small>
          )}
        </div>
        <div className="center-subject">
          {owner !== name && <h3>{subject.name}</h3>}
          <h2 id="subject-name">{item.name}</h2>
          <small>
            {[item.english, item.nature && natures[item.nature]].filter(Boolean).join(" · ")}
          </small>
          {item.aliases.length > 0 && <small>동의어·약어 · {item.aliases.join(" · ")}</small>}
          {item.keywords.length > 0 && <small>관련 검색어 · {item.keywords.join(" · ")}</small>}
          {item.summary && <p>{item.summary}</p>}
        </div>
        <div>
          <h3>후속과 응용 지식</h3>
          {group("후속 과목")}
          {group("응용 분야")}
          {!groups.has("후속 과목") && !groups.has("응용 분야") && (
            <small>등록된 후속 과목이 없습니다.</small>
          )}
        </div>
      </div>
      {item.detail && (
        <div className="knowledge-detail">
          <Article text={item.detail} />
        </div>
      )}
      {[
        ...labels.foundation,
        ...labels.implementation,
        ...labels.development,
        ...labels.parents,
      ].map((label) => group(label))}
      {group("관련 지식", groups.get("관련 과목"))}
      {group("공통 학습 자료", shared)}
      <hr />
      {targets.length > 0 && <h3>관련 학습 자료</h3>}
      {targets.map(({ route, block, role }) => (
        <button
          type="button"
          key={`${route.id}/${block}`}
          onClick={() => open(route.id, block ?? route.start ?? route.lesson.blocks[0].id)}
        >
          {roles[role]} · {route.course?.title ?? "독립 자료"} · {route.chapter} →{" "}
          {block ? (route.lesson.blocks.find((b) => b.id === block)?.title ?? block) : route.goal}
        </button>
      ))}
      {paths.length > 0 && <h3>관련 커리큘럼</h3>}
      {paths.map((r) => (
        <button key={r.id} type="button" className="primary" onClick={() => select(r.id)}>
          {(paths.length > 1 || r.course?.title !== subject.name) &&
            `${r.course?.title} · ${r.chapter} · ${r.goal} · `}
          과목 로드맵 보기 →
        </button>
      ))}
      {!paths.length && !targets.length && <small>학습 콘텐츠 준비 예정</small>}
      <p>
        역사적 시기 · {dates[name]}{" "}
        {item.since !== undefined
          ? "(등장 시기)"
          : years[name] !== undefined
            ? "(대표 사건 기준)"
            : ""}
      </p>
      {history[name].length > 0 && <h3>역사적 사건</h3>}
      {history[name].map((e) => (
        <div className="milestone" key={e.id}>
          <strong>
            {dateLabel(e.year, e.endYear, e.approximate)}
            {item.representative === e.id ? " · 대표 사건" : ""}
            {e.stage && ` · ${stages[e.stage]}`}
          </strong>
          {e.text}
          <details>
            <summary>사건 근거</summary>
            {e.sources.map((url) => (
              <small key={url}>{url}</small>
            ))}
          </details>
          {group("같은 사건의 지식", new Set(e.knowledge.filter((k) => k !== name && nodes[k])))}
        </div>
      ))}

      {reading[name].length > 0 && (
        <details className="milestone">
          <summary>지식 참고 자료</summary>
          {reading[name].map((r) => (
            <div key={r.id}>
              {r.text}
              {r.sources.map((url) => (
                <small key={url}>{url}</small>
              ))}
            </div>
          ))}
        </details>
      )}
      {cases.length > 1 && (
        <div className="history-list">
          <h3>{subject.name}의 시대별 사례</h3>
          <div className="row">
            {cases.map((id) => (
              <button key={id} type="button" aria-pressed={id === name} onClick={() => inspect(id)}>
                <small>{dates[id]}</small>
                {nodes[id].name}
              </button>
            ))}
          </div>
        </div>
      )}
    </dialog>
  );
}
