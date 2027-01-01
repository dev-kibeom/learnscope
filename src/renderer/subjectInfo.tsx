import { useEffect, useRef } from "react";
import { type Link, relation, subjects } from "../core/subjects";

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
  const groups = new Map<string, Set<string>>();
  for (const link of links) {
    if (link.from !== name && link.to !== name) continue;
    const label = relation(link, name);
    const targets = groups.get(label) ?? new Set();
    targets.add(link.from === name ? link.to : link.from);
    groups.set(label, targets);
  }
  const { field, summary } = subjects[name];
  return (
    <dialog
      className="subject-info"
      aria-labelledby="subject-name"
      ref={dialog}
      onClose={() => inspect()}
    >
      <div className="row">
        <small>{field}</small>
        <span className="push" />
        <button type="button" onClick={() => dialog.current?.close()}>
          닫기
        </button>
      </div>
      <h2 id="subject-name">{name}</h2>
      <p>{summary}</p>
      {[...groups].map(([label, targets]) => (
        <div key={label}>
          <h3>{label}</h3>
          <div className="row">
            {[...targets].map((target) => (
              <button key={target} type="button" onClick={() => inspect(target)}>
                {target}
              </button>
            ))}
          </div>
        </div>
      ))}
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
