import { useEffect, useRef } from "react";
import { dateLabel, type Knowledge, labels } from "../core/knowledge";
import type { Choices } from "../core/navigation";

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
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const { nodes, history, adjacent, fields, years, children } = knowledge;
  const item = nodes[name];
  const subjects = knowledge.subjectsOf(name);
  const owner = subjects.length === 1 ? subjects[0] : name;
  const subject = nodes[owner];
  const { paths, targets, shared } = choices;
  const groups = new Map<string, Set<string>>();
  for (const id of new Set([owner, name])) {
    for (const { from, to, kind } of adjacent[id]) {
      if (id !== name && kind !== "prerequisite" && kind !== "application" && kind !== "related")
        continue;
      const label = labels[kind][from === id ? 0 : 1];
      const group = groups.get(label) ?? new Set<string>();
      group.add(from === id ? to : from);
      groups.set(label, group);
    }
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
          {item.fields.map((id) => fields[id]?.name).join(" · ")} / {item.name}
        </small>
        <span className="push" />
        <button type="button" onClick={() => dialog.current?.close()}>
          닫기
        </button>
      </div>
      <div className="learning-flow">
        <div>
          <h3>먼저 살펴볼 과목 →</h3>
          {group("선수 지식")}
          {group("활용하는 지식")}
          {!groups.has("선수 지식") && !groups.has("활용하는 지식") && (
            <small>등록된 선수 과목이 없습니다.</small>
          )}
        </div>
        <div className="center-subject">
          <h2 id="subject-name">{subject.name}</h2>
          {subject.summary && <p>{subject.summary}</p>}
          {owner !== name && <strong>{item.name}</strong>}
          {owner !== name && item.summary && <p>{item.summary}</p>}
        </div>
        <div>
          <h3>→ 이어서 배울 과목</h3>
          {group("후속 과목")}
          {group("응용 분야")}
          {!groups.has("후속 과목") && !groups.has("응용 분야") && (
            <small>등록된 후속 과목이 없습니다.</small>
          )}
        </div>
      </div>
      {item.since !== undefined && <p>등장 시기 · {dateLabel(item.since)}</p>}
      {history[name].map((e, i) => (
        <div className="milestone" key={e.id}>
          <strong>
            {dateLabel(e.year)} · {item.kind === "subject" && i === 0 ? "대표 사건" : item.name}
          </strong>
          {e.text}
          <details>
            <summary>참고 자료</summary>
            {e.sources.map((url) => (
              <small key={url}>{url}</small>
            ))}
          </details>
          {group("같은 사건의 지식", new Set(e.knowledge.filter((k) => k !== name && nodes[k])))}
        </div>
      ))}
      {[
        "이 항목에서 활용하는 지식",
        "이 항목에서 이어지는 지식",
        "발전의 바탕",
        "파생·발전",
        "상위 분류",
        "하위 분류",
      ].map((label) => group(label))}
      {cases.length > 1 && (
        <div className="history-list">
          <h3>{subject.name}의 시대별 사례</h3>
          <div className="row">
            {cases.map((id) => (
              <button key={id} type="button" aria-pressed={id === name} onClick={() => inspect(id)}>
                <small>{dateLabel(years[id])}</small>
                {nodes[id].name}
              </button>
            ))}
          </div>
        </div>
      )}
      {group("관련 과목")}
      {group("공통 학습 자료", shared)}
      <hr />
      {targets.map(({ route, block }) => (
        <button
          type="button"
          key={`${route.id}/${block}`}
          onClick={() => (block ? open(route.id, block) : select(route.id))}
        >
          {route.subject} · {route.chapter} →{" "}
          {block ? route.lesson.blocks.find((b) => b.id === block)?.title : route.goal}
        </button>
      ))}
      {paths.map((r) => (
        <button key={r.id} type="button" className="primary" onClick={() => select(r.id)}>
          {paths.length > 1 && `${r.subject} · ${r.chapter} · ${r.goal} · `}과목 로드맵 보기 →
        </button>
      ))}
      {!paths.length && !targets.length && <small>학습 콘텐츠 준비 예정</small>}
    </dialog>
  );
}
