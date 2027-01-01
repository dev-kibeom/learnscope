import { useEffect, useRef } from "react";
import { type Link, relation, subjects } from "../core/subjects";
import { dateLabel, events, histories } from "../core/timeline";

export function SubjectInfo({
  name,
  links,
  inspect,
  enter,
}: {
  name: string;
  links: Link[];
  inspect: (name?: string) => void;
  enter?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const item = events[name];
  const subject = item.subject;
  const history = histories[subject];
  const groups = new Map<string, Set<string>>();
  for (const link of links) {
    if (link.from !== subject && link.to !== subject) continue;
    const label = relation(link, subject);
    const targets = groups.get(label) ?? new Set();
    targets.add(link.from === subject ? link.to : link.from);
    groups.set(label, targets);
  }
  const { field, summary } = subjects[subject];
  function group(label: string, targets = groups.get(label)) {
    if (!targets?.size) return null;
    return (
      <div className="other-links">
        <h3>{label}</h3>
        <div className="row">
          {[...targets].map((target) => (
            <button key={target} type="button" onClick={() => inspect(target)}>
              {target}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <dialog
      className="subject-info"
      aria-labelledby="subject-name"
      ref={dialog}
      onClose={() => inspect()}
    >
      <div className="row">
        <small>
          {field} / {subject}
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
          <h2 id="subject-name">{subject}</h2>
          <p>{summary}</p>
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
      <p className="milestone">
        <strong>
          {dateLabel(item.year)} · {subject === name ? "대표 사건" : name}
        </strong>{" "}
        {item.event}
      </p>
      {name !== subject && (
        <>
          {group(
            "이 항목에서 활용하는 지식",
            new Set(links.filter((l) => l.to === name).map((l) => l.from)),
          )}
          {group(
            "이 항목의 응용 분야",
            new Set(links.filter((l) => l.from === name).map((l) => l.to)),
          )}
        </>
      )}
      {history.length > 1 && (
        <div className="history-list">
          <h3>{subject}의 발전 과정</h3>
          <div className="row">
            {history.map((title) => (
              <button
                key={title}
                type="button"
                aria-pressed={title === name}
                onClick={() => inspect(title)}
              >
                <small>{dateLabel(events[title].year)}</small>
                {title === "기하학" ? "유클리드 기하학" : title}
              </button>
            ))}
          </div>
        </div>
      )}
      {group("관련 과목")}
      {group("공통 학습 자료")}
      <hr />
      {enter ? (
        <button type="button" className="primary" onClick={enter}>
          과목 로드맵 보기 →
        </button>
      ) : (
        <small>학습 콘텐츠 준비 예정</small>
      )}
    </dialog>
  );
}
